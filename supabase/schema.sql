-- =====================================================================
-- Darul Barokah Al-Quds : skema Supabase (PostgreSQL)
-- Jalankan di Supabase Dashboard -> SQL Editor (sekali, berurutan).
-- Peran: admin, asatidz, wali.  Semua tabel memakai Row Level Security.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Master data
-- ---------------------------------------------------------------------
create table public.surah (
    no smallint primary key check (no between 1 and 114),
    nama text not null,
    jumlah_ayat smallint not null,
    juz_awal smallint not null
);

create table public.halaqah (
    id smallint generated always as identity primary key,
    nama text not null unique -- mis. 'Halaqah Ustadz Ridwan'
);

-- Satu baris per pengguna login. Peran HANYA boleh diubah admin/service role.
create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    role text not null check (
        role in ('admin', 'asatidz', 'wali')
    ),
    nama text not null,
    created_at timestamptz not null default now()
);

create table public.asatidz (
    niy text primary key,
    user_id uuid unique references auth.users (id) on delete set null,
    nama text not null,
    jk text check (jk in ('L', 'P')),
    email text unique,
    wa text,
    jabatan text default 'Pengampu Halaqah',
    halaqah_id smallint unique references public.halaqah (id),
    status text not null default 'Menunggu' check (
        status in (
            'Aktif',
            'Nonaktif',
            'Menunggu'
        )
    ),
    daftar date not null default current_date
);

create table public.santri (
    nis text primary key,
    nama text not null,
    jk text not null check (jk in ('L', 'P')),
    lahir date,
    daftar date not null default current_date,
    status text not null default 'Aktif' check (
        status in (
            'Aktif',
            'Tidak Aktif',
            'Mutasi'
        )
    ),
    kamar text,
    halaqah_id smallint references public.halaqah (id),
    kota text,
    alamat text,
    wali_nama text,
    hub text,
    wa text
);

create index on public.santri (halaqah_id);

-- Satu akun wali = satu santri; login memakai NIS, jadi NIS harus unik di sini.
create table public.wali (
    id bigint generated always as identity primary key,
    user_id uuid unique references auth.users (id) on delete set null,
    nis text not null references public.santri (nis) on delete cascade,
    nama text not null,
    hub text not null,
    wa text,
    status text not null default 'Menunggu' check (
        status in (
            'Aktif',
            'Nonaktif',
            'Menunggu'
        )
    ),
    aktivasi date,
    unique (nis)
);

create table public.riwayat_penempatan (
    id bigint generated always as identity primary key,
    tgl date not null default current_date,
    nis text not null references public.santri (nis) on delete cascade,
    dari smallint references public.halaqah (id),
    ke smallint references public.halaqah (id),
    alasan text,
    oleh text
);

-- ---------------------------------------------------------------------
-- 2. Pengajuan aktivasi akun (diisi oleh Edge Function, bukan klien)
-- ---------------------------------------------------------------------
create table public.pengajuan_aktivasi (
    ref text primary key, -- PA-W-20261102-4821
    tipe text not null check (tipe in ('wali', 'asatidz')),
    nama text not null,
    hub text,
    wa text,
    nis text, -- NIS santri (wali)
    niy text,
    email text,
    wali_id bigint references public.wali (id) on delete set null,
    waktu timestamptz not null default now(),
    status text not null default 'Menunggu Verifikasi' check (
        status in (
            'Menunggu Verifikasi',
            'Disetujui',
            'Ditolak'
        )
    ),
    putus_waktu timestamptz,
    putus_catatan text,
    putus_oleh uuid references auth.users (id)
);

-- ---------------------------------------------------------------------
-- 3. Monitoring: kehadiran & pembelajaran Al-Qur'an
-- ---------------------------------------------------------------------
create table public.kehadiran (
    id bigint generated always as identity primary key,
    tgl date not null,
    keg text not null check (
        keg in ('pagi', 'siang', 'malam')
    ),
    nis text not null references public.santri (nis) on delete cascade,
    status text not null check (
        status in (
            'Hadir',
            'Izin',
            'Sakit',
            'Alfa'
        )
    ),
    niy text references public.asatidz (niy),
    ket text,
    unique (tgl, keg, nis) -- dasar upsert
);

create index on public.kehadiran (nis, tgl desc);

create table public.pembelajaran (
    id bigint generated always as identity primary key,
    tgl date not null default current_date,
    nis text not null references public.santri (nis) on delete cascade,
    jenis text not null check (
        jenis in ('Hafalan', 'Membaca')
    ),
    surah smallint not null references public.surah (no),
    a1 smallint not null check (a1 >= 1),
    a2 smallint not null,
    juz smallint,
    status text not null check (
        status in ('Lancar', 'Mengulang')
    ),
    catatan text,
    niy text references public.asatidz (niy),
    check (a2 >= a1)
);

create index on public.pembelajaran (nis, tgl desc);

-- ---------------------------------------------------------------------
-- 4. Keuangan & konten
-- ---------------------------------------------------------------------
create table public.pengaturan (
    key text primary key,
    value jsonb not null
);

insert into
    public.pengaturan (key, value)
values ('spp_nominal', '350000'),
    (
        'rekening',
        '{"bank":"[Nama Bank]","no":"[Nomor Rekening]","an":"Pondok Pesantren Darul Barokah Al-Quds"}'
    );

create table public.pembayaran (
    id bigint generated always as identity primary key,
    nis text not null references public.santri (nis) on delete cascade,
    bulan text not null check (
        bulan ~ '^\d{4}-(0[1-9]|1[0-2])$'
    ), -- 'YYYY-MM'
    jenis text not null default 'SPP',
    nominal integer not null check (nominal > 0),
    status text not null default 'Belum Bayar' check (
        status in ('Lunas', 'Belum Bayar')
    ),
    tgl_bayar date,
    metode text check (
        metode in ('Tunai', 'Transfer Bank')
    ),
    catatan text,
    dicatat_oleh uuid references auth.users (id),
    unique (nis, bulan, jenis),
    check (
        (status = 'Lunas') = (
            tgl_bayar is not null
            and metode is not null
        )
    )
);

create index on public.pembayaran (bulan);

create table public.pengumuman (
    id bigint generated always as identity primary key,
    judul text not null,
    isi text not null,
    kategori text not null default 'Umum' check (
        kategori in (
            'Umum',
            'Akademik',
            'Kegiatan',
            'Keuangan'
        )
    ),
    tgl date not null default current_date,
    status text not null default 'Draft' check (status in ('Draft', 'Terbit')),
    penting boolean not null default false
);

-- Status tampil: 'Menunggak' bila belum lunas dan bulannya sudah lewat.
create view public.v_pembayaran
with (security_invoker = true) as
select
    p.*,
    case
        when p.status = 'Lunas' then 'Lunas'
        when p.bulan < to_char(current_date, 'YYYY-MM') then 'Menunggak'
        else 'Belum Bayar'
    end as status_tampil
from public.pembayaran p;

-- ---------------------------------------------------------------------
-- 5. Fungsi bantu untuk RLS (SECURITY DEFINER agar tidak rekursif)
-- ---------------------------------------------------------------------
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

-- NIY asatidz yang sedang login (hanya bila akunnya Aktif)
create function public.my_niy() returns text
language sql stable security definer set search_path = '' as $$
  select niy from public.asatidz where user_id = (select auth.uid()) and status = 'Aktif';
$$;

-- NIS santri milik wali yang sedang login (hanya bila akunnya Aktif)
create function public.my_nis() returns text
language sql stable security definer set search_path = '' as $$
  select nis from public.wali where user_id = (select auth.uid()) and status = 'Aktif';
$$;

-- Apakah santri ini berada di halaqah asatidz yang sedang login?
create function public.santri_di_halaqah_saya(p_nis text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.santri s
    join public.asatidz a on a.halaqah_id = s.halaqah_id
    where s.nis = p_nis and a.user_id = (select auth.uid()) and a.status = 'Aktif'
  );
$$;

revoke all on function public.is_admin (),
public.my_niy (),
public.my_nis (),
public.santri_di_halaqah_saya (text)
from public, anon;

grant
execute on function public.is_admin (),
public.my_niy (),
public.my_nis (),
public.santri_di_halaqah_saya (text) to authenticated;

-- ---------------------------------------------------------------------
-- 6. Trigger: catat riwayat perpindahan halaqah otomatis
-- ---------------------------------------------------------------------
create function public.catat_riwayat_halaqah() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.halaqah_id is distinct from old.halaqah_id then
    insert into public.riwayat_penempatan (nis, dari, ke, alasan, oleh)
    values (new.nis, old.halaqah_id, new.halaqah_id,
            nullif(current_setting('app.alasan_pindah', true), ''),
            (select nama from public.profiles where id = (select auth.uid())));
  end if;
  return new;
end; $$;

create trigger trg_riwayat_halaqah
after update of halaqah_id on public.santri
for each row execute function public.catat_riwayat_halaqah();

-- ---------------------------------------------------------------------
-- 7. RPC khusus admin
-- ---------------------------------------------------------------------
create function public.pindah_halaqah(p_nis text, p_halaqah smallint, p_alasan text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin' using errcode = '42501'; end if;
  perform set_config('app.alasan_pindah', coalesce(p_alasan, ''), true);
  update public.santri set halaqah_id = p_halaqah where nis = p_nis;
end; $$;

create function public.buat_tagihan(p_bulan text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_nominal integer; v_n integer;
begin
  if not public.is_admin() then raise exception 'Hanya admin' using errcode = '42501'; end if;
  select (value)::text::integer into v_nominal from public.pengaturan where key = 'spp_nominal';
  insert into public.pembayaran (nis, bulan, nominal)
  select nis, p_bulan, v_nominal from public.santri where status = 'Aktif'
  on conflict (nis, bulan, jenis) do nothing;
  get diagnostics v_n = row_count;
  return v_n;                                    -- jumlah tagihan baru
end; $$;

create function public.catat_bayar(p_id bigint, p_tgl date, p_metode text, p_catatan text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin' using errcode = '42501'; end if;
  update public.pembayaran
     set status = 'Lunas', tgl_bayar = p_tgl, metode = p_metode,
         catatan = p_catatan, dicatat_oleh = (select auth.uid())
   where id = p_id;
end; $$;

create function public.batalkan_bayar(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin' using errcode = '42501'; end if;
  update public.pembayaran
     set status = 'Belum Bayar', tgl_bayar = null, metode = null, catatan = null, dicatat_oleh = null
   where id = p_id;
end; $$;

-- Nominal baru berlaku untuk tagihan BELUM LUNAS mulai bulan tertentu.
create function public.ubah_nominal_spp(p_nominal integer, p_dari_bulan text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if not public.is_admin() then raise exception 'Hanya admin' using errcode = '42501'; end if;
  update public.pengaturan set value = to_jsonb(p_nominal) where key = 'spp_nominal';
  update public.pembayaran set nominal = p_nominal
   where status = 'Belum Bayar' and jenis = 'SPP' and bulan >= p_dari_bulan;
  get diagnostics v_n = row_count;
  return v_n;
end; $$;

create function public.putuskan_pengajuan(p_ref text, p_setuju boolean, p_catatan text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.pengajuan_aktivasi;
begin
  if not public.is_admin() then raise exception 'Hanya admin' using errcode = '42501'; end if;
  select * into p from public.pengajuan_aktivasi where ref = p_ref for update;
  if not found then raise exception 'Pengajuan tidak ditemukan'; end if;
  if p.status <> 'Menunggu Verifikasi' then raise exception 'Pengajuan sudah diputuskan'; end if;

  update public.pengajuan_aktivasi
     set status = case when p_setuju then 'Disetujui' else 'Ditolak' end,
         putus_waktu = now(), putus_catatan = p_catatan, putus_oleh = (select auth.uid())
   where ref = p_ref;

  if p.tipe = 'wali' then
    update public.wali
       set status = case when p_setuju then 'Aktif' else 'Nonaktif' end,
           aktivasi = case when p_setuju then current_date else aktivasi end
     where id = p.wali_id;
  else
    update public.asatidz
       set status = case when p_setuju then 'Aktif' else 'Nonaktif' end
     where niy = p.niy;
  end if;
end; $$;

-- Progres hafalan: ayat 'Lancar' (rentang tumpang tindih dihitung sekali).
create function public.progres_hafalan(p_nis text)
returns table (surah smallint, nama text, juz_awal smallint, hafal integer, total smallint)
language sql stable security invoker set search_path = '' as $$
  with cov as (
    select p.surah, range_agg(int4range(p.a1, p.a2, '[]')) as r
    from public.pembelajaran p
    where p.nis = p_nis and p.jenis = 'Hafalan' and p.status = 'Lancar'
    group by p.surah
  )
  select s.no, s.nama, s.juz_awal,
         least(coalesce((select sum(upper(x) - lower(x)) from unnest(c.r) x), 0), s.jumlah_ayat)::integer,
         s.jumlah_ayat
  from public.surah s left join cov c on c.surah = s.no
  order by s.no;
$$;

revoke all on function public.pindah_halaqah (text, smallint, text),
public.buat_tagihan (text),
public.catat_bayar (bigint, date, text, text),
public.batalkan_bayar (bigint),
public.ubah_nominal_spp (integer, text),
public.putuskan_pengajuan (text, boolean, text)
from public, anon;

grant
execute on function public.pindah_halaqah (text, smallint, text),
public.buat_tagihan (text),
public.catat_bayar (bigint, date, text, text),
public.batalkan_bayar (bigint),
public.ubah_nominal_spp (integer, text),
public.putuskan_pengajuan (text, boolean, text) to authenticated;

grant
execute on function public.progres_hafalan (text) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Row Level Security
-- ---------------------------------------------------------------------
alter table public.surah enable row level security;

alter table public.halaqah enable row level security;

alter table public.profiles enable row level security;

alter table public.asatidz enable row level security;

alter table public.santri enable row level security;

alter table public.wali enable row level security;

alter table public.riwayat_penempatan enable row level security;

alter table public.pengajuan_aktivasi enable row level security;

alter table public.kehadiran enable row level security;

alter table public.pembelajaran enable row level security;

alter table public.pengaturan enable row level security;

alter table public.pembayaran enable row level security;

alter table public.pengumuman enable row level security;

-- Master (baca: semua yang login; tulis: admin)
create policy surah_read on public.surah for
select to authenticated using (true);

create policy halaqah_read on public.halaqah for
select to authenticated using (true);

create policy halaqah_admin on public.halaqah for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

-- profiles: baca milik sendiri; admin kelola. Pengguna TIDAK bisa ubah role.
create policy profiles_self on public.profiles for
select to authenticated using (
        id = (
            select auth.uid ()
        )
        or public.is_admin ()
    );

create policy profiles_admin on public.profiles for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

-- asatidz: baris sendiri (apa pun statusnya, agar login bisa menampilkan "Menunggu"), admin semua
create policy asatidz_self on public.asatidz for
select to authenticated using (
        user_id = (
            select auth.uid ()
        )
        or public.is_admin ()
    );

create policy asatidz_admin on public.asatidz for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

-- santri
create policy santri_admin on public.santri for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

create policy santri_wali on public.santri for
select to authenticated using (
        nis = (
            select public.my_nis ()
        )
    );

create policy santri_asatidz on public.santri for
select to authenticated using (
        halaqah_id is not null
        and halaqah_id = (
            select halaqah_id
            from public.asatidz
            where
                niy = (
                    select public.my_niy ()
                )
        )
    );

-- wali
create policy wali_self on public.wali for
select to authenticated using (
        user_id = (
            select auth.uid ()
        )
        or public.is_admin ()
    );

create policy wali_admin on public.wali for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

-- riwayat & pengajuan: admin saja (pengajuan dibuat Edge Function dengan service role)
create policy riwayat_admin on public.riwayat_penempatan for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

create policy pengajuan_admin on public.pengajuan_aktivasi for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

-- kehadiran
create policy kehadiran_admin on public.kehadiran for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

create policy kehadiran_wali on public.kehadiran for
select to authenticated using (
        nis = (
            select public.my_nis ()
        )
    );

create policy kehadiran_asatidz_read on public.kehadiran for
select to authenticated using (
        public.santri_di_halaqah_saya (nis)
    );

create policy kehadiran_asatidz_write on public.kehadiran for insert to authenticated
with
    check (
        niy = (
            select public.my_niy ()
        )
        and public.santri_di_halaqah_saya (nis)
    );

create policy kehadiran_asatidz_update on public.kehadiran
for update
    to authenticated using (
        public.santri_di_halaqah_saya (nis)
    )
with
    check (
        niy = (
            select public.my_niy ()
        )
        and public.santri_di_halaqah_saya (nis)
    );

-- pembelajaran
create policy pembelajaran_admin on public.pembelajaran for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

create policy pembelajaran_wali on public.pembelajaran for
select to authenticated using (
        nis = (
            select public.my_nis ()
        )
    );

create policy pembelajaran_asatidz_read on public.pembelajaran for
select to authenticated using (
        public.santri_di_halaqah_saya (nis)
    );

create policy pembelajaran_asatidz_insert on public.pembelajaran for insert to authenticated
with
    check (
        niy = (
            select public.my_niy ()
        )
        and public.santri_di_halaqah_saya (nis)
    );

create policy pembelajaran_asatidz_update on public.pembelajaran
for update
    to authenticated using (
        niy = (
            select public.my_niy ()
        )
    )
with
    check (
        niy = (
            select public.my_niy ()
        )
        and public.santri_di_halaqah_saya (nis)
    );

create policy pembelajaran_asatidz_delete on public.pembelajaran for delete to authenticated using (
    niy = (
        select public.my_niy ()
    )
);

-- pengaturan & pembayaran: admin; wali hanya tagihan anaknya
create policy pengaturan_admin on public.pengaturan for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

create policy pembayaran_admin on public.pembayaran for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

create policy pembayaran_wali on public.pembayaran for
select to authenticated using (
        nis = (
            select public.my_nis ()
        )
    );

-- pengumuman: pengguna aktif membaca yang Terbit; admin kelola semua
create policy pengumuman_read on public.pengumuman for
select to authenticated using (
        status = 'Terbit'
        and (
            public.my_nis () is not null
            or public.my_niy () is not null
        )
    );

create policy pengumuman_admin on public.pengumuman for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

-- ---------------------------------------------------------------------
-- 9. Seed: 114 surah (dari monitoring-data.js)
-- ---------------------------------------------------------------------
insert into
    public.surah (
        no,
        nama,
        jumlah_ayat,
        juz_awal
    )
values (1, 'Al-Fatihah', 7, 1),
    (2, 'Al-Baqarah', 286, 1),
    (3, 'Ali ''Imran', 200, 3),
    (4, 'An-Nisa''', 176, 4),
    (5, 'Al-Ma''idah', 120, 6),
    (6, 'Al-An''am', 165, 7),
    (7, 'Al-A''raf', 206, 8),
    (8, 'Al-Anfal', 75, 9),
    (9, 'At-Taubah', 129, 10),
    (10, 'Yunus', 109, 11),
    (11, 'Hud', 123, 11),
    (12, 'Yusuf', 111, 12),
    (13, 'Ar-Ra''d', 43, 13),
    (14, 'Ibrahim', 52, 13),
    (15, 'Al-Hijr', 99, 14),
    (16, 'An-Nahl', 128, 14),
    (17, 'Al-Isra''', 111, 15),
    (18, 'Al-Kahf', 110, 15),
    (19, 'Maryam', 98, 16),
    (20, 'Ta-Ha', 135, 16),
    (21, 'Al-Anbiya''', 112, 17),
    (22, 'Al-Hajj', 78, 17),
    (23, 'Al-Mu''minun', 118, 18),
    (24, 'An-Nur', 64, 18),
    (25, 'Al-Furqan', 77, 18),
    (26, 'Asy-Syu''ara''', 227, 19),
    (27, 'An-Naml', 93, 19),
    (28, 'Al-Qasas', 88, 20),
    (29, 'Al-''Ankabut', 69, 20),
    (30, 'Ar-Rum', 60, 21),
    (31, 'Luqman', 34, 21),
    (32, 'As-Sajdah', 30, 21),
    (33, 'Al-Ahzab', 73, 21),
    (34, 'Saba''', 54, 22),
    (35, 'Fatir', 45, 22),
    (36, 'Yasin', 83, 22),
    (37, 'As-Saffat', 182, 23),
    (38, 'Sad', 88, 23),
    (39, 'Az-Zumar', 75, 23),
    (40, 'Gafir', 85, 24),
    (41, 'Fussilat', 54, 24),
    (42, 'Asy-Syura', 53, 25),
    (43, 'Az-Zukhruf', 89, 25),
    (44, 'Ad-Dukhan', 59, 25),
    (45, 'Al-Jasiyah', 37, 25),
    (46, 'Al-Ahqaf', 35, 26),
    (47, 'Muhammad', 38, 26),
    (48, 'Al-Fath', 29, 26),
    (49, 'Al-Hujurat', 18, 26),
    (50, 'Qaf', 45, 26),
    (51, 'Az-Zariyat', 60, 26),
    (52, 'At-Tur', 49, 27),
    (53, 'An-Najm', 62, 27),
    (54, 'Al-Qamar', 55, 27),
    (55, 'Ar-Rahman', 78, 27),
    (56, 'Al-Waqi''ah', 96, 27),
    (57, 'Al-Hadid', 29, 27),
    (58, 'Al-Mujadalah', 22, 28),
    (59, 'Al-Hasyr', 24, 28),
    (60, 'Al-Mumtahanah', 13, 28),
    (61, 'As-Saff', 14, 28),
    (62, 'Al-Jumu''ah', 11, 28),
    (63, 'Al-Munafiqun', 11, 28),
    (64, 'At-Tagabun', 18, 28),
    (65, 'At-Talaq', 12, 28),
    (66, 'At-Tahrim', 12, 28),
    (67, 'Al-Mulk', 30, 29),
    (68, 'Al-Qalam', 52, 29),
    (69, 'Al-Haqqah', 52, 29),
    (70, 'Al-Ma''arij', 44, 29),
    (71, 'Nuh', 28, 29),
    (72, 'Al-Jinn', 28, 29),
    (73, 'Al-Muzzammil', 20, 29),
    (74, 'Al-Muddassir', 56, 29),
    (75, 'Al-Qiyamah', 40, 29),
    (76, 'Al-Insan', 31, 29),
    (77, 'Al-Mursalat', 50, 29),
    (78, 'An-Naba''', 40, 30),
    (79, 'An-Nazi''at', 46, 30),
    (80, '''Abasa', 42, 30),
    (81, 'At-Takwir', 29, 30),
    (82, 'Al-Infitar', 19, 30),
    (83, 'Al-Mutaffifin', 36, 30),
    (84, 'Al-Insyiqaq', 25, 30),
    (85, 'Al-Buruj', 22, 30),
    (86, 'At-Tariq', 17, 30),
    (87, 'Al-A''la', 19, 30),
    (88, 'Al-Gasyiyah', 26, 30),
    (89, 'Al-Fajr', 30, 30),
    (90, 'Al-Balad', 20, 30),
    (91, 'Asy-Syams', 15, 30),
    (92, 'Al-Lail', 21, 30),
    (93, 'Ad-Duha', 11, 30),
    (94, 'Asy-Syarh', 8, 30),
    (95, 'At-Tin', 8, 30),
    (96, 'Al-''Alaq', 19, 30),
    (97, 'Al-Qadr', 5, 30),
    (98, 'Al-Bayyinah', 8, 30),
    (99, 'Az-Zalzalah', 8, 30),
    (100, 'Al-''Adiyat', 11, 30),
    (101, 'Al-Qari''ah', 11, 30),
    (102, 'At-Takasur', 8, 30),
    (103, 'Al-''Asr', 3, 30),
    (104, 'Al-Humazah', 9, 30),
    (105, 'Al-Fil', 5, 30),
    (106, 'Quraisy', 4, 30),
    (107, 'Al-Ma''un', 7, 30),
    (108, 'Al-Kausar', 3, 30),
    (109, 'Al-Kafirun', 6, 30),
    (110, 'An-Nasr', 3, 30),
    (111, 'Al-Lahab', 5, 30),
    (112, 'Al-Ikhlas', 4, 30),
    (113, 'Al-Falaq', 5, 30),
    (114, 'An-Nas', 6, 30)
on conflict (no) do nothing;