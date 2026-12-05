-- 02. TABEL UTAMA. Kata sandi disimpan Supabase di auth.users.

create table public.akun (
  id uuid primary key references auth.users (id) on delete cascade,
  peran_id smallint not null references public.ref_peran,
  status_akun_id smallint not null references public.ref_status_akun,
  wajib_ganti_sandi boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);

create table public.admin (
  id uuid primary key default gen_random_uuid(),
  akun_id uuid not null unique references public.akun on delete cascade,
  nama varchar(100) not null,
  jabatan varchar(60) not null,
  email varchar(150) not null,
  no_wa varchar(20) not null
);
create unique index admin_hanya_satu on public.admin ((true));

create table public.asatidz (
  id uuid primary key default gen_random_uuid(),
  akun_id uuid not null unique references public.akun on delete cascade,
  niy varchar(25) not null unique,
  nama varchar(100) not null,
  jenis_kelamin_id smallint not null references public.ref_jenis_kelamin,
  email varchar(150) not null unique,
  no_wa varchar(20) not null,
  jabatan varchar(60) not null default 'Pengampu Halaqah',
  tanggal_daftar date not null default ((now() at time zone 'Asia/Jakarta')::date)
);

create table public.kamar (
  id integer generated always as identity primary key,
  nama varchar(60) not null unique,
  jenis_kelamin_id smallint not null references public.ref_jenis_kelamin,
  kapasitas smallint not null default 12 check (kapasitas between 1 and 12),
  aktif boolean not null default true
);

create table public.halaqah (
  id integer generated always as identity primary key,
  nama varchar(80) not null unique,
  asatidz_id uuid unique references public.asatidz on delete set null,
  aktif boolean not null default true
);

create table public.santri (
  id uuid primary key default gen_random_uuid(),
  nis char(7) not null unique check (nis ~ '^[0-9]{7}$'),
  nama varchar(100) not null,
  jenis_kelamin_id smallint not null references public.ref_jenis_kelamin,
  tempat_lahir varchar(60) not null,
  tanggal_lahir date not null,
  wali_nama varchar(100) not null,
  wali_hubungan_id smallint not null references public.ref_hubungan_wali,
  wali_no_wa varchar(20) not null,
  kelas_id smallint not null references public.ref_kelas,
  alamat text not null,
  kamar_id integer references public.kamar,
  halaqah_id integer not null references public.halaqah,
  status_santri_id smallint not null references public.ref_status_santri,
  tanggal_daftar date not null default ((now() at time zone 'Asia/Jakarta')::date),
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);

create table public.wali (
  id uuid primary key default gen_random_uuid(),
  akun_id uuid not null unique references public.akun on delete cascade,
  santri_id uuid not null unique references public.santri on delete cascade,
  nama varchar(100) not null,
  hubungan_id smallint not null references public.ref_hubungan_wali,
  no_wa varchar(20) not null,
  email varchar(150),
  tanggal_dibuat date not null default ((now() at time zone 'Asia/Jakarta')::date)
);

create table public.riwayat_halaqah (
  id bigint generated always as identity primary key,
  santri_id uuid not null references public.santri on delete cascade,
  dari_halaqah_id integer references public.halaqah,
  ke_halaqah_id integer not null references public.halaqah,
  alasan varchar(120),
  dipindah_oleh uuid references public.admin,  -- kosong hanya bila diubah langsung dari SQL Editor
  dipindah_pada timestamptz not null default now()
);

create table public.kehadiran (
  id bigint generated always as identity primary key,
  santri_id uuid not null references public.santri,
  tanggal date not null,
  sesi_id smallint not null references public.ref_sesi,
  status_kehadiran_id smallint not null references public.ref_status_kehadiran,
  keterangan text,
  asatidz_id uuid references public.asatidz,
  diinput_oleh uuid references public.akun,
  diubah_pada timestamptz not null default now(),
  unique (santri_id, tanggal, sesi_id)
);

create table public.setoran (
  id bigint generated always as identity primary key,
  santri_id uuid not null references public.santri,
  asatidz_id uuid not null references public.asatidz,
  tanggal date not null,
  jenis_setoran_id smallint not null references public.ref_jenis_setoran,
  surah_id smallint not null references public.ref_surah,
  ayat_awal smallint not null check (ayat_awal >= 1),
  ayat_akhir smallint not null,
  juz smallint not null check (juz between 1 and 30),
  status_setoran_id smallint not null references public.ref_status_setoran,
  catatan text,
  dibuat_pada timestamptz not null default now(),
  check (ayat_akhir >= ayat_awal)
);
create index on public.setoran (santri_id, tanggal);

create table public.tagihan (
  id bigint generated always as identity primary key,
  santri_id uuid not null references public.santri,
  periode date not null check (extract(day from periode) = 1),
  nominal integer not null check (nominal > 0),
  tanggal_bayar date,
  metode_bayar_id smallint references public.ref_metode_bayar,
  catatan text,
  dicatat_oleh uuid references public.admin,
  unique (santri_id, periode),
  check ((tanggal_bayar is null) = (metode_bayar_id is null))
);

create table public.riwayat_pembatalan (
  id bigint generated always as identity primary key,
  tagihan_id bigint not null references public.tagihan,
  tanggal_bayar_lama date not null,
  metode_bayar_lama_id smallint not null references public.ref_metode_bayar,
  alasan varchar(150) not null check (btrim(alasan) <> ''),
  dibatalkan_oleh uuid references public.admin,
  dibatalkan_pada timestamptz not null default now()
);

create table public.pengumuman (
  id bigint generated always as identity primary key,
  judul varchar(150) not null,
  isi text not null,
  kategori_id smallint not null references public.ref_kategori_pengumuman,
  status_pengumuman_id smallint not null references public.ref_status_pengumuman,
  tanggal date not null,
  penting boolean not null default false,
  dibuat_oleh uuid references public.admin,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);

create table public.pengaturan (
  id smallint primary key default 1 check (id = 1),
  nominal_spp integer not null default 350000 check (nominal_spp > 0),
  nama_bank varchar(60),
  no_rekening varchar(40),
  atas_nama varchar(100)
);
insert into public.pengaturan (id, atas_nama) values (1, 'Pondok Pesantren Darul Barokah Al-Quds');
