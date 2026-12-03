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
        { niy: '20010021', nama: 'Ustadzah Laila Rahma', jk: 'P', email: 'laila.rahma@darulbarokah.id', wa: '0813-9000-2200', jabatan: 'Pengampu Halaqah', halaqah: 'Halaqah Ustadzah Laila', status: 'Menunggu', daftar: '2026-10-28' }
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
        return { nis: s.nis, nama: s.wali, hub: s.hub, wa: s.wa, email: '', santri: s.nama, status: s.nis === '2024006' ? 'Nonaktif' : 'Aktif', aktivasi: s.nis === '2024001' ? '2024-01-14' : s.daftar };
    });
    baca('waliTambah', []).forEach(function (w) {
        if (!WALI.some(function (x) { return x.nis === w.nis; })) WALI.push(w);
    });
    var waliUbahan = baca('waliUbahan', {});
    WALI.forEach(function (w) {
        Object.assign(w, waliUbahan[w.nis] || {});
        if (kontakOv['wali:' + w.nis]) w.wa = kontakOv['wali:' + w.nis];
        var s = SANTRI.filter(function (x) { return x.nis === w.nis; })[0];
        if (s) { w.santri = s.nama; s.wali = w.nama; s.hub = w.hub; s.wa = w.wa; }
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
            if (s) { s.wali = rec.nama; s.hub = rec.hubungan || rec.hub; s.wa = rec.wa; }
            return rec;
        }
        var u = baca('waliUbahan', {});
        var patch = Object.assign({}, data, { updatedAt: new Date().toISOString(), updatedBy: aktor() });
        u[data.nis] = Object.assign({}, u[data.nis], patch);
        tulis('waliUbahan', u);
        var cur = waliByNis(data.nis);
        if (cur) Object.assign(cur, patch);
        if (s && cur) { s.wali = cur.nama; s.hub = cur.hub; s.wa = cur.wa; }
        return cur;
    };

    window.PENGAJUAN = [
        { ref: 'PA-W-20261102-4821', tipe: 'wali', nama: 'Ahmad Fauzi', hub: 'Ayah Kandung', wa: '0812-3456-7891', email: '', nis: '2024005', waktu: '2026-11-02T10:15', status: 'Menunggu Verifikasi' },
        { ref: 'PA-W-20261102-3307', tipe: 'wali', nama: 'Nur Hidayah', hub: 'Ibu Kandung', wa: '0821-4455-6677', email: '', nis: '2024005', waktu: '2026-11-02T09:40', status: 'Menunggu Verifikasi' },
        { ref: 'PA-W-20261101-1180', tipe: 'wali', nama: 'Siti Aminah', hub: 'Ibu Kandung', wa: '0813-2200-1144', email: '', nis: '2024002', waktu: '2026-11-01T14:05', status: 'Disetujui', putus: { waktu: '2026-11-01T16:20', catatan: 'Data sesuai dengan dokumen pendaftaran.' } },
        { ref: 'PA-W-20261031-5542', tipe: 'wali', nama: 'Rizal Hidayat', hub: 'Ayah Kandung', wa: '0812-7788-9012', email: '', nis: '2024003', waktu: '2026-10-31T08:30', status: 'Disetujui', putus: { waktu: '2026-10-31T10:00', catatan: '' } },
        { ref: 'PA-W-20261030-7719', tipe: 'wali', nama: 'Ali Mustofa', hub: 'Ayah Kandung', wa: '0857-1100-2233', email: '', nis: '2024004', waktu: '2026-10-30T19:12', status: 'Disetujui', putus: { waktu: '2026-10-31T07:45', catatan: '' } },
        { ref: 'PA-W-20261029-2064', tipe: 'wali', nama: 'Budi Santoso', hub: 'Wali / Kerabat', wa: '0838-1234-5566', email: '', nis: '2099999', waktu: '2026-10-29T11:48', status: 'Ditolak', putus: { waktu: '2026-10-29T13:10', catatan: 'NIS tidak ditemukan di database santri. Wali diminta menghubungi admin pondok.' } },
        { ref: 'PA-W-20261027-6650', tipe: 'wali', nama: 'Abdillah', hub: 'Ayah Kandung', wa: '0852-3300-1122', email: '', nis: '2024006', waktu: '2026-10-27T15:22', status: 'Disetujui', putus: { waktu: '2026-10-27T17:00', catatan: '' } }
    ];
    function ov() { return baca('pengajuanKeputusan', {}); }
    window.getPengajuan = function () { var o = ov(); return PENGAJUAN.map(function (p) { return o[p.ref] ? Object.assign({}, p, o[p.ref]) : p; }); };
    window.savePutusan = function (ref, data) { var o = ov(); o[ref] = data; tulis('pengajuanKeputusan', o); };
    window.findPengajuan = function (ref) { var l = getPengajuan(); return l.filter(function (p) { return p.ref === ref; })[0] || l[0]; };
    window.akunChip = function (st) { var c = st === 'Nonaktif' || st === 'Ditolak' ? ' off' : st === 'Menunggu' || st === 'Menunggu Verifikasi' ? ' wait' : ''; return '<span class="chip st' + c + '">' + st + '</span>'; };
    window.jam = function (iso) { return iso.slice(11) + ' WIB'; };
    window.santriByNis = function (n) { return SANTRI.filter(function (s) { return s.nis === n; })[0]; };
    window.asatidzByNiy = function (n) { return ASATIDZ.filter(function (a) { return a.niy === n; })[0]; };
    // Pemeriksaan otomatis untuk pengajuan -> [{s:'ok|warn|fail', t, d}]
    window.periksa = function (p) {
        var r = [];
        if (p.tipe === 'wali') {
            var s = santriByNis(p.nis);
            r.push(s ? { s: 'ok', t: 'NIS ditemukan di database santri', d: s.nama + ' \u2022 NIS ' + s.nis } : { s: 'fail', t: 'NIS tidak ditemukan di database santri', d: 'Periksa kembali NIS yang diajukan atau hubungi wali.' });
            if (s) {
                r.push(s.status === 'Aktif' ? { s: 'ok', t: 'Santri berstatus aktif', d: 'Terdaftar dan mengikuti kegiatan pondok.' } : { s: 'fail', t: 'Santri tidak berstatus aktif', d: 'Status santri saat ini: ' + s.status + '.' });
                var dup = WALI.filter(function (w) { return w.nis === s.nis; })[0];
                r.push(dup ? { s: 'fail', t: 'Santri ini sudah punya akun wali', d: 'Atas nama ' + dup.nama + ' (' + dup.hub + '). Satu santri hanya boleh satu akun.' } : { s: 'ok', t: 'Santri belum punya akun wali', d: 'Hubungan pemohon: ' + p.hub + '.' });
                if (s.wali) {
                    var cocok = s.wali.trim().toLowerCase() === (p.nama || '').trim().toLowerCase();
                    r.push(cocok
                        ? { s: 'ok', t: 'Nama pemohon cocok dengan kontak pendaftaran', d: 'Tercatat saat pendaftaran: ' + s.wali + ' (' + (s.hub || '-') + ').' }
                        : { s: 'warn', t: 'Nama pemohon berbeda dari kontak pendaftaran', d: 'Kontak pendaftaran: ' + s.wali + ' (' + (s.hub || '-') + '). Pastikan pemohon memang wali sah santri.' });
                }
            }
            var wa = WALI.filter(function (w) { return w.wa === p.wa; })[0];
            r.push(wa ? { s: 'warn', t: 'Nomor WhatsApp sudah dipakai akun wali lain', d: 'Dipakai oleh ' + wa.nama + ' (boleh untuk kakak-adik).' } : { s: 'ok', t: 'Nomor WhatsApp belum dipakai akun lain', d: p.wa });
        } else {
            var a = asatidzByNiy(p.niy);
            r.push(a ? { s: 'ok', t: 'NIY ditemukan di data asatidz', d: a.nama + ' \u2022 ' + a.jabatan } : { s: 'fail', t: 'NIY tidak ditemukan di data asatidz', d: 'Pastikan NIY sudah didaftarkan oleh admin.' });
            if (a) r.push(a.status !== 'Nonaktif' ? { s: 'ok', t: 'Asatidz berstatus aktif mengajar', d: a.halaqah || 'Belum ditempatkan halaqah' } : { s: 'fail', t: 'Asatidz berstatus nonaktif', d: 'Aktifkan data asatidz terlebih dahulu.' });
            var em = ASATIDZ.filter(function (x) { return x.email === p.email && x.niy !== p.niy; })[0];
            r.push(em ? { s: 'warn', t: 'Email sudah dipakai akun lain', d: em.nama } : { s: 'ok', t: 'Email belum dipakai akun lain', d: p.email });
            var w2 = ASATIDZ.filter(function (x) { return x.wa === p.wa && x.niy !== p.niy; })[0];
            r.push(w2 ? { s: 'warn', t: 'Nomor WhatsApp sudah dipakai akun lain', d: w2.nama } : { s: 'ok', t: 'Nomor WhatsApp belum dipakai akun lain', d: p.wa });
        }
        return r;
    };
})();
