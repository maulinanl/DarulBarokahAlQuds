-- Asatidz hanya boleh mengisi/mengubah kehadiran sampai 7 hari ke belakang. Admin tidak dibatasi.
-- Cukup dijalankan sekali di SQL Editor. Tidak menghapus data.
create or replace function public.batas_kehadiran() returns trigger language plpgsql security definer set search_path = public as $$
declare batas date := (now() at time zone 'Asia/Jakarta')::date - 7;
begin
  if peran_saya() = 'asatidz' and (new.tanggal < batas or (tg_op = 'UPDATE' and old.tanggal < batas)) then
    raise exception 'Kehadiran lebih dari 7 hari yang lalu hanya dapat diubah oleh administrator.';
  end if;
  return new;
end $$;

drop trigger if exists kehadiran_batas on public.kehadiran;

create trigger kehadiran_batas before insert or update on public.kehadiran for each row execute function public.batas_kehadiran();