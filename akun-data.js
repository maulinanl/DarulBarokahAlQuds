/* Data contoh modul Pengelolaan Akun. Ganti dengan data dari backend nanti. */
(function () {
    function baca(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
    function tulis(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
    function aktor() { return (window.Auth && Auth.getUser && Auth.getUser() ? Auth.getUser().nama : 'Administrator'); }

    // Setiap asatidz mengampu halaqah di SEMUA waktu (Pagi, Siang, Malam) dengan santri yang tetap.
    window.ASATIDZ = [
        { niy: '19010014', nama: 'Ustadz Ridwan Hakim', jk: 'L', email: 'ridwan.hakim@darulbarokah.id', wa: '0812-2200-3311', jabatan: 'Pengampu Halaqah', halaqah: 'Halaqah Ustadz Ridwan', status: 'Aktif', daftar: '2023-07-10' },
        { niy: '19020021', nama: 'Ustadzah Salma Nur', jk: 'P', email: 'salma.nur@darulbarokah.id', wa: '0813-4400-5522', jabatan: 'Pengampu Halaqah', halaqah: 'Halaqah Ustadzah Salma', status: 'Aktif', daftar: '2023-07-10' },
        { niy: '19030007', nama: 'Ustadz Hasan Mahfudz', jk: 'L', email: 'hasan.mahfudz@darulbarokah.id', wa: '0857-6600-7788', jabatan: 'Pengampu Halaqah', halaqah: 'Halaqah Ustadz Hasan', status: 'Aktif', daftar: '2023-08-01' },
        { niy: '19040012', nama: 'Ustadz Maftuh Amin', jk: 'L', email: 'maftuh.amin@darulbarokah.id', wa: '0821-9900-1100', jabatan: 'Pengampu Halaqah', halaqah: 'Halaqah Ustadz Maftuh', status: 'Nonaktif', daftar: '2023-09-15' },
        { niy: '20010021', nama: 'Ustadzah Laila Rahma', jk: 'P', email: 'laila.rahma@darulbarokah.id', wa: '0813-9000-2200', jabatan: 'Pengampu Halaqah', halaqah: 'Halaqah Ustadzah Laila', status: 'Aktif', daftar: '2026-10-28' }
    ];
    baca('asatidzTambah', []).forEach(function (a) {
        if (!ASATIDZ.some(function (x) { return x.niy === a.niy; })) ASATIDZ.push(a);
    });
    var asUbahan = baca('asatidzUbahan', {});
    var kontakOv = baca('kontakOverride', {});
    ASATIDZ.forEach(function (a) {
        Object.assign(a, asUbahan[a.niy] || {});
        if (kontakOv['asatidz:' + a.niy]) a.wa = kontakOv['asatidz:' + a.niy];
    });

    window.simpanAsatidz = function (data, isNew) {
        if (isNew) {
            var rec = Object.assign({
                jabatan: 'Pengampu Halaqah',
                halaqah: '',
                daftar: new Date().toISOString().slice(0, 10),
                createdAt: new Date().toISOString(),
                createdBy: aktor()
            }, data);
            var L = baca('asatidzTambah', []); L.push(rec); tulis('asatidzTambah', L);
            ASATIDZ.push(rec);
            return rec;
        }
        var u = baca('asatidzUbahan', {});
        var patch = Object.assign({}, data, { updatedAt: new Date().toISOString(), updatedBy: aktor() });
        u[data.niy] = Object.assign({}, u[data.niy], patch);
        tulis('asatidzUbahan', u);
        var cur = ASATIDZ.filter(function (x) { return x.niy === data.niy; })[0];
        if (cur) Object.assign(cur, patch);
        return cur;
    };

    /* Master halaqah. 'alias' menyimpan nama lama agar data yang sudah ada tetap tersambung. [BACKEND] tabel halaqah */
    var hq = null; try { hq = JSON.parse(localStorage.getItem('halaqahData')); } catch (e) { }
    window.HALAQAH = hq || ASATIDZ.map(function (a, i) { return { id: i + 1, nama: a.halaqah, niy: a.niy, alias: [] }; });
    window.HALAQAH = HALAQAH.filter(function (h) { return h.nama; }); // asatidz tanpa halaqah tidak menghasilkan halaqah kosong
    window.simpanHalaqah = function () { tulis('halaqahData', HALAQAH); };
    window.namaHalaqah = function (n) { var h = HALAQAH.filter(function (x) { return x.nama === n; })[0] || HALAQAH.filter(function (x) { return x.alias.indexOf(n) > -1; })[0]; return h ? h.nama : n; };
    ASATIDZ.forEach(function (a) { var h = HALAQAH.filter(function (x) { return x.niy === a.niy; })[0]; a.halaqah = h ? h.nama : ''; });

    // Penempatan santri ke halaqah bisa berubah; hasilnya disimpan sementara di localStorage (ganti dengan backend nanti).
    function po() { return baca('penempatanHalaqah', {}); }
    (function () { var o = po(); SANTRI.forEach(function (s) { s.halaqah = namaHalaqah(o[s.nis] || s.halaqah); }); })();
    /* Riwayat penempatan halaqah: setiap perpindahan dicatat (hanya ditampilkan di sisi admin). [BACKEND] simpan di tabel riwayat_penempatan */
    function rh() { return baca('riwayatHalaqah', []); }
    window.pindahHalaqah = function (nis, halaqah, alasan, oleh) {
        var s = SANTRI.filter(function (x) { return x.nis === nis; })[0]; if (!s || s.halaqah === halaqah) return;
        var dari = s.halaqah, o = po(); o[nis] = halaqah; tulis('penempatanHalaqah', o);
        s.halaqah = halaqah;
        var L = rh(), id = L.reduce(function (m, r) { return Math.max(m, r.id); }, 0) + 1, who = oleh || aktor();
        L.push({ id: id, tgl: (window.todayIso ? todayIso() : new Date().toISOString().slice(0, 10)), nis: nis, dari: dari, ke: halaqah, alasan: (alasan || '').trim(), oleh: who, createdAt: new Date().toISOString() });
        tulis('riwayatHalaqah', L);
    };
    window.getRiwayatHalaqah = function (nis) { return rh().map(function (r) { r.dari = namaHalaqah(r.dari); r.ke = namaHalaqah(r.ke); return r; }).filter(function (r) { return !nis || r.nis === nis; }).sort(function (a, b) { return b.id - a.id; }); };
    window.WAKTU = ['Pagi', 'Siang', 'Malam'];
    window.WK_ICON = { Pagi: 'sunrise', Siang: 'sun', Malam: 'moon' };
    window.asatidzByHalaqah = function (h) { return ASATIDZ.filter(function (a) { return a.halaqah === h; })[0]; };
    window.santriHalaqah = function (h) { return SANTRI.filter(function (s) { return s.halaqah === h && s.status === 'Aktif'; }); };
    window.waktuChips = function () { return '<span class="wk-row">' + WAKTU.map(function (w) { return '<span class="chip wk ' + w.toLowerCase() + '">' + icon(WK_ICON[w]) + w + '</span>'; }).join('') + '</span>'; };

    // Akun wali aktif/nonaktif (1 santri = 1 akun wali). Data kontak tersinkron dari akun wali & kontakOverride.
    window.WALI = [2024001, 2024002, 2024003, 2024004, 2024006].map(function (n) {
        var s = SANTRI.filter(function (x) { return x.nis === String(n); })[0];
        return { nis: s.nis, nama: s.akunAwal.nama, hub: s.akunAwal.hub, wa: s.akunAwal.wa, email: '', santri: s.nama, status: s.nis === '2024006' ? 'Nonaktif' : 'Aktif', aktivasi: s.nis === '2024001' ? '2024-01-14' : s.daftar };
    });
    baca('waliTambah', []).forEach(function (w) {
        if (!WALI.some(function (x) { return x.nis === w.nis; })) WALI.push(w);
    });
    var waliUbahan = baca('waliUbahan', {});
    WALI.forEach(function (w) {
        Object.assign(w, waliUbahan[w.nis] || {});
        if (kontakOv['wali:' + w.nis]) w.wa = kontakOv['wali:' + w.nis];
        var s = SANTRI.filter(function (x) { return x.nis === w.nis; })[0];
        if (s) w.santri = s.nama; // kontak pendaftaran santri sengaja tidak ditimpa data akun
    });
    window.waliByNis = function (n) { return WALI.filter(function (w) { return w.nis === n; })[0]; };
    window.simpanWali = function (data, isNew) {
        var s = SANTRI.filter(function (x) { return x.nis === data.nis; })[0];
        if (isNew) {
            var rec = Object.assign({
                santri: s ? s.nama : '',
                email: '',
                aktivasi: new Date().toISOString().slice(0, 10),
                createdAt: new Date().toISOString(),
                createdBy: aktor()
            }, data);
            var L = baca('waliTambah', []); L.push(rec); tulis('waliTambah', L);
            WALI.push(rec);
            return rec;
        }
        var u = baca('waliUbahan', {});
        var patch = Object.assign({}, data, { updatedAt: new Date().toISOString(), updatedBy: aktor() });
        u[data.nis] = Object.assign({}, u[data.nis], patch);
        tulis('waliUbahan', u);
        var cur = waliByNis(data.nis);
        if (cur) Object.assign(cur, patch);
        return cur;
    };

    window.akunChip = function (st) { var c = st === 'Nonaktif' ? ' off' : ''; return '<span class="chip st' + c + '">' + st + '</span>'; };
    window.jam = function (iso) { return iso.slice(11) + ' WIB'; };
    window.santriByNis = function (n) { return SANTRI.filter(function (s) { return s.nis === n; })[0]; };
    window.asatidzByNiy = function (n) { return ASATIDZ.filter(function (a) { return a.niy === n; })[0]; };
    /* ===== Akun dibuatkan admin: kata sandi acak, wajib diganti saat login pertama, dikirim lewat WhatsApp =====
       [BACKEND] sandi dibuat & di-hash di server (Supabase Auth lewat Edge Function), JANGAN disimpan di browser. */
    function acak(n) { var a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a); return a[0] % n; }
    window.buatSandi = function (role, id) {
        var huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz', angka = '23456789', p = [];
        for (var i = 0; i < 6; i++) p.push(huruf[acak(huruf.length)]);
        for (var j = 0; j < 2; j++) p.push(angka[acak(angka.length)]);
        p = p.join('');
        var o = baca('passOverride', {}); o[role + ':' + id] = p; tulis('passOverride', o);
        var w = baca('sandiSementara', {}); w[role + ':' + id] = true; tulis('sandiSementara', w);
        return p;
    };
    window.nomorWa = function (n) { return String(n || '').replace(/\D/g, '').replace(/^0/, '62'); };
    /* Kotak informasi akun + tombol kirim WhatsApp. cfg: {role:'wali'|'asatidz', nama, id (NIS / email), sandi, wa, santri, selesai} */
    window.tampilAkun = function (cfg) {
        var wali = cfg.role === 'wali', label = wali ? 'NIS' : 'Email';
        var url = new URL('index.html?login=' + (wali ? 'wali' : 'ustadz'), location.href).href;
        var pesan = "Assalamu'alaikum " + cfg.nama + ",\n\nAkun " + (wali ? 'Wali Santri' + (cfg.santri ? ' untuk ananda ' + cfg.santri : '') : 'Asatidz') +
            " di Web Monitoring Pondok Pesantren Darul Barokah Al-Quds sudah dibuat.\n\n" + label + ": " + cfg.id + "\nKata sandi sementara: " + cfg.sandi +
            "\nMasuk di: " + url + "\n\nSetelah masuk, Anda wajib mengganti kata sandi. Mohon jangan teruskan pesan ini kepada orang lain.";
        var d = document.createElement('div');
        d.id = 'akunModal'; d.className = 'akm'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'akmJudul');
        d.innerHTML = '<div class="akm-box"><div class="akm-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></div>' +
            '<h3 id="akmJudul">Akun siap dikirim</h3><p class="akm-sub" data-k="nama"></p>' +
            '<dl><div><dt>' + label + '</dt><dd data-k="id"></dd></div><div><dt>Kata sandi sementara</dt><dd class="sandi" data-k="sandi"></dd></div><div><dt>Nomor WhatsApp tujuan</dt><dd data-k="wa"></dd></div></dl>' +
            '<p class="akm-note">Kata sandi hanya ditampilkan sekali. Kirim atau salin sebelum menutup.</p>' +
            '<a class="btn akm-wa" data-k="kirim" target="_blank" rel="noopener">Kirim ke WhatsApp</a>' +
            '<div class="akm-row"><button type="button" class="btn outline" data-k="salin">Salin Pesan</button><button type="button" class="akm-link" data-k="tutup">Selesai</button></div></div>';
        var q = function (k) { return d.querySelector('[data-k="' + k + '"]'); };
        q('nama').textContent = cfg.nama + (wali ? (cfg.santri ? ' \u2022 wali dari ' + cfg.santri : '') : ' \u2022 Asatidz'); q('id').textContent = cfg.id; q('sandi').textContent = cfg.sandi; q('wa').textContent = cfg.wa || '-';
        q('kirim').href = 'https://wa.me/' + nomorWa(cfg.wa) + '?text=' + encodeURIComponent(pesan);
        q('salin').onclick = function () { if (navigator.clipboard) navigator.clipboard.writeText(pesan).then(function () { q('salin').textContent = 'Tersalin'; }); };
        q('tutup').onclick = function () { d.remove(); if (cfg.selesai) cfg.selesai(); };
        document.body.appendChild(d);
    };
})();
