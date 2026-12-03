/* Data Pengumuman, terhubung ke Supabase (tabel public.pengumuman).
   - getPengumuman() tetap SINKRON: membaca salinan di memori yang diisi dari server.
   - Halaman harus menunggu window.pgmSiap (Promise) sebelum menggambar daftar.
     Event 'pgm:siap' juga dikirim ke document saat data pertama selesai dimuat.
   - savePengumuman(o) dan deletePengumuman(id) mengembalikan Promise.
   - Berkas ini memuat sendiri library Supabase dan supabase-api.js bila belum ada,
     jadi halaman tidak perlu menambah tag <script> apa pun.
   Hak akses (RLS): admin kelola semua; asatidz dan wali hanya membaca yang berstatus Terbit. */
(function () {
    window.KATEGORI_PGM = ['Umum', 'Akademik', 'Kegiatan', 'Keuangan'];
    window.pgmGalat = null;
    var LIST = [];

    var cs = document.currentScript;
    var BASE = cs && cs.src ? cs.src.replace(/[^\/]*$/, '') : '';

    function muatSkrip(src) {
        return new Promise(function (res, rej) {
            var s = document.createElement('script');
            s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Gagal memuat ' + src.split('/').pop() + ' (pastikan berkas ada di folder yang sama)')); };
            document.head.appendChild(s);
        });
    }
    function siapkanDB() {
        if (window.DB) return Promise.resolve();
        var p = window.supabase ? Promise.resolve()
            : muatSkrip('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js');
        return p.then(function () { return muatSkrip(BASE + 'supabase-api.js'); })
            .then(function () { if (!window.DB) throw new Error('Koneksi ke server belum siap'); });
    }

    async function muat() {
        var r = await window.DB.from('pengumuman').select('*')
            .order('tgl', { ascending: false }).order('id', { ascending: false });
        if (r.error) throw r.error;
        LIST = r.data || [];
    }

    window.pgmPesan = function (e) {
        var m = (e && e.message) || '';
        if (e && (e.code === '42501' || /row-level security|permission denied/i.test(m))) return 'Anda tidak punya izin untuk tindakan ini.';
        if (e && (e.code === 'PGRST116')) return 'Pengumuman tidak ditemukan atau Anda tidak punya izin.';
        if (/^Gagal/.test(m)) return m;
        return 'Gagal: ' + (m || 'periksa koneksi internet Anda lalu coba lagi.');
    };

    window.pgmSiap = siapkanDB().then(muat).catch(function (e) {
        window.pgmGalat = window.pgmPesan(e); console.warn('pengumuman-data:', e);
    }).then(function () { document.dispatchEvent(new Event('pgm:siap')); });

    window.getPengumuman = function () { return LIST; };

    async function butuhDB() {
        await window.pgmSiap;
        if (!window.DB) throw new Error(window.pgmGalat || 'Tidak terhubung ke server');
    }

    /* Data baru: tanpa id (dibuat server). Data lama: update. Kolom id bersifat GENERATED ALWAYS,
       jadi upsert dengan id eksplisit akan ditolak database. */
    window.savePengumuman = async function (o) {
        await butuhDB();
        var row = { judul: o.judul, isi: o.isi, kategori: o.kategori, tgl: o.tgl, status: o.status, penting: !!o.penting };
        var q = o.id ? window.DB.from('pengumuman').update(row).eq('id', o.id)
            : window.DB.from('pengumuman').insert(row);
        var r = await q.select().single();
        if (r.error) throw r.error;
        await muat();
        return r.data;
    };

    window.deletePengumuman = async function (id) {
        await butuhDB();
        var r = await window.DB.from('pengumuman').delete().eq('id', id).select();
        if (r.error) throw r.error;
        if (!r.data || !r.data.length) throw new Error('Tidak terhapus (tidak ada izin atau sudah dihapus).');
        await muat();
    };

    window.pgmChip = function (st) { return '<span class="chip st' + (st === 'Draft' ? ' wait' : '') + '">' + st + '</span>'; };
})();