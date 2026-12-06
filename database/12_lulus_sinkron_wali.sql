-- 12. Status Lulus, akun wali mengikuti status santri, data wali tersinkron,
--     batas ubah setoran 7 hari, dan kehadiran hanya diubah oleh pencatatnya.
-- Jalankan sekali di SQL Editor, sesudah 11. Tidak menghapus data.
insert into
    public.ref_status_santri (kode, nama, urutan)
values ('lulus', 'Lulus', 4)
on conflict (kode) do nothing;

-- 1) Akun wali mengikuti status santri: selain Aktif berarti akun nonaktif.
create or replace function public.akun_wali_ikut_santri () returns trigger language plpgsql security definer
set
  search_path = public as $$
declare v_santri uuid; v_aktif boolean;
begin
  if tg_table_name = 'santri' then
    if new.status_santri_id = old.status_santri_id then return new; end if;
    v_santri := new.id;
  else
    v_santri := new.santri_id;
  end if;
  select r.kode = 'aktif' into v_aktif from santri s join ref_status_santri r on r.id = s.status_santri_id where s.id = v_santri;
  if tg_table_name = 'wali' and v_aktif then return new; end if; -- akun baru: biarkan sesuai pilihan admin
  update akun set status_akun_id = (select id from ref_status_akun where kode = case when v_aktif then 'aktif' else 'nonaktif' end)
  where id = (select akun_id from wali where santri_id = v_santri);
  return new;
end $$;

drop trigger if exists santri_akun_wali on public.santri;

create trigger santri_akun_wali
after
update on public.santri for each row
execute function public.akun_wali_ikut_santri ();

drop trigger if exists wali_akun_awal on public.wali;

create trigger wali_akun_awal
after insert on public.wali for each row
execute function public.akun_wali_ikut_santri ();

update public.akun
set
    status_akun_id = (
        select id
        from public.ref_status_akun
        where
            kode = 'nonaktif'
    )
where
    id in (
        select w.akun_id
        from public.wali w
            join public.santri s on s.id = w.santri_id
            join public.ref_status_santri r on r.id = s.status_santri_id
        where
            r.kode <> 'aktif'
    );

-- 2) Nama wali, hubungan, dan nomor WA: satu data, berubah di mana pun ikut berubah.
create or replace function public.sinkron_wali () returns trigger language plpgsql security definer
set
  search_path = public as $$
begin
  if tg_table_name = 'santri' then
    if (new.wali_nama, new.wali_hubungan_id, new.wali_no_wa) is distinct from (old.wali_nama, old.wali_hubungan_id, old.wali_no_wa) then
      update wali set nama = new.wali_nama, hubungan_id = new.wali_hubungan_id, no_wa = new.wali_no_wa
      where santri_id = new.id and (nama, hubungan_id, no_wa) is distinct from (new.wali_nama, new.wali_hubungan_id, new.wali_no_wa);
    end if;
  else
    update santri set wali_nama = new.nama, wali_hubungan_id = new.hubungan_id, wali_no_wa = new.no_wa
    where id = new.santri_id and (wali_nama, wali_hubungan_id, wali_no_wa) is distinct from (new.nama, new.hubungan_id, new.no_wa);
  end if;
  return new;
end $$;

-- Data lama yang berbeda: pakai isi profil akun (kecuali isiannya tidak valid).
update public.santri s
set
    wali_nama = w.nama,
    wali_hubungan_id = w.hubungan_id,
    wali_no_wa = w.no_wa
from public.wali w
where
    w.santri_id = s.id
    and w.nama ~ '[^[:space:]]'
    and regexp_replace(
        w.no_wa,
        '[[:space:]-]',
        '',
        'g'
    ) ~ '^(\+62|62|0)8[0-9]{6,13}$'
    and (
        s.wali_nama,
        s.wali_hubungan_id,
        s.wali_no_wa
    ) is distinct from (
        w.nama,
        w.hubungan_id,
        w.no_wa
    );

drop trigger if exists santri_sinkron_wali on public.santri;

create trigger santri_sinkron_wali
after
update on public.santri for each row
execute function public.sinkron_wali ();

drop trigger if exists wali_sinkron_santri on public.wali;

create trigger wali_sinkron_santri
after insert
or
update on public.wali for each row
execute function public.sinkron_wali ();

-- 3) Asatidz hanya mencatat/mengubah setoran sampai 7 hari ke belakang. Admin tidak dibatasi.
create or replace function public.batas_setoran () returns trigger language plpgsql security definer
set
  search_path = public as $$
declare batas date := (now() at time zone 'Asia/Jakarta')::date - 7;
begin
  if peran_saya() = 'asatidz' and (new.tanggal < batas or (tg_op = 'UPDATE' and old.tanggal < batas)) then
    raise exception 'Setoran lebih dari 7 hari yang lalu hanya dapat diubah oleh administrator.';
  end if;
  return new;
end $$;

drop trigger if exists setoran_batas on public.setoran;

create trigger setoran_batas before insert
or
update on public.setoran for each row
execute function public.batas_setoran ();

-- 4) Kehadiran hanya boleh diubah oleh asatidz yang mencatatnya.
drop policy if exists asatidz_ubah on public.kehadiran;

create policy asatidz_ubah on public.kehadiran
for update
    to authenticated using (
        public.santri_binaan (santri_id)
        and asatidz_id = public.id_asatidz ()
    )
with
    check (
        public.santri_binaan (santri_id)
        and asatidz_id = public.id_asatidz ()
    );