/* Autentikasi. Admin, asatidz, dan wali memakai Supabase (butuh supabase-config.js).
   Kunci sesi 'adminSesi' juga dibaca oleh pengecekan di dashboard.js. */
(function () {
    var KEY = 'adminSesi', FAIL = 'loginGagal', TTL = 8 * 60 * 60 * 1000, MAX = 5, LOCK = 60 * 1000;
    function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
    function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

    /* Akun asatidz CONTOH: dibuat dari data ASATIDZ (akun-data.js) dengan kata sandi demo yang sama.
       [BACKEND] HAPUS; kata sandi tidak boleh ada di kode. */
    var KEYA = 'asatidzSesi', FAILA = 'loginGagalAsatidz', PASS_DEMO = 'Asatidz12345';
    var KEYW = 'waliSesi', FAILW = 'loginGagalWali', PASS_WALI = 'Wali12345', PASS_OV = 'passOverride';
    /* Kata sandi yang diganti pengguna disimpan sementara di sini. [BACKEND] HAPUS; ganti dengan POST /auth/password */
    function passNow(role, id, demo) { var o = read(PASS_OV) || {}; return o[role + ':' + id] || demo; }

    window.Auth = {
        /* [BACKEND] ganti dengan GET /auth/me (cookie sesi HttpOnly); kembalikan user atau null */
        getUser: function () { var s = read(KEY); return s && s.exp > Date.now() && s.user && s.user.role === 'admin' ? s.user : null; },
        cekSesi: function () { return !!this.getUser(); },
        /* Login admin lewat Supabase. Peran dan status akun dibaca dari tabel akun (dijaga RLS).
           Batas percobaan login ditangani server Supabase. */
        login: async function (email, password) {
            var sb = window.sb;
            if (!sb) throw { kode: 'JARINGAN' };
            var r = await sb.auth.signInWithPassword({ email: String(email).trim().toLowerCase(), password: password });
            if (r.error) {
                var s = r.error.status;
                throw { kode: s === 429 ? 'BATAS' : s === 400 ? 'SALAH' : 'JARINGAN' };
            }
            var uid = r.data.user.id;
            var akun = await sb.from('akun').select('ref_peran(kode), ref_status_akun(kode)').eq('id', uid).maybeSingle();
            var adm = akun.error ? akun : await sb.from('admin').select('nama, email, jabatan, no_wa').eq('akun_id', uid).maybeSingle();
            var d = akun.data;
            if (akun.error || adm.error || !d || d.ref_peran.kode !== 'admin' || d.ref_status_akun.kode !== 'aktif' || !adm.data) {
                await sb.auth.signOut();
                throw { kode: akun.error || adm.error ? 'DATABASE' : 'BUKAN_ADMIN', pesan: ((akun.error || adm.error) || {}).message };
            }
            var user = { nama: adm.data.nama, email: adm.data.email, jabatan: adm.data.jabatan, hp: adm.data.no_wa, role: 'admin' };
            write(KEY, { user: user, exp: Date.now() + TTL });
            return user;
        },
        logout: function () { try { localStorage.removeItem(KEY); } catch (e) { } if (window.sb) window.sb.auth.signOut(); }
    };

    /* ---- Asatidz & wali (Supabase). Wali masuk dengan NIS (email internal NIS@wali...). ---- */
    var KUNCI = { asatidz: 'asatidzSesi', wali: 'waliSesi' };
    async function masuk(peran, email, password) {
        var sb = window.sb;
        if (!sb) throw { kode: 'JARINGAN' };
        var r = await sb.auth.signInWithPassword({ email: email, password: password });
        if (r.error) throw r.error.status === 429 ? { kode: 'LOCK', sisa: 60 } : { kode: r.error.status === 400 ? 'SALAH' : 'JARINGAN' };
        var uid = r.data.user.id;
        var a = await sb.from('akun').select('wajib_ganti_sandi, ref_peran(kode), ref_status_akun(kode)').eq('id', uid).maybeSingle();
        var p = a.error ? a : await sb.from(peran).select(peran === 'wali' ? 'nama' : 'nama, niy, email').eq('akun_id', uid).maybeSingle();
        var d = a.data, tolak = null;
        if (a.error || p.error) tolak = 'DATABASE';
        else if (!d || d.ref_peran.kode !== peran || !p.data) tolak = 'SALAH';
        else if (d.ref_status_akun.kode !== 'aktif') tolak = 'NONAKTIF';
        if (tolak) { await sb.auth.signOut(); throw { kode: tolak }; }
        var user = Object.assign({ role: peran, loginEmail: email }, p.data);
        if (peran === 'wali') user.nis = email.split('@')[0];
        write(KUNCI[peran], { user: user, wajib: d.wajib_ganti_sandi, exp: Date.now() + TTL });
        return { wajib: d.wajib_ganti_sandi };
    }
    window.Auth.loginAsatidz = function (email, password) { return masuk('asatidz', String(email).trim().toLowerCase(), password); };
    window.Auth.loginWali = function (nis, password) { return masuk('wali', String(nis).replace(/\D/g, '') + '@wali.darulbarokah.id', password); };

    /* Ganti kata sandi sendiri. Kata sandi lama diperiksa dengan login ulang. */
    window.Auth.gantiPassword = async function (email, lama, baru) {
        function gagal(p) { return { ok: false, pesan: p }; }
        if (baru.length < 8) return gagal('Kata sandi baru minimal 8 karakter.');
        if (!/[A-Za-z]/.test(baru) || !/\d/.test(baru)) return gagal('Kata sandi baru harus mengandung huruf dan angka.');
        if (baru === lama) return gagal('Kata sandi baru tidak boleh sama dengan yang lama.');
        var c = await sb.auth.signInWithPassword({ email: email, password: lama });
        if (c.error) return gagal(c.error.status === 400 ? 'Kata sandi lama tidak sesuai.' : 'Tidak bisa menghubungi server. Coba lagi.');
        var u = await sb.auth.updateUser({ password: baru });
        if (u.error) return gagal('Gagal mengganti kata sandi: ' + u.error.message);
        return { ok: true };
    };
})();
