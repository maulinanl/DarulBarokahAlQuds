-- 01. MASTER DATA (semua pilihan)

create table public.ref_peran (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_peran (kode, nama, urutan) values
  ('admin', 'Admin', 1),
  ('asatidz', 'Asatidz', 2),
  ('wali', 'Wali', 3);

create table public.ref_status_akun (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_status_akun (kode, nama, urutan) values
  ('aktif', 'Aktif', 1),
  ('nonaktif', 'Nonaktif', 2);

create table public.ref_jenis_kelamin (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_jenis_kelamin (kode, nama, urutan) values
  ('L', 'Laki-laki', 1),
  ('P', 'Perempuan', 2);

create table public.ref_status_santri (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_status_santri (kode, nama, urutan) values
  ('aktif', 'Aktif', 1),
  ('tidak_aktif', 'Tidak Aktif', 2),
  ('mutasi', 'Mutasi', 3);

create table public.ref_hubungan_wali (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_hubungan_wali (kode, nama, urutan) values
  ('ayah_kandung', 'Ayah Kandung', 1),
  ('ibu_kandung', 'Ibu Kandung', 2),
  ('wali_kerabat', 'Wali / Kerabat', 3);

create table public.ref_kelas (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_kelas (kode, nama, urutan) values
  ('7', '7', 1),
  ('8', '8', 2),
  ('9', '9', 3),
  ('10', '10', 4),
  ('11', '11', 5),
  ('12', '12', 6);

create table public.ref_sesi (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true,
  jam_mulai time not null
);
insert into public.ref_sesi (kode, nama, urutan, jam_mulai) values
  ('pagi', 'Pagi', 1, '05:00'),
  ('siang', 'Siang', 2, '12:00'),
  ('malam', 'Malam', 3, '18:00');

create table public.ref_status_kehadiran (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_status_kehadiran (kode, nama, urutan) values
  ('hadir', 'Hadir', 1),
  ('izin', 'Izin', 2),
  ('sakit', 'Sakit', 3),
  ('alfa', 'Alfa', 4);

create table public.ref_jenis_setoran (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_jenis_setoran (kode, nama, urutan) values
  ('membaca', 'Membaca', 1),
  ('hafalan', 'Hafalan', 2);

create table public.ref_status_setoran (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_status_setoran (kode, nama, urutan) values
  ('lancar', 'Lancar', 1),
  ('mengulang', 'Mengulang', 2);

create table public.ref_metode_bayar (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_metode_bayar (kode, nama, urutan) values
  ('tunai', 'Tunai', 1),
  ('transfer_bank', 'Transfer Bank', 2);

create table public.ref_kategori_pengumuman (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_kategori_pengumuman (kode, nama, urutan) values
  ('umum', 'Umum', 1),
  ('akademik', 'Akademik', 2),
  ('kegiatan', 'Kegiatan', 3),
  ('keuangan', 'Keuangan', 4);

create table public.ref_status_pengumuman (
  id smallint generated always as identity primary key,
  kode varchar(30) not null unique,
  nama varchar(60) not null,
  urutan smallint not null default 0,
  aktif boolean not null default true
);
insert into public.ref_status_pengumuman (kode, nama, urutan) values
  ('draft', 'Draft', 1),
  ('terbit', 'Terbit', 2);

create table public.ref_surah (
  id smallint primary key check (id between 1 and 114),
  nama varchar(40) not null unique,
  jumlah_ayat smallint not null check (jumlah_ayat > 0),
  juz_awal smallint not null check (juz_awal between 1 and 30)
);
insert into public.ref_surah (id, nama, jumlah_ayat, juz_awal) values
  (1, 'Al-Fatihah', 7, 1),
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
  (114, 'An-Nas', 6, 30);
