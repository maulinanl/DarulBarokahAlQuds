-- 03. ATURAN BISNIS (function bantu dan trigger)

-- Peran pengguna yang sedang login. NULL bila akun nonaktif atau masih memakai sandi sementara.
create function public.peran_saya() returns text language sql stable security definer set search_path = public as $$
  select p.kode::text from akun a
  join ref_peran p on p.id = a.peran_id
  join ref_status_akun s on s.id = a.status_akun_id
  where a.id = auth.uid() and s.kode = 'aktif' and not a.wajib_ganti_sandi
$$;
create function public.adalah_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(peran_saya() = 'admin', false)
$$;
create function public.id_admin() returns uuid language sql stable security definer set search_path = public as $$
  select id from admin where akun_id = auth.uid() and peran_saya() = 'admin'
$$;
create function public.id_asatidz() returns uuid language sql stable security definer set search_path = public as $$
  select id from asatidz where akun_id = auth.uid() and peran_saya() = 'asatidz'
$$;
create function public.id_santri_anak() returns uuid language sql stable security definer set search_path = public as $$
  select santri_id from wali where akun_id = auth.uid() and peran_saya() = 'wali'
$$;
create function public.santri_binaan(p_santri uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from santri s join halaqah h on h.id = s.halaqah_id
                 where s.id = p_santri and h.asatidz_id = id_asatidz())
$$;

create function public.cap_diubah() returns trigger language plpgsql as $$
begin new.diubah_pada := now(); return new; end $$;
create trigger akun_diubah before update on public.akun for each row execute function public.cap_diubah();
create trigger santri_diubah before update on public.santri for each row execute function public.cap_diubah();
create trigger pengumuman_diubah before update on public.pengumuman for each row execute function public.cap_diubah();

-- Santri aktif wajib punya kamar yang aktif, sesuai jenis kelamin, dan belum penuh.
create function public.cek_kamar_santri() returns trigger language plpgsql security definer set search_path = public as $$
declare k kamar; jml integer; aktif_id smallint;
begin
  select id into aktif_id from ref_status_santri where kode = 'aktif';
  if tg_op = 'UPDATE' and new.kamar_id is not distinct from old.kamar_id
     and new.status_santri_id = old.status_santri_id and new.jenis_kelamin_id = old.jenis_kelamin_id then
    return new;
  end if;
  if new.status_santri_id <> aktif_id then return new; end if;
  if new.kamar_id is null then raise exception 'Santri aktif wajib punya kamar.'; end if;
  select * into k from kamar where id = new.kamar_id for update;  -- kunci agar tidak terisi ganda
  if not k.aktif then raise exception 'Kamar % tidak aktif.', k.nama; end if;
  if k.jenis_kelamin_id <> new.jenis_kelamin_id then raise exception 'Peruntukan kamar % tidak sesuai jenis kelamin santri.', k.nama; end if;
  select count(*) into jml from santri where kamar_id = k.id and status_santri_id = aktif_id and id <> new.id;
  if jml >= k.kapasitas then raise exception 'Kamar % sudah penuh.', k.nama; end if;
  return new;
end $$;
create trigger santri_cek_kamar before insert or update on public.santri for each row execute function public.cek_kamar_santri();

create function public.cek_ubah_kamar() returns trigger language plpgsql security definer set search_path = public as $$
declare jml integer;
begin
  select count(*) into jml from santri s join ref_status_santri r on r.id = s.status_santri_id
  where s.kamar_id = old.id and r.kode = 'aktif';
  if jml > 0 and new.jenis_kelamin_id <> old.jenis_kelamin_id then raise exception 'Peruntukan tidak bisa diganti: masih ada % santri aktif.', jml; end if;
  if jml > 0 and not new.aktif then raise exception 'Kamar tidak bisa dinonaktifkan: masih ada % santri aktif.', jml; end if;
  if jml > new.kapasitas then raise exception 'Kapasitas lebih kecil dari jumlah penghuni (%).', jml; end if;
  return new;
end $$;
create trigger kamar_cek_ubah before update on public.kamar for each row execute function public.cek_ubah_kamar();

-- Setiap perpindahan halaqah tercatat otomatis.
create function public.catat_pindah_halaqah() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.halaqah_id <> old.halaqah_id then
    insert into riwayat_halaqah (santri_id, dari_halaqah_id, ke_halaqah_id, alasan, dipindah_oleh)
    values (new.id, old.halaqah_id, new.halaqah_id, nullif(left(current_setting('app.alasan', true), 120), ''), id_admin());
  end if;
  return new;
end $$;
create trigger santri_pindah_halaqah after update on public.santri for each row execute function public.catat_pindah_halaqah();

create function public.cek_kehadiran() returns trigger language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if new.tanggal > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal tidak boleh di masa depan.'; end if;
  select kode into st from ref_status_kehadiran where id = new.status_kehadiran_id;
  if st in ('izin', 'sakit') and coalesce(btrim(new.keterangan), '') = '' then raise exception 'Keterangan wajib diisi untuk Izin atau Sakit.'; end if;
  if tg_op = 'INSERT' then
    if peran_saya() = 'asatidz' then new.asatidz_id := id_asatidz();
    elsif new.asatidz_id is null then
      select h.asatidz_id into new.asatidz_id from santri s join halaqah h on h.id = s.halaqah_id where s.id = new.santri_id;
    end if;
  elsif peran_saya() = 'asatidz' then new.asatidz_id := old.asatidz_id;
  end if;
  new.diinput_oleh := coalesce(auth.uid(), new.diinput_oleh);
  new.diubah_pada := now();
  return new;
end $$;
create trigger kehadiran_cek before insert or update on public.kehadiran for each row execute function public.cek_kehadiran();

create function public.cek_setoran() returns trigger language plpgsql security definer set search_path = public as $$
declare s ref_surah;
begin
  if new.tanggal > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal tidak boleh di masa depan.'; end if;
  select * into s from ref_surah where id = new.surah_id;
  if new.ayat_akhir > s.jumlah_ayat then raise exception 'Surah % hanya memiliki % ayat.', s.nama, s.jumlah_ayat; end if;
  if peran_saya() = 'asatidz' then
    if tg_op = 'INSERT' then new.asatidz_id := id_asatidz(); else new.asatidz_id := old.asatidz_id; end if;
  end if;
  return new;
end $$;
create trigger setoran_cek before insert or update on public.setoran for each row execute function public.cek_setoran();

-- Pembayaran: tagihan lunas tidak bisa diubah nominalnya atau dihapus; pembatalan wajib beralasan dan tercatat.
create function public.cek_tagihan() returns trigger language plpgsql security definer set search_path = public as $$
declare alasan_batal text := btrim(coalesce(current_setting('app.alasan', true), ''));
begin
  if tg_op = 'DELETE' then
    if old.tanggal_bayar is not null or exists (select 1 from riwayat_pembatalan where tagihan_id = old.id) then
      raise exception 'Tagihan yang pernah dibayar tidak boleh dihapus.';
    end if;
    return old;
  end if;
  if old.tanggal_bayar is not null then
    if new.tanggal_bayar is null then
      if alasan_batal = '' then raise exception 'Gunakan batalkan_pembayaran() dan isi alasannya.'; end if;
      insert into riwayat_pembatalan (tagihan_id, tanggal_bayar_lama, metode_bayar_lama_id, alasan, dibatalkan_oleh)
      values (old.id, old.tanggal_bayar, old.metode_bayar_id, left(alasan_batal, 150), id_admin());
      new.dicatat_oleh := null;
    elsif new.nominal <> old.nominal or new.santri_id <> old.santri_id or new.periode <> old.periode then
      raise exception 'Tagihan lunas tidak boleh diubah.';
    end if;
  elsif new.tanggal_bayar is not null then
    new.dicatat_oleh := id_admin();
  end if;
  return new;
end $$;
create trigger tagihan_cek before update or delete on public.tagihan for each row execute function public.cek_tagihan();

-- ===== Function yang dipanggil dari tampilan =====
create function public.pindah_halaqah(p_santri uuid, p_halaqah integer, p_alasan text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not adalah_admin() then raise exception 'Hanya admin.'; end if;
  perform set_config('app.alasan', coalesce(p_alasan, ''), true);
  update santri set halaqah_id = p_halaqah where id = p_santri;
  if not found then raise exception 'Santri tidak ditemukan.'; end if;
  perform set_config('app.alasan', '', true);
end $$;

create function public.batalkan_pembayaran(p_tagihan bigint, p_alasan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not adalah_admin() then raise exception 'Hanya admin.'; end if;
  if coalesce(btrim(p_alasan), '') = '' then raise exception 'Alasan pembatalan wajib diisi.'; end if;
  perform set_config('app.alasan', p_alasan, true);
  update tagihan set tanggal_bayar = null, metode_bayar_id = null, catatan = null where id = p_tagihan and tanggal_bayar is not null;
  if not found then raise exception 'Tagihan belum dibayar atau tidak ditemukan.'; end if;
  perform set_config('app.alasan', '', true);
end $$;

create function public.buat_tagihan(p_periode date) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not adalah_admin() then raise exception 'Hanya admin.'; end if;
  insert into tagihan (santri_id, periode, nominal)
  select s.id, date_trunc('month', p_periode)::date, p.nominal_spp
  from santri s join ref_status_santri r on r.id = s.status_santri_id and r.kode = 'aktif' cross join pengaturan p
  on conflict (santri_id, periode) do nothing;
  get diagnostics n = row_count; return n;
end $$;

create function public.ubah_nominal_spp(p_nominal integer, p_dari date) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not adalah_admin() then raise exception 'Hanya admin.'; end if;
  update pengaturan set nominal_spp = p_nominal where id = 1;
  update tagihan set nominal = p_nominal where tanggal_bayar is null and periode >= date_trunc('month', p_dari)::date and nominal <> p_nominal;
  get diagnostics n = row_count; return n;
end $$;

create function public.cek_no_wa(p text) returns text language plpgsql immutable as $$
begin
  if p is null or regexp_replace(p, '[\s-]', '', 'g') !~ '^(\+62|62|0)8[0-9]{8,12}$' then raise exception 'Nomor WhatsApp tidak valid.'; end if;
  return btrim(p);
end $$;

create function public.ubah_wa_saya(p_no_wa text) returns void
language plpgsql security definer set search_path = public as $$
declare v text := cek_no_wa(p_no_wa);
begin
  case peran_saya()
    when 'admin' then update admin set no_wa = v where akun_id = auth.uid();
    when 'asatidz' then update asatidz set no_wa = v where akun_id = auth.uid();
    when 'wali' then update wali set no_wa = v where akun_id = auth.uid();
    else raise exception 'Akun tidak aktif atau kata sandi sementara belum diganti.';
  end case;
end $$;

create function public.ubah_profil_wali(p_nama text, p_hubungan smallint, p_no_wa text, p_email text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(peran_saya(), '') <> 'wali' then raise exception 'Hanya wali yang aktif.'; end if;
  if coalesce(btrim(p_nama), '') = '' then raise exception 'Nama wali wajib diisi.'; end if;
  update wali set nama = btrim(p_nama), hubungan_id = p_hubungan, no_wa = cek_no_wa(p_no_wa), email = nullif(lower(btrim(p_email)), '')
  where akun_id = auth.uid();
end $$;

-- Wali hanya melihat NAMA pengampu, tanpa email dan nomornya.
create function public.pengampu_anak() returns table (halaqah varchar, asatidz varchar)
language sql stable security definer set search_path = public as $$
  select h.nama, a.nama from santri s join halaqah h on h.id = s.halaqah_id left join asatidz a on a.id = h.asatidz_id
  where s.id = id_santri_anak()
$$;

-- Begitu pengguna mengganti sandi, kewajiban ganti sandi dicabut.
-- Saat admin membuat sandi baru, server men-set wajib_ganti_sandi = true SESUDAH mengganti sandi.
create function public.sandi_sudah_diganti() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update akun set wajib_ganti_sandi = false where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists akun_sandi_diganti on auth.users;
create trigger akun_sandi_diganti after update of encrypted_password on auth.users for each row execute function public.sandi_sudah_diganti();
