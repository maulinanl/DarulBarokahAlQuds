/* Autentikasi admin (CONTOH tanpa backend).
   Saat backend siap, ganti isi tiga fungsi bertanda [BACKEND] saja; halaman lain tidak perlu diubah.
   Kunci sesi 'adminSesi' juga dibaca oleh pengecekan di dashboard.js. */
(function () {
    var KEY = 'adminSesi', FAIL = 'loginGagal', TTL = 8 * 60 * 60 * 1000, MAX = 5, LOCK = 60 * 1000;
    /* [BACKEND] akun contoh, HAPUS saat memakai API sungguhan (kata sandi tidak boleh ada di kode) */
    var AKUN = [{ email: 'admin@darulbarokah.id', password: 'Admin12345', nama: 'Administrator', role: 'admin' }];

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
        /* [BACKEND] ganti dengan POST /auth/admin/login {email, password}; batas percobaan WAJIB juga di server */
        login: function (email, password) {
            return new Promise(function (ok, no) {
                var f = read(FAIL) || { n: 0, until: 0 };
                if (f.until > Date.now()) return no({ kode: 'LOCK', sisa: Math.ceil((f.until - Date.now()) / 1000) });
                setTimeout(function () {
                    var a = AKUN.filter(function (x) { return x.email === String(email).trim().toLowerCase() && x.password === password; })[0];
                    if (!a) { f.n++; if (f.n >= MAX) { f = { n: 0, until: Date.now() + LOCK }; } write(FAIL, f); return no({ kode: f.until ? 'LOCK' : 'SALAH', sisa: f.until ? Math.ceil(LOCK / 1000) : 0, sisaCoba: MAX - f.n }); }
                    try { localStorage.removeItem(FAIL); } catch (e) { }
                    write(KEY, { user: { nama: a.nama, email: a.email, role: a.role }, exp: Date.now() + TTL });
                    ok(a);
                }, 400);
            });
        },
        /* [BACKEND] ganti dengan POST /auth/logout */
        logout: function () { try { localStorage.removeItem(KEY); } catch (e) { } }
    };

    /* [BACKEND] ganti dengan POST /auth/asatidz/login {email, password}; batas percobaan WAJIB juga di server */
    window.Auth.loginAsatidz = function (identifier, password) {
        return new Promise(function (ok, no) {
            var f = read(FAILA) || { n: 0, until: 0 };
            if (f.until > Date.now()) return no({ kode: 'LOCK', sisa: Math.ceil((f.until - Date.now()) / 1000) });
            setTimeout(function () {
                var id = String(identifier).trim().toLowerCase(), a = (window.ASATIDZ || []).filter(function (x) { return x.email.toLowerCase() === id; })[0];
                if (!a || password !== (a ? passNow('asatidz', a.niy, PASS_DEMO) : PASS_DEMO)) { f.n++; if (f.n >= MAX) { f = { n: 0, until: Date.now() + LOCK }; } write(FAILA, f); return no({ kode: f.until ? 'LOCK' : 'SALAH', sisa: f.until ? Math.ceil(LOCK / 1000) : 0, sisaCoba: MAX - f.n }); }
                if (a.status !== 'Aktif') return no({ kode: a.status === 'Menunggu' ? 'MENUNGGU' : 'NONAKTIF' });
                try { localStorage.removeItem(FAILA); } catch (e) { }
                write(KEYA, { user: { niy: a.niy, nama: a.nama, email: a.email, role: 'asatidz' }, exp: Date.now() + TTL });
                ok(a);
            }, 400);
        });
    };
    window.Auth.getAsatidz = function () { var s = read(KEYA); return s && s.exp > Date.now() && s.user && s.user.role === 'asatidz' ? s.user : null; };
    window.Auth.logoutAsatidz = function () { try { localStorage.removeItem(KEYA); } catch (e) { } };

    /* Wali santri: SATU AKUN = SATU ANAK. Identitas login = NIS santri (sama dengan NIS yang tampil di portal asatidz dan admin).
       Wali dengan dua anak mengajukan dua akun, masing-masing dengan NIS anaknya.
       (Nomor WhatsApp sengaja TIDAK dipakai untuk login karena bisa sama untuk kakak-adik.) [BACKEND] ganti dengan POST /auth/wali/login */
    window.Auth.loginWali = function (identifier, password) {
        return new Promise(function (ok, no) {
            var f = read(FAILW) || { n: 0, until: 0 };
            if (f.until > Date.now()) return no({ kode: 'LOCK', sisa: Math.ceil((f.until - Date.now()) / 1000) });
            setTimeout(function () {
                var id = String(identifier).replace(/\D/g, ''), w = (window.WALI || []).filter(function (x) { return id && x.nis === id; })[0];
                if (!w || password !== passNow('wali', w.nis, PASS_WALI)) { f.n++; if (f.n >= MAX) { f = { n: 0, until: Date.now() + LOCK }; } write(FAILW, f); return no({ kode: f.until ? 'LOCK' : 'SALAH', sisa: f.until ? Math.ceil(LOCK / 1000) : 0, sisaCoba: MAX - f.n }); }
                if (w.status !== 'Aktif') return no({ kode: 'NONAKTIF' });
                try { localStorage.removeItem(FAILW); } catch (e) { }
                write(KEYW, { user: { nis: w.nis, nama: w.nama, santri: w.santri, role: 'wali' }, exp: Date.now() + TTL });
                ok(w);
            }, 400);
        });
    };
    window.Auth.logoutWali = function () { try { localStorage.removeItem(KEYW); } catch (e) { } };
    /* Ganti kata sandi (asatidz / wali). Kata sandi lama wajib benar. [BACKEND] POST /auth/password */
    window.Auth.gantiPassword = function (role, id, lama, baru) {
        var demo = role === 'wali' ? PASS_WALI : PASS_DEMO;
        if (lama !== passNow(role, id, demo)) return { ok: false, pesan: 'Kata sandi lama tidak sesuai.' };
        if (baru.length < 8) return { ok: false, pesan: 'Kata sandi baru minimal 8 karakter.' };
        if (!/[A-Za-z]/.test(baru) || !/\d/.test(baru)) return { ok: false, pesan: 'Kata sandi baru harus mengandung huruf dan angka.' };
        if (baru === lama) return { ok: false, pesan: 'Kata sandi baru tidak boleh sama dengan yang lama.' };
        var o = read(PASS_OV) || {}; o[role + ':' + id] = baru; write(PASS_OV, o);
        var s = read('sandiSementara') || {}; delete s[role + ':' + id]; write('sandiSementara', s); return { ok: true };
    };
})();