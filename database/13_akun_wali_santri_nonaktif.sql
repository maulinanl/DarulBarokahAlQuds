-- 13. Akun wali santri yang tidak aktif (lulus, mutasi, nonaktif) tidak bisa diaktifkan manual.
-- Aktifkan santrinya lebih dulu; akun wali ikut aktif otomatis. Jalankan sekali di SQL Editor, sesudah 12.
create or replace function public.jaga_akun_wali() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status_akun_id is distinct from old.status_akun_id
     and exists (select 1 from ref_status_akun where id = new.status_akun_id and kode = 'aktif')
     and exists (select 1 from wali w join santri s on s.id = w.santri_id
                 join ref_status_santri r on r.id = s.status_santri_id
                 where w.akun_id = new.id and r.kode <> 'aktif') then
    raise exception 'Santri tidak aktif. Aktifkan santrinya lebih dulu, akun wali akan ikut aktif.';
  end if;
  return new;
end $$;

drop trigger if exists akun_jaga_wali on public.akun;

create trigger akun_jaga_wali before update on public.akun for each row execute function public.jaga_akun_wali();