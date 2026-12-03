/* =====================================================================
   supabase-api.js  —  pengganti auth.js (akun contoh) + pembungkus data.
   Muat SEBELUM script lain, di semua halaman yang memakai Auth:

     <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>
     <script src="supabase-api.js"></script>

   Antarmuka window.Auth SAMA dengan auth.js lama (login / loginAsatidz / loginWali /
   getUser / cekSesi / logout...), jadi halaman login tidak perlu diubah.

   PENTING: pengecekan sesi di browser hanya mengatur tampilan. Keamanan yang sebenarnya
   ada di Row Level Security (schema.sql): data tetap tertutup walau seseorang
   mengakali localStorage.
   ===================================================================== */
(function () {
    var SUPABASE_URL = 'https://jipvuiqbdxxlavmqqbbd.supabase.co';   // <- Project URL
    var SUPABASE_ANON_KEY = 'sb_publishable_nSjuygaeL1TvC2J3HfqBvg_zoI9tgyN';       // <- anon public key (BUKAN service_role!)

    var db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    window.DB = db;

    var TTL = 8 * 60 * 60 * 1000;
    var KEYS = { admin: 'adminSesi', asatidz: 'asatidzSesi', wali: 'waliSesi' };

    function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
    function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
    function drop(k) { try { localStorage.removeItem(k); } catch (e) { } }
    function cached(role) { var s = read(KEYS[role]); return s && s.exp > Date.now() && s.user && s.user.role === role ? s.user : null; }

    // Peta error Supabase -> kode yang dipakai UI (SALAH / LOCK / MENUNGGU / NONAKTIF)
    function mapErr(error) {
        if (error && (error.status === 429 || /rate limit/i.test(error.message || ''))) return { kode: 'LOCK', sisa: 60 };
        if (error && error.status && error.status >= 500) return { kode: 'ERROR' };
        return { kode: 'SALAH' };
    }

    function emailWali(nis) { return nis + '@wali.darulbarokah.id'; }   // harus sama dengan Edge Function

    // Login umum: masuk -> cek peran -> (opsional) cek status akun -> simpan cache tampilan
    async function masuk(role, email, password, ambilAkun) {
        var r = await db.auth.signInWithPassword({ email: email, password: password });
        if (r.error || !r.data.user) throw mapErr(r.error);
        var uid = r.data.user.id;

        var p = await db.from('profiles').select('role, nama').eq('id', uid).maybeSingle();
        if (!p.data || p.data.role !== role) { await db.auth.signOut(); throw { kode: 'SALAH' }; }   // jangan bocorkan peran

        var akun = null;
        if (ambilAkun) {
            akun = await ambilAkun(uid);
            if (!akun) { await db.auth.signOut(); throw { kode: 'NONAKTIF' }; }
            if (akun.status !== 'Aktif') {
                await db.auth.signOut();
                throw { kode: akun.status === 'Menunggu' ? 'MENUNGGU' : 'NONAKTIF' };
            }
        }
        var user = { nama: p.data.nama, email: email, role: role };
        if (role === 'asatidz') user.niy = akun.niy;
        if (role === 'wali') { user.nis = akun.nis; user.santri = akun.santri_nama; }
        write(KEYS[role], { user: user, exp: Date.now() + TTL });
        return user;
    }

    window.Auth = {
        getUser: function () { return cached('admin'); },
        cekSesi: function () { return !!cached('admin'); },
        login: function (email, password) {
            return masuk('admin', String(email).trim().toLowerCase(), password);
        },
        logout: function () { drop(KEYS.admin); db.auth.signOut(); },

        getAsatidz: function () { return cached('asatidz'); },
        loginAsatidz: function (email, password) {
            return masuk('asatidz', String(email).trim().toLowerCase(), password, async function (uid) {
                var a = await db.from('asatidz').select('niy, status').eq('user_id', uid).maybeSingle();
                return a.data;
            });
        },
        logoutAsatidz: function () { drop(KEYS.asatidz); db.auth.signOut(); },

        loginWali: function (nis, password) {
            var n = String(nis).replace(/\D/g, '');
            if (!n) return Promise.reject({ kode: 'SALAH' });
            return masuk('wali', emailWali(n), password, async function (uid) {
                var w = await db.from('wali').select('nis, status, santri:santri(nama)').eq('user_id', uid).maybeSingle();
                // santri hanya terbaca bila akun Aktif (RLS); selain itu cukup status-nya
                return w.data ? { nis: w.data.nis, status: w.data.status, santri_nama: w.data.santri && w.data.santri.nama } : null;
            });
        },
        logoutWali: function () { drop(KEYS.wali); db.auth.signOut(); },

        // BERUBAH: sekarang async (sebelumnya sinkron). Di portal-profil.js baris 11 gunakan:
        //   Auth.gantiPassword(cfg.role, cfg.id, lama, baru).then(function (r) { ... })
        gantiPassword: async function (role, id, lama, baru) {
            if (baru.length < 8) return { ok: false, pesan: 'Kata sandi baru minimal 8 karakter.' };
            if (!/[A-Za-z]/.test(baru) || !/\d/.test(baru)) return { ok: false, pesan: 'Kata sandi baru harus mengandung huruf dan angka.' };
            if (baru === lama) return { ok: false, pesan: 'Kata sandi baru tidak boleh sama dengan yang lama.' };
            var me = (await db.auth.getUser()).data.user;
            if (!me) return { ok: false, pesan: 'Sesi berakhir. Silakan masuk lagi.' };
            var cek = await db.auth.signInWithPassword({ email: me.email, password: lama });   // verifikasi sandi lama
            if (cek.error) return { ok: false, pesan: 'Kata sandi lama tidak sesuai.' };
            var up = await db.auth.updateUser({ password: baru });
            return up.error ? { ok: false, pesan: 'Gagal mengubah kata sandi. Coba lagi.' } : { ok: true };
        },

        // Panggil di awal halaman terproteksi: bila sesi Supabase sudah habis, buang cache tampilan.
        verifikasi: async function () {
            var s = (await db.auth.getSession()).data.session;
            if (!s) { Object.keys(KEYS).forEach(function (r) { drop(KEYS[r]); }); }
            return !!s;
        }
    };

    (async function () {
        try {
            var s = (await db.auth.getSession()).data.session;
            if (s && !cached('admin') && !cached('asatidz') && !cached('wali')) await db.auth.signOut();
        } catch (e) { }
    })();

    /* ---------------------------------------------------------------
       Pengajuan aktivasi (aktivasi.js -> ganti fungsi submitActivation):
         function submitActivation(payload) { return API.ajukanAktivasi(payload); }
       --------------------------------------------------------------- */
    window.API = {
        ajukanAktivasi: async function (payload) {
            var r = await db.functions.invoke('submit-aktivasi', { body: payload });
            // functions.invoke mengembalikan error untuk status non-2xx; ambil pesannya bila ada
            if (r.error) {
                var msg = 'Pengajuan gagal dikirim. Periksa koneksi Anda lalu coba lagi.';
                try { var b = await r.error.context.json(); if (b && b.pesan) msg = b.pesan; } catch (e) { }
                throw new Error(msg);
            }
            return r.data;                       // { ok: true, ref: 'PA-W-...' }
        },

        /* ---------------- Pengumuman ---------------- */
        pengumuman: {
            list: async function () { var r = await db.from('pengumuman').select('*').order('tgl', { ascending: false }); if (r.error) throw r.error; return r.data; },
            simpan: async function (o) { var r = await db.from('pengumuman').upsert(o).select().single(); if (r.error) throw r.error; return r.data; },
            hapus: async function (id) { var r = await db.from('pengumuman').delete().eq('id', id); if (r.error) throw r.error; }
        },

        /* ---------------- Santri ---------------- */
        santri: {
            list: async function () { var r = await db.from('santri').select('*, halaqah:halaqah(id, nama)').order('nis'); if (r.error) throw r.error; return r.data; },
            simpan: async function (o) { var r = await db.from('santri').upsert(o).select().single(); if (r.error) throw r.error; return r.data; },
            pindahHalaqah: async function (nis, halaqahId, alasan) {
                var r = await db.rpc('pindah_halaqah', { p_nis: nis, p_halaqah: halaqahId, p_alasan: alasan || null }); if (r.error) throw r.error;
            },
            riwayat: async function (nis) {
                var q = db.from('riwayat_penempatan').select('*').order('id', { ascending: false });
                if (nis) q = q.eq('nis', nis);
                var r = await q; if (r.error) throw r.error; return r.data;
            }
        },

        /* ---------------- Kehadiran ---------------- */
        kehadiran: {
            // rows: [{tgl, keg, nis, status, niy, ket}]  -> upsert berdasarkan (tgl, keg, nis)
            simpan: async function (rows) { var r = await db.from('kehadiran').upsert(rows, { onConflict: 'tgl,keg,nis' }); if (r.error) throw r.error; },
            rentang: async function (dari, sampai) {
                var r = await db.from('kehadiran').select('*').gte('tgl', dari).lte('tgl', sampai); if (r.error) throw r.error; return r.data;
            }
        },

        /* ---------------- Pembelajaran / setoran ---------------- */
        pembelajaran: {
            list: async function (nis) {
                var q = db.from('pembelajaran').select('*').order('tgl', { ascending: false }).order('id', { ascending: false });
                if (nis) q = q.eq('nis', nis);
                var r = await q; if (r.error) throw r.error; return r.data;
            },
            simpan: async function (o) { var r = await db.from('pembelajaran').upsert(o).select().single(); if (r.error) throw r.error; return r.data; },
            hapus: async function (id) { var r = await db.from('pembelajaran').delete().eq('id', id); if (r.error) throw r.error; },
            progres: async function (nis) { var r = await db.rpc('progres_hafalan', { p_nis: nis }); if (r.error) throw r.error; return r.data; }
        },

        /* ---------------- Pembayaran SPP ---------------- */
        pembayaran: {
            // status_tampil = 'Lunas' | 'Menunggak' | 'Belum Bayar'  (dihitung di database)
            list: async function (filter) {
                var q = db.from('v_pembayaran').select('*').order('bulan', { ascending: false });
                if (filter && filter.nis) q = q.eq('nis', filter.nis);
                if (filter && filter.bulan) q = q.eq('bulan', filter.bulan);
                var r = await q; if (r.error) throw r.error; return r.data;
            },
            buatTagihan: async function (bulan) { var r = await db.rpc('buat_tagihan', { p_bulan: bulan }); if (r.error) throw r.error; return r.data; },
            catatBayar: async function (id, tgl, metode, catatan) { var r = await db.rpc('catat_bayar', { p_id: id, p_tgl: tgl, p_metode: metode, p_catatan: catatan || null }); if (r.error) throw r.error; },
            batalkan: async function (id) { var r = await db.rpc('batalkan_bayar', { p_id: id }); if (r.error) throw r.error; },
            ubahNominal: async function (nominal, dariBulan) { var r = await db.rpc('ubah_nominal_spp', { p_nominal: nominal, p_dari_bulan: dariBulan }); if (r.error) throw r.error; return r.data; }
        },

        /* ---------------- Pengajuan aktivasi (admin) ---------------- */
        pengajuan: {
            list: async function () { var r = await db.from('pengajuan_aktivasi').select('*').order('waktu', { ascending: false }); if (r.error) throw r.error; return r.data; },
            putuskan: async function (ref, setuju, catatan) { var r = await db.rpc('putuskan_pengajuan', { p_ref: ref, p_setuju: setuju, p_catatan: catatan || null }); if (r.error) throw r.error; }
        }
    };
})();