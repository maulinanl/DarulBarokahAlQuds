-- 14. Percepat aturan hak akses (RLS). Aturannya sama persis, hanya cara memeriksanya yang dibuat
--     sekali per permintaan, bukan sekali per baris. Tanpa ini, tabel besar (puluhan ribu setoran) terasa lambat.
-- Jalankan sekali di SQL Editor, sesudah 12 (dan 13 bila sudah ada).

create or replace function public.id_santri_binaan() returns setof uuid language sql stable security definer set search_path = public as $$
  select s.id from santri s
  join halaqah h on h.id = s.halaqah_id
  join ref_status_santri r on r.id = s.status_santri_id and r.kode = 'aktif'
  where h.asatidz_id = id_asatidz()
$$;

revoke all on function public.id_santri_binaan () from public, anon;

grant execute on function public.id_santri_binaan () to authenticated;

revoke all on function public.juz_dari (int, int) from public, anon;

grant execute on function public.juz_dari (int, int) to authenticated;

-- Admin: semua tabel
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('drop policy if exists admin_semua on public.%I', t);
    execute format('create policy admin_semua on public.%I for all to authenticated using ((select public.adalah_admin())) with check ((select public.adalah_admin()))', t);
  end loop;
end $$;

-- Data diri
drop policy if exists diri_sendiri on public.akun;

create policy diri_sendiri on public.akun for
select to authenticated using (
        id = (
            select auth.uid ()
        )
    );

drop policy if exists diri_sendiri on public.asatidz;

create policy diri_sendiri on public.asatidz for
select to authenticated using (
        akun_id = (
            select auth.uid ()
        )
    );

drop policy if exists diri_sendiri on public.wali;

create policy diri_sendiri on public.wali for
select to authenticated using (
        akun_id = (
            select auth.uid ()
        )
    );

drop policy if exists baca_kamar on public.kamar;

create policy baca_kamar on public.kamar for
select to authenticated using (
        (
            select public.peran_saya ()
        ) is not null
    );

drop policy if exists baca_halaqah on public.halaqah;

create policy baca_halaqah on public.halaqah for
select to authenticated using (
        (
            select public.peran_saya ()
        ) is not null
    );

drop policy if exists baca_pengaturan on public.pengaturan;

create policy baca_pengaturan on public.pengaturan for
select to authenticated using (
        (
            select public.peran_saya ()
        ) is not null
    );

drop policy if exists baca_terbit on public.pengumuman;

create policy baca_terbit on public.pengumuman for
select to authenticated using (
        (
            select public.peran_saya ()
        ) is not null
        and status_pengumuman_id = (
            select id
            from public.ref_status_pengumuman
            where
                kode = 'terbit'
        )
    );

-- Santri
drop policy if exists asatidz_baca on public.santri;

create policy asatidz_baca on public.santri for
select to authenticated using (
        id in (
            select public.id_santri_binaan ()
        )
    );

drop policy if exists wali_baca on public.santri;

create policy wali_baca on public.santri for
select to authenticated using (
        id = (
            select public.id_santri_anak ()
        )
    );

-- Kehadiran
drop policy if exists asatidz_baca on public.kehadiran;

create policy asatidz_baca on public.kehadiran for
select to authenticated using (
        santri_id in (
            select public.id_santri_binaan ()
        )
    );

drop policy if exists asatidz_tambah on public.kehadiran;

create policy asatidz_tambah on public.kehadiran for insert to authenticated
with
    check (
        santri_id in (
            select public.id_santri_binaan ()
        )
    );

drop policy if exists asatidz_ubah on public.kehadiran;

create policy asatidz_ubah on public.kehadiran
for update
    to authenticated using (
        santri_id in (
            select public.id_santri_binaan ()
        )
        and asatidz_id = (
            select public.id_asatidz ()
        )
    )
with
    check (
        santri_id in (
            select public.id_santri_binaan ()
        )
        and asatidz_id = (
            select public.id_asatidz ()
        )
    );

drop policy if exists wali_baca on public.kehadiran;

create policy wali_baca on public.kehadiran for
select to authenticated using (
        santri_id = (
            select public.id_santri_anak ()
        )
    );

-- Setoran
drop policy if exists asatidz_baca on public.setoran;

create policy asatidz_baca on public.setoran for
select to authenticated using (
        santri_id in (
            select public.id_santri_binaan ()
        )
    );

drop policy if exists asatidz_tambah on public.setoran;

create policy asatidz_tambah on public.setoran for insert to authenticated
with
    check (
        santri_id in (
            select public.id_santri_binaan ()
        )
    );

drop policy if exists asatidz_ubah on public.setoran;

create policy asatidz_ubah on public.setoran
for update
    to authenticated using (
        santri_id in (
            select public.id_santri_binaan ()
        )
        and asatidz_id = (
            select public.id_asatidz ()
        )
    )
with
    check (
        santri_id in (
            select public.id_santri_binaan ()
        )
        and asatidz_id = (
            select public.id_asatidz ()
        )
    );

drop policy if exists wali_baca on public.setoran;

create policy wali_baca on public.setoran for
select to authenticated using (
        santri_id = (
            select public.id_santri_anak ()
        )
    );

-- Tagihan
drop policy if exists wali_baca on public.tagihan;

create policy wali_baca on public.tagihan for
select to authenticated using (
        santri_id = (
            select public.id_santri_anak ()
        )
    );

-- Hafalan awal
drop policy if exists asatidz_binaan on public.hafalan_awal;

create policy asatidz_binaan on public.hafalan_awal for all to authenticated using (
    (
        select public.peran_saya ()
    ) = 'asatidz'
    and santri_id in (
        select public.id_santri_binaan ()
    )
)
with
    check (
        (
            select public.peran_saya ()
        ) = 'asatidz'
        and santri_id in (
            select public.id_santri_binaan ()
        )
    );

drop policy if exists wali_baca on public.hafalan_awal;

create policy wali_baca on public.hafalan_awal for
select to authenticated using (
        santri_id = (
            select public.id_santri_anak ()
        )
    );

-- Notifikasi dibaca
drop policy if exists milik_sendiri on public.notif_dibaca;

create policy milik_sendiri on public.notif_dibaca for all to authenticated using (
    akun_id = (
        select auth.uid ()
    )
    and (
        select public.peran_saya ()
    ) is not null
)
with
    check (
        akun_id = (
            select auth.uid ()
        )
        and (
            select public.peran_saya ()
        ) is not null
    );