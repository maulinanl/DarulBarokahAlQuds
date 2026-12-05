-- 1) Juz setoran dihitung otomatis dari AYAT TERAKHIR menurut Mushaf Pojok Menara Kudus
-- 2) Kehadiran & setoran baru hanya untuk santri aktif
-- 3) Tanggal bayar tidak boleh di masa depan
-- Dijalankan sekali di SQL Editor. Tidak menghapus data; kolom juz setoran lama dihitung ulang.
create or replace function public.juz_dari (p_surah int, p_ayat int) returns smallint language sql immutable as $$
  select count(*)::smallint from (values
    (1,1),(2,142),(2,253),(3,92),(4,24),(4,148),(5,83),(6,111),(7,88),(8,41),(9,94),(11,6),(12,53),(15,1),(17,1),
    (18,75),(21,1),(23,1),(25,21),(27,56),(29,46),(33,31),(36,28),(39,32),(41,47),(45,33),(51,31),(58,1),(67,1),(78,1)
  ) a(s, y) where (a.s, a.y) <= (p_surah, p_ayat)
$$;

grant
execute on function public.juz_dari (int, int) to authenticated,
service_role;

create or replace function public.isi_juz () returns trigger language plpgsql as $$
begin new.juz := public.juz_dari(new.surah_id, new.ayat_akhir); return new; end $$;

drop trigger if exists setoran_juz on public.setoran;

create trigger setoran_juz before insert
or
update on public.setoran for each row
execute function public.isi_juz ();

update public.setoran
set
    juz = public.juz_dari (surah_id, ayat_akhir)
where
    juz <> public.juz_dari (surah_id, ayat_akhir);

create or replace function public.cek_santri_aktif () returns trigger language plpgsql security definer
set
  search_path = public as $$
begin
  if exists (select 1 from santri s join ref_status_santri r on r.id = s.status_santri_id where s.id = new.santri_id and r.kode = 'aktif') then return new; end if;
  -- catatan kehadiran lama (sudah ada) tetap boleh diperbaiki
  if tg_table_name = 'kehadiran' then
    if exists (select 1 from kehadiran k where k.santri_id = new.santri_id and k.tanggal = new.tanggal and k.sesi_id = new.sesi_id) then return new; end if;
  end if;
  raise exception 'Santri tidak aktif, tidak dapat dicatat.';
end $$;

drop trigger if exists kehadiran_santri_aktif on public.kehadiran;

create trigger kehadiran_santri_aktif before insert on public.kehadiran for each row
execute function public.cek_santri_aktif ();

drop trigger if exists setoran_santri_aktif on public.setoran;

create trigger setoran_santri_aktif before insert on public.setoran for each row
execute function public.cek_santri_aktif ();

create or replace function public.cek_tanggal_bayar () returns trigger language plpgsql as $$
begin
  if new.tanggal_bayar > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal bayar tidak boleh di masa depan.'; end if;
  return new;
end $$;

drop trigger if exists tagihan_tanggal_bayar on public.tagihan;

create trigger tagihan_tanggal_bayar before insert
or
update of tanggal_bayar on public.tagihan for each row
execute function public.cek_tanggal_bayar ();