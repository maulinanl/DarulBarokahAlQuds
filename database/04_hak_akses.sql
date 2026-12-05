-- 04. HAK AKSES (RLS). Admin mengelola semua; asatidz sebatas halaqahnya; wali sebatas anaknya.

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy admin_semua on public.%I for all to authenticated using (public.adalah_admin()) with check (public.adalah_admin())', t);
    if t like 'ref\_%' then
      execute format('create policy baca_pilihan on public.%I for select to authenticated using (true)', t);
    end if;
  end loop;
end $$;

-- Data diri sendiri (tetap terbaca walau masih memakai sandi sementara, agar halaman profil bisa tampil)
create policy diri_sendiri on public.akun for select to authenticated using (id = auth.uid());
create policy diri_sendiri on public.asatidz for select to authenticated using (akun_id = auth.uid());
create policy diri_sendiri on public.wali for select to authenticated using (akun_id = auth.uid());

create policy baca_kamar on public.kamar for select to authenticated using (public.peran_saya() is not null);
create policy baca_halaqah on public.halaqah for select to authenticated using (public.peran_saya() is not null);
create policy baca_pengaturan on public.pengaturan for select to authenticated using (public.peran_saya() is not null);

create policy asatidz_baca on public.santri for select to authenticated using (public.santri_binaan(id));
create policy wali_baca on public.santri for select to authenticated using (id = public.id_santri_anak());

create policy asatidz_baca on public.kehadiran for select to authenticated using (public.santri_binaan(santri_id));
create policy asatidz_tambah on public.kehadiran for insert to authenticated with check (public.santri_binaan(santri_id));
create policy asatidz_ubah on public.kehadiran for update to authenticated using (public.santri_binaan(santri_id)) with check (public.santri_binaan(santri_id));
create policy wali_baca on public.kehadiran for select to authenticated using (santri_id = public.id_santri_anak());

create policy asatidz_baca on public.setoran for select to authenticated using (public.santri_binaan(santri_id));
create policy asatidz_tambah on public.setoran for insert to authenticated with check (public.santri_binaan(santri_id));
create policy asatidz_ubah on public.setoran for update to authenticated using (public.santri_binaan(santri_id)) with check (public.santri_binaan(santri_id));
create policy wali_baca on public.setoran for select to authenticated using (santri_id = public.id_santri_anak());

create policy wali_baca on public.tagihan for select to authenticated using (santri_id = public.id_santri_anak());

create policy baca_terbit on public.pengumuman for select to authenticated using (
  public.peran_saya() is not null
  and status_pengumuman_id = (select id from public.ref_status_pengumuman where kode = 'terbit'));

-- Izin dasar. Pengunjung tanpa login (anon) tidak mendapat akses apa pun.
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from public, anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to authenticated, service_role;
