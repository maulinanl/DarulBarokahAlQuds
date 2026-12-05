-- 00. RESET. PERINGATAN: menghapus SEMUA tabel, data, view, dan function di schema public.
-- Jalankan hanya bila memang mulai dari nol. Akun login (Authentication > Users) tidak ikut terhapus;
-- hapus manual dari dashboard bila ada sisa percobaan lama.
drop schema if exists public cascade;
create schema public;
grant usage on schema public to anon, authenticated, service_role;
