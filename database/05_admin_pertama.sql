-- 05. ADMIN PERTAMA (satu-satunya admin)
-- Langkah: Supabase > Authentication > Users > Add user (isi email & sandi, centang Auto Confirm).
-- Lalu ganti email, nama, jabatan, dan nomor di bawah ini, kemudian jalankan.
do $$
declare
  v_email text := 'admin@darulbarokah.id';
  v_id uuid;
begin
  select id into v_id from auth.users where email = v_email;
  if v_id is null then raise exception 'User % belum dibuat di Authentication.', v_email; end if;
  insert into public.akun (id, peran_id, status_akun_id, wajib_ganti_sandi)
  values (v_id, (select id from public.ref_peran where kode = 'admin'), (select id from public.ref_status_akun where kode = 'aktif'), false);
  insert into public.admin (akun_id, nama, jabatan, email, no_wa)
  values (v_id, 'Administrator', 'Administrator', v_email, '081200000000');
end $$;