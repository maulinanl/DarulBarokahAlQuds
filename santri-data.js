/* Data contoh santri (dipakai halaman Data Santri). Ganti dengan data dari backend nanti. */
(function () {
    var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    window.SANTRI = [
        { nis: '2024001', nama: 'Ahmad Fauzan', jk: 'L', lahir: '2008-05-15', daftar: '2024-01-12', status: 'Aktif', kamar: 'Kamar Al-Ghazali 02', halaqah: 'Halaqah Ustadz Ridwan', alamat: 'Dsn. Krajan RT 02/RW 01, Desa Sukorejo, Kec. Bangsalsari, Kab. Jember, Jawa Timur', wali: 'Ahmad Subagyo', hub: 'Ayah Kandung', wa: '0812-3456-7890' },
        { nis: '2024002', nama: 'Siti Aisyah', jk: 'P', lahir: '2009-03-02', daftar: '2024-01-15', status: 'Aktif', kamar: 'Kamar Khadijah 01', halaqah: 'Halaqah Ustadzah Salma', alamat: 'Jl. Melati No. 12, Kaliwungu, Kab. Kudus, Jawa Tengah', wali: 'Siti Aminah', hub: 'Ibu Kandung', wa: '0813-2200-1144' },
        { nis: '2024003', nama: 'Muhammad Rizky', jk: 'L', lahir: '2008-11-20', daftar: '2024-01-15', status: 'Aktif', kamar: 'Kamar Al-Farabi 04', halaqah: 'Halaqah Ustadz Ridwan', alamat: 'Dsn. Sidomulyo RT 03/RW 02, Kec. Margorejo, Kab. Pati, Jawa Tengah', wali: 'Rizal Hidayat', hub: 'Ayah Kandung', wa: '0812-7788-9012' },
        { nis: '2024004', nama: 'Zaidan Ali', jk: 'L', lahir: '2007-08-09', daftar: '2024-02-01', status: 'Aktif', kamar: 'Kamar Al-Ghazali 02', halaqah: 'Halaqah Ustadz Hasan', alamat: 'Jl. Pandanaran No. 5, Kota Semarang, Jawa Tengah', wali: 'Ali Mustofa', hub: 'Ayah Kandung', wa: '0857-1100-2233' },
        { nis: '2024005', nama: 'Fatimah Zahra', jk: 'P', lahir: '2009-12-25', daftar: '2024-02-01', status: 'Aktif', kamar: 'Kamar Khadijah 01', halaqah: 'Halaqah Ustadzah Salma', alamat: 'Desa Bintoro RT 01/RW 04, Kab. Demak, Jawa Tengah', wali: 'Nur Hidayah', hub: 'Ibu Kandung', wa: '0821-4455-6677' },
        { nis: '2024006', nama: 'Umar Abdillah', jk: 'L', lahir: '2008-02-18', daftar: '2024-02-10', status: 'Tidak Aktif', kamar: 'Kamar Al-Farabi 04', halaqah: 'Halaqah Ustadz Hasan', alamat: 'Desa Mayong Lor RT 05/RW 01, Kab. Jepara, Jawa Tengah', wali: 'Abdillah', hub: 'Ayah Kandung', wa: '0852-3300-1122' },
        { nis: '2024007', nama: 'Hasan Basri', jk: 'L', lahir: '2007-06-30', daftar: '2024-02-12', status: 'Mutasi', kamar: 'Kamar Al-Ghazali 03', halaqah: 'Halaqah Ustadz Ridwan', alamat: 'Desa Pamotan RT 02/RW 02, Kab. Rembang, Jawa Tengah', wali: 'Basri Ahmad', hub: 'Ayah Kandung', wa: '0878-9900-1234' }
    ];
    /* Master kelas dan kamar. [BACKEND] tabel ref_kelas dan kamar */
    window.KELAS = ['7', '8', '9', '10', '11', '12'];
    window.MAKS_KAMAR = 12;
    function baca(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
    function tulis(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
    function aktor() { return (window.Auth && Auth.getUser && Auth.getUser() ? Auth.getUser().nama : 'Administrator'); }
    window.KAMAR = baca('kamarData', [
        { id: 1, nama: 'Kamar Al-Ghazali 02', jk: 'L', aktif: true }, { id: 2, nama: 'Kamar Al-Ghazali 03', jk: 'L', aktif: true },
        { id: 3, nama: 'Kamar Al-Farabi 04', jk: 'L', aktif: true }, { id: 4, nama: 'Kamar Khadijah 01', jk: 'P', aktif: true }
    ]);
    window.simpanKamar = function () { tulis('kamarData', KAMAR); };
    var AWAL = { '2024001': ['Jember', '11', 1], '2024002': ['Kudus', '10', 4], '2024003': ['Pati', '11', 3], '2024004': ['Semarang', '12', 1], '2024005': ['Demak', '10', 4], '2024006': ['Jepara', '11', 3], '2024007': ['Rembang', '12', 2] };
    var tambahan = baca('santriTambah', []);
    tambahan.forEach(function (s) {
        if (!SANTRI.some(function (x) { return x.nis === s.nis; })) SANTRI.push(s);
    });
    var ubahan = baca('santriUbahan', {});
    SANTRI.forEach(function (s) {
        var a = AWAL[s.nis];
        if (a) { s.tempatLahir = s.tempatLahir || a[0]; s.kelas = s.kelas || a[1]; s.kamarId = s.kamarId || a[2]; }
        s.akunAwal = { nama: s.wali, hub: s.hub, wa: s.wa }; // data contoh akun, diambil sebelum kontak diubah
        Object.assign(s, ubahan[s.nis] || {}); delete s.kota;
        var k = KAMAR.filter(function (x) { return x.id === s.kamarId; })[0]; s.kamar = k ? k.nama : 'Belum ada kamar';
    });
    window.tambahSantriBaru = function (data) {
        var now = new Date().toISOString().slice(0, 10);
        var rec = Object.assign({
            daftar: now,
            wali: '',
            hub: '',
            wa: '',
            createdAt: new Date().toISOString(),
            createdBy: aktor()
        }, data);
        var k = KAMAR.filter(function (x) { return x.id === rec.kamarId; })[0];
        rec.kamar = k ? k.nama : 'Belum ada kamar';
        var list = baca('santriTambah', []);
        list.push(rec);
        tulis('santriTambah', list);
        SANTRI.push(rec);
        return rec;
    };
    window.simpanSantriUbahan = function (nis, data) {
        var u = baca('santriUbahan', {});
        var patch = Object.assign({}, data, { updatedAt: new Date().toISOString(), updatedBy: aktor() });
        u[nis] = Object.assign({}, u[nis], patch);
        tulis('santriUbahan', u);
        var s = SANTRI.filter(function (x) { return x.nis === nis; })[0];
        if (s) {
            Object.assign(s, patch);
            var k = KAMAR.filter(function (x) { return x.id === s.kamarId; })[0];
            s.kamar = k ? k.nama : 'Belum ada kamar';
        }
    };
    window.isiKamar = function (id, kecualiNis) { return SANTRI.filter(function (s) { return s.kamarId === id && s.status === 'Aktif' && s.nis !== kecualiNis; }).length; };
    /* Pilihan kamar sesuai jenis kelamin; kamar penuh tidak bisa dipilih. */
    window.opsiKamar = function (jk, cur, nis) {
        if (!jk) return '<option value="">Pilih jenis kelamin dulu</option>';
        return '<option value="">Pilih kamar</option>' + KAMAR.filter(function (k) { return k.jk === jk && (k.aktif || k.id === cur); }).map(function (k) {
            var n = isiKamar(k.id, nis), penuh = n >= MAKS_KAMAR;
            return '<option value="' + k.id + '"' + (penuh ? ' disabled' : '') + (k.id === cur ? ' selected' : '') + '>' + k.nama.replace(/</g, '&lt;') + ' (' + n + '/' + MAKS_KAMAR + (penuh ? ', penuh' : '') + ')</option>';
        }).join('');
    };
    window.tglPanjang = function (iso) { if (!iso) return '-'; var d = new Date(iso + 'T00:00:00'); return d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear(); };
    window.tglPendek = function (iso) { if (!iso) return '-'; var d = new Date(iso + 'T00:00:00'); return String(d.getDate()).padStart(2, '0') + ' ' + BLN[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear(); };
    window.umur = function (iso) { var l = new Date(iso + 'T00:00:00'), n = new Date(), a = n.getFullYear() - l.getFullYear(); if (n.getMonth() < l.getMonth() || (n.getMonth() === l.getMonth() && n.getDate() < l.getDate())) a--; return a; };
    window.inisial = function (n) { return (n || 'S').split(' ').slice(0, 2).map(function (x) { return x[0] || ''; }).join('').toUpperCase(); };
    window.getSantri = function () { var q = new URLSearchParams(location.search).get('nis'); return SANTRI.filter(function (s) { return s.nis === q; })[0] || SANTRI[0]; };
    window.statusChip = function (st) { return '<span class="chip st' + (st === 'Tidak Aktif' ? ' off' : st === 'Mutasi' ? ' mut' : '') + '">' + st + '</span>'; };
})();
