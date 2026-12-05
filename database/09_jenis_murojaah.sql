-- Tambah jenis setoran "Murojaah" (mengulang hafalan lama). Tidak menambah progres hafalan.
-- Cukup dijalankan sekali di SQL Editor. Tidak menghapus data.
insert into public.ref_jenis_setoran (kode, nama, urutan) values ('murojaah', 'Murojaah', 3)
on conflict (kode) do nothing;
