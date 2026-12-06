-- 11. Kunci isian di database, rapikan santri nonaktif, dan batasi ubah setoran.
-- Jalankan sekali di SQL Editor (sesudah 06-10). Tidak menghapus data; kamar santri nonaktif dikosongkan.

-- 1) Nama tidak boleh kosong, nomor WhatsApp harus valid, tanggal lahir harus sebelum hari ini.
--    Hanya isian yang baru atau diubah yang diperiksa, jadi data lama tidak menghalangi perubahan lain.
create or replace function public.cek_isian() returns trigger language plpgsql set search_path = public as $$
declare
  baru jsonb := to_jsonb(new);
  lama jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  k text; v text;
begin
  foreach k in array array['nama', 'wali_nama', 'no_wa', 'wali_no_wa', 'tanggal_lahir'] loop
    v := baru ->> k;
    if v is null or v is not distinct from (lama ->> k) then continue; end if;
    if k in ('nama', 'wali_nama') and v !~ '[^[:space:]]' then raise exception 'Nama tidak boleh kosong.'; end if;
    if k in ('no_wa', 'wali_no_wa') and regexp_replace(v, '[[:space:]-]', '', 'g') !~ '^(\+62|62|0)8[0-9]{6,13}$' then
      raise exception 'Nomor WhatsApp tidak valid.';
    end if;
    if k = 'tanggal_lahir' and v::date >= (now() at time zone 'Asia/Jakarta')::date then
      raise exception 'Tanggal lahir harus sebelum hari ini.';
    end if;
  end loop;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['santri', 'wali', 'asatidz', 'admin'] loop
    execute format('drop trigger if exists cek_isian on public.%I', t);
    execute format('create trigger cek_isian before insert or update on public.%I for each row execute function public.cek_isian()', t);
  end loop;
end $$;

-- 2) Santri tidak aktif / mutasi: kamar dilepas, dan tidak lagi menjadi binaan asatidz.
--    Halaqah terakhir tetap tersimpan sebagai riwayat (dipakai lagi bila santri diaktifkan).
create or replace function public.lepas_kamar() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from ref_status_santri where id = new.status_santri_id and kode <> 'aktif') then new.kamar_id := null; end if;
  return new;
end $$;

drop trigger if exists santri_lepas_kamar on public.santri;

create trigger santri_lepas_kamar before insert or update on public.santri for each row execute function public.lepas_kamar();

update public.santri
set
    kamar_id = null
where
    kamar_id is not null
    and status_santri_id in (
        select id
        from public.ref_status_santri
        where
            kode <> 'aktif'
    );

create or replace function public.santri_binaan(p_santri uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from santri s
                 join halaqah h on h.id = s.halaqah_id
                 join ref_status_santri r on r.id = s.status_santri_id and r.kode = 'aktif'
                 where s.id = p_santri and h.asatidz_id = id_asatidz())
$$;

-- 3) Asatidz hanya boleh mengubah setoran yang ia catat sendiri (admin tetap boleh semua).
drop policy if exists asatidz_ubah on public.setoran;

create policy asatidz_ubah on public.setoran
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