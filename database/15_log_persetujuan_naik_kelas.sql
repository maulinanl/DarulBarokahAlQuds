-- 15. Log aktivitas (siapa mengubah apa), persetujuan kebijakan privasi, dan naik kelas massal.
-- Jalankan sekali di SQL Editor, sesudah 14. Tidak menghapus data.

-- ===== 1) Log aktivitas: hanya bisa dibaca admin, tidak bisa diubah/dihapus siapa pun dari web =====
create table if not exists public.log_aktivitas (
    id bigint generated always as identity primary key,
    waktu timestamptz not null default now(),
    akun_id uuid,
    peran text not null,
    pelaku text not null,
    tabel text not null,
    aksi text not null check (
        aksi in (
            'tambah',
            'ubah',
            'hapus',
            'massal'
        )
    ),
    baris_id text,
    label text,
    ringkas text not null,
    perubahan jsonb
);

create index if not exists log_aktivitas_waktu_idx on public.log_aktivitas (waktu desc);

create index if not exists log_aktivitas_tabel_idx on public.log_aktivitas (tabel, waktu desc);

alter table public.log_aktivitas enable row level security;

drop policy if exists admin_baca on public.log_aktivitas;

create policy admin_baca on public.log_aktivitas for
select to authenticated using (
        (
            select public.adalah_admin ()
        )
    );

revoke all on public.log_aktivitas from anon, authenticated;

grant select on public.log_aktivitas to authenticated;

-- Nama pelaku dari akun
create or replace function public.pelaku_akun(p_akun uuid, out o_peran text, out o_nama text)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_akun is null then o_peran := 'sistem'; o_nama := 'Sistem'; return; end if;
  select p.kode::text into o_peran from akun a join ref_peran p on p.id = a.peran_id where a.id = p_akun;
  o_nama := coalesce((select nama from admin where akun_id = p_akun), (select nama from asatidz where akun_id = p_akun),
                     (select nama from wali where akun_id = p_akun), 'Sistem');
  o_peran := coalesce(o_peran, 'sistem');
end $$;

-- Ubah id pilihan (mis. status_santri_id = 3) menjadi namanya (mis. Lulus)
create or replace function public.nama_ref(p_kolom text, p_nilai text) returns text
language plpgsql stable security definer set search_path = public as $$
declare t text; r text;
begin
  if p_nilai is null then return null; end if;
  if p_kolom !~ '_id$' then return p_nilai; end if;
  t := case p_kolom when 'hubungan_id' then 'ref_hubungan_wali' when 'wali_hubungan_id' then 'ref_hubungan_wali'
         when 'halaqah_id' then 'halaqah' when 'kamar_id' then 'kamar' when 'asatidz_id' then 'asatidz'
         else 'ref_' || regexp_replace(p_kolom, '_id$', '') end;
  if to_regclass('public.' || t) is null then return p_nilai; end if;
  begin
    execute format('select nama::text from public.%I where id::text = $1', t) into r using p_nilai;
  exception when others then return p_nilai;
  end;
  return coalesce(r, p_nilai);
end $$;

create or replace function public.catat_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  b jsonb; l jsonb; k text; dif jsonb := '{}'; ring text[] := '{}';
  v_old text; v_new text; v_label text; v_aksi text; v_ring text; v_peran text; v_nama text;
begin
  if current_setting('app.lewati_log', true) = '1' or pg_trigger_depth() > 1 then return null; end if;
  if tg_op = 'INSERT' and tg_table_name in ('kehadiran', 'setoran', 'tagihan') then return null; end if; -- dicatat massal / terlalu sering

  if tg_op = 'UPDATE' then
    l := to_jsonb(old); b := to_jsonb(new);
    for k in select jsonb_object_keys(b) loop
      continue when k in ('diubah_pada', 'dibuat_pada', 'dicatat_oleh', 'diinput_oleh');
      if b -> k is distinct from l -> k then
        v_old := coalesce(left(nama_ref(k, l ->> k), 80), '(kosong)');
        v_new := coalesce(left(nama_ref(k, b ->> k), 80), '(kosong)');
        dif := dif || jsonb_build_object(k, jsonb_build_array(v_old, v_new));
        ring := ring || (k || ': ' || v_old || ' → ' || v_new);
      end if;
    end loop;
    if dif = '{}'::jsonb then return null; end if;
    v_aksi := 'ubah'; v_ring := array_to_string(ring, '; ');
  elsif tg_op = 'INSERT' then v_aksi := 'tambah'; v_ring := 'Menambah data';
  else v_aksi := 'hapus'; v_ring := 'Menghapus data';
  end if;

  v_label := case tg_table_name
    when 'santri' then (r ->> 'nis') || ' • ' || (r ->> 'nama')
    when 'tagihan' then coalesce((select nis || ' • ' || nama from santri where id = (r ->> 'santri_id')::uuid), '-') || ' • ' || to_char((r ->> 'periode')::date, 'MM/YYYY')
    when 'setoran' then coalesce((select nis || ' • ' || nama from santri where id = (r ->> 'santri_id')::uuid), '-') || ' • ' || (r ->> 'tanggal')
    when 'kehadiran' then coalesce((select nis || ' • ' || nama from santri where id = (r ->> 'santri_id')::uuid), '-') || ' • ' || (r ->> 'tanggal')
    when 'pengumuman' then r ->> 'judul'
    when 'pengaturan' then 'Pengaturan pondok'
    when 'akun' then coalesce((select nama from admin where akun_id = (r ->> 'id')::uuid), (select nama from asatidz where akun_id = (r ->> 'id')::uuid),
                              (select nama from wali where akun_id = (r ->> 'id')::uuid), 'Akun')
    when 'persetujuan' then (select o_nama from pelaku_akun((r ->> 'akun_id')::uuid)) || ' • versi ' || (r ->> 'versi')
    else coalesce(r ->> 'nama', r ->> 'id') end;

  select o_peran, o_nama into v_peran, v_nama from pelaku_akun(auth.uid());
  insert into log_aktivitas (akun_id, peran, pelaku, tabel, aksi, baris_id, label, ringkas, perubahan)
  values (auth.uid(), v_peran, v_nama, tg_table_name, v_aksi, coalesce(r ->> 'id', r ->> 'akun_id'), left(v_label, 200), left(v_ring, 1000), nullif(dif, '{}'::jsonb));
  return null;
end $$;

-- Ringkasan satu baris untuk pekerjaan massal
create or replace function public.catat_massal(p_tabel text, p_ringkas text) returns void
language plpgsql security definer set search_path = public as $$
declare v_peran text; v_nama text;
begin
  select o_peran, o_nama into v_peran, v_nama from pelaku_akun(auth.uid());
  insert into log_aktivitas (akun_id, peran, pelaku, tabel, aksi, ringkas) values (auth.uid(), v_peran, v_nama, p_tabel, 'massal', left(p_ringkas, 1000));
end $$;

revoke all on function public.pelaku_akun (uuid),
public.nama_ref (text, text),
public.catat_log (),
public.catat_massal (text, text)
from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['santri', 'tagihan', 'setoran', 'kehadiran', 'kamar', 'halaqah', 'asatidz', 'admin', 'wali', 'akun', 'pengumuman', 'pengaturan'] loop
    execute format('drop trigger if exists log_aktivitas on public.%I', t);
    execute format('create trigger log_aktivitas after insert or update or delete on public.%I for each row execute function public.catat_log()', t);
  end loop;
end $$;

-- Pekerjaan massal dicatat sebagai satu baris
create or replace function public.buat_tagihan(p_periode date) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not adalah_admin() then raise exception 'Hanya admin.'; end if;
  insert into tagihan (santri_id, periode, nominal)
  select s.id, date_trunc('month', p_periode)::date, p.nominal_spp
  from santri s join ref_status_santri r on r.id = s.status_santri_id and r.kode = 'aktif' cross join pengaturan p
  on conflict (santri_id, periode) do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform catat_massal('tagihan', 'Membuat tagihan SPP periode ' || to_char(date_trunc('month', p_periode), 'MM/YYYY') || ' untuk ' || n || ' santri'); end if;
  return n;
end $$;

create or replace function public.ubah_nominal_spp(p_nominal integer, p_dari date) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; v_lama integer;
begin
  if not adalah_admin() then raise exception 'Hanya admin.'; end if;
  select nominal_spp into v_lama from pengaturan where id = 1;
  perform set_config('app.lewati_log', '1', true);
  update pengaturan set nominal_spp = p_nominal where id = 1;
  update tagihan set nominal = p_nominal where tanggal_bayar is null and periode >= date_trunc('month', p_dari)::date and nominal <> p_nominal;
  get diagnostics n = row_count;
  perform set_config('app.lewati_log', '0', true);
  perform catat_massal('pengaturan', 'Nominal SPP ' || v_lama || ' → ' || p_nominal || ' mulai ' || to_char(date_trunc('month', p_dari), 'MM/YYYY') || ' (' || n || ' tagihan belum lunas ikut berubah)');
  return n;
end $$;

-- ===== 2) Naik kelas massal =====
create or replace function public.naikkan_kelas(p_ids uuid[]) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; v_ring text; v_maks smallint;
begin
  if not adalah_admin() then raise exception 'Hanya admin.'; end if;
  if coalesce(array_length(p_ids, 1), 0) = 0 then raise exception 'Pilih minimal satu santri.'; end if;
  select max(urutan) into v_maks from ref_kelas where aktif;
  if exists (select 1 from santri s join ref_kelas k on k.id = s.kelas_id where s.id = any (p_ids) and k.urutan >= v_maks) then
    raise exception 'Santri kelas tertinggi tidak bisa dinaikkan. Gunakan tombol Luluskan.';
  end if;
  if exists (select 1 from santri s join ref_status_santri r on r.id = s.status_santri_id where s.id = any (p_ids) and r.kode <> 'aktif') then
    raise exception 'Hanya santri aktif yang bisa dinaikkan kelasnya.';
  end if;
  select string_agg('kelas ' || k1.nama || ' → ' || k2.nama || ': ' || c, ', ' order by k1.urutan) into v_ring
  from (select kelas_id, count(*) c from santri where id = any (p_ids) group by kelas_id) x
  join ref_kelas k1 on k1.id = x.kelas_id join ref_kelas k2 on k2.urutan = k1.urutan + 1;
  perform set_config('app.lewati_log', '1', true);
  update santri s set kelas_id = (select k2.id from ref_kelas k1 join ref_kelas k2 on k2.urutan = k1.urutan + 1 where k1.id = s.kelas_id)
  where s.id = any (p_ids);
  get diagnostics n = row_count;
  perform set_config('app.lewati_log', '0', true);
  perform catat_massal('santri', 'Naik kelas ' || n || ' santri (' || coalesce(v_ring, '-') || ')');
  return n;
end $$;

revoke all on function public.naikkan_kelas (uuid [])
from public, anon;

grant
execute on function public.naikkan_kelas (uuid []) to authenticated;

-- ===== 3) Persetujuan kebijakan privasi =====
create table if not exists public.persetujuan (
    akun_id uuid not null default auth.uid () references public.akun on delete cascade,
    versi varchar(20) not null,
    disetujui_pada timestamptz not null default now(),
    primary key (akun_id, versi)
);

alter table public.persetujuan enable row level security;

drop policy if exists admin_baca on public.persetujuan;

create policy admin_baca on public.persetujuan for
select to authenticated using (
        (
            select public.adalah_admin ()
        )
    );

drop policy if exists milik_sendiri_baca on public.persetujuan;

create policy milik_sendiri_baca on public.persetujuan for
select to authenticated using (
        akun_id = (
            select auth.uid ()
        )
    );

drop policy if exists milik_sendiri_tambah on public.persetujuan;

create policy milik_sendiri_tambah on public.persetujuan for insert to authenticated
with
    check (
        akun_id = (
            select auth.uid ()
        )
        and (
            select public.peran_saya ()
        ) is not null
    );

revoke all on public.persetujuan from anon, authenticated;

grant select, insert on public.persetujuan to authenticated;

drop trigger if exists log_aktivitas on public.persetujuan;

create trigger log_aktivitas after insert on public.persetujuan for each row execute function public.catat_log();