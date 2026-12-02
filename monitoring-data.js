/* Data & fungsi bersama modul Monitoring (Kehadiran + Pembelajaran Al-Qur'an).
   Tersimpan di localStorage browser (contoh). Ganti dengan pemanggilan API backend nanti. */
(function () {
    var pad = function (n) { return String(n).padStart(2, '0'); };
    window.isoOf = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    window.todayIso = function () { return isoOf(new Date()); };
    window.addDays = function (iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
    function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

    /* ---------- Kegiatan ---------- */
    window.KEGIATAN = [
        { id: 'pagi', nama: 'Halaqah Pagi' },
        { id: 'siang', nama: 'Halaqah Siang' },
        { id: 'malam', nama: 'Halaqah Malam' }
    ];
    // Perkiraan jam mulai tiap sesi (hanya untuk menentukan sesi hari ini yang sudah berlangsung di form input). Sesuaikan jadwal pondok.
    window.SESI_MULAI = { pagi: 5, siang: 12, malam: 18 };
    /* Progres hafalan = ayat berstatus LANCAR pada jenis HAFALAN (rentang yang tumpang tindih dihitung sekali).
       Surah dikelompokkan menurut juz tempat surah dimulai, jadi per-juz bersifat perkiraan. */
    window.progresHafalan = function (nis) {
        var cov = {};
        getPembelajaran().forEach(function (r) { if (r.nis === nis && r.jenis === 'Hafalan' && r.status === 'Lancar') (cov[r.surah] = cov[r.surah] || []).push([r.a1, r.a2]); });
        function gabung(rs) { rs.sort(function (a, b) { return a[0] - b[0]; }); var n = 0, cur = null; rs.forEach(function (x) { if (!cur || x[0] > cur[1] + 1) { if (cur) n += cur[1] - cur[0] + 1; cur = [x[0], x[1]]; } else cur[1] = Math.max(cur[1], x[1]); }); if (cur) n += cur[1] - cur[0] + 1; return n; }
        var juz = {}, total = 0, hafal = 0, penuh = 0;
        SURAH.forEach(function (s, i) {
            var c = cov[i + 1] ? Math.min(gabung(cov[i + 1]), s[1]) : 0, j = juz[s[2]] || (juz[s[2]] = { juz: s[2], total: 0, hafal: 0, surah: [] });
            j.total += s[1]; j.hafal += c; total += s[1]; hafal += c; if (c >= s[1]) penuh++;
            if (c > 0) j.surah.push({ nama: s[0], hafal: c, total: s[1], penuh: c >= s[1] });
        });
        var list = Object.keys(juz).map(function (k) { return juz[k]; }).filter(function (j) { return j.hafal > 0; }).sort(function (a, b) { return b.juz - a.juz; });
        list.forEach(function (j) { j.persen = Math.round(j.hafal * 1000 / j.total) / 10; });
        return { totalAyat: total, hafal: hafal, persen: Math.round(hafal * 1000 / total) / 10, surahPenuh: penuh, juz: list };
    };
    /* Tampilan progres. maks = jumlah juz yang ditampilkan (kosong = semua). */
    window.progresHtml = function (p, maks) {
        var f = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }, c = function (n) { return String(n).replace('.', ','); };
        if (!p.hafal) return '<div class="prog"><p class="rs-empty">Belum ada hafalan berstatus lancar yang tercatat.</p></div>';
        var js = maks ? p.juz.slice(0, maks) : p.juz;
        return '<div class="prog"><div class="prog-sum"><div><b>' + f(p.hafal) + '</b><small>ayat lancar dihafal dari ' + f(p.totalAyat) + ' (' + c(p.persen) + '%)</small></div><div><b>' + p.surahPenuh + '</b><small>surah selesai dari 114</small></div></div>' +
            js.map(function (j) {
                return '<details class="prog-j"><summary><span class="jn">Juz ' + j.juz + '</span><span class="pb"><i style="width:' + j.persen + '%"></i></span><span class="pp">' + c(j.persen) + '%</span></summary><ul>' +
                    j.surah.map(function (s) { return '<li><span>' + s.nama + (s.penuh ? ' \u2713' : '') + '</span><span>' + s.hafal + ' / ' + s.total + ' ayat</span></li>'; }).join('') + '</ul></details>';
            }).join('') + (maks && p.juz.length > maks ? '<p class="prog-note">+' + (p.juz.length - maks) + ' juz lainnya</p>' : '') +
            '<p class="prog-note">Dihitung dari setoran hafalan berstatus lancar. Surah dikelompokkan menurut juz tempat surah dimulai (perkiraan).</p></div>';
    };
    window.kegNama = function (id) { var k = KEGIATAN.filter(function (x) { return x.id === id; })[0]; return k ? k.nama : id; };
    window.STATUS_KH = ['Hadir', 'Izin', 'Sakit', 'Alfa'];
    window.khBox = function (st) { var m = { Hadir: ['hadir', '\u2713'], Izin: ['izin', 'I'], Sakit: ['sakit', 'S'], Alfa: ['alfa', 'A'] }[st] || ['none', '\u2013']; return m; };
    window.khChip = function (st) { var c = st === 'Izin' ? ' mut' : st === 'Sakit' ? ' sakit' : st === 'Alfa' ? ' off' : ''; return '<span class="chip st' + c + '">' + st + '</span>'; };

    /* ---------- Surah (nama, jumlah ayat, juz awal) ---------- */
    var N = "Al-Fatihah|Al-Baqarah|Ali 'Imran|An-Nisa'|Al-Ma'idah|Al-An'am|Al-A'raf|Al-Anfal|At-Taubah|Yunus|Hud|Yusuf|Ar-Ra'd|Ibrahim|Al-Hijr|An-Nahl|Al-Isra'|Al-Kahf|Maryam|Ta-Ha|Al-Anbiya'|Al-Hajj|Al-Mu'minun|An-Nur|Al-Furqan|Asy-Syu'ara'|An-Naml|Al-Qasas|Al-'Ankabut|Ar-Rum|Luqman|As-Sajdah|Al-Ahzab|Saba'|Fatir|Yasin|As-Saffat|Sad|Az-Zumar|Gafir|Fussilat|Asy-Syura|Az-Zukhruf|Ad-Dukhan|Al-Jasiyah|Al-Ahqaf|Muhammad|Al-Fath|Al-Hujurat|Qaf|Az-Zariyat|At-Tur|An-Najm|Al-Qamar|Ar-Rahman|Al-Waqi'ah|Al-Hadid|Al-Mujadalah|Al-Hasyr|Al-Mumtahanah|As-Saff|Al-Jumu'ah|Al-Munafiqun|At-Tagabun|At-Talaq|At-Tahrim|Al-Mulk|Al-Qalam|Al-Haqqah|Al-Ma'arij|Nuh|Al-Jinn|Al-Muzzammil|Al-Muddassir|Al-Qiyamah|Al-Insan|Al-Mursalat|An-Naba'|An-Nazi'at|'Abasa|At-Takwir|Al-Infitar|Al-Mutaffifin|Al-Insyiqaq|Al-Buruj|At-Tariq|Al-A'la|Al-Gasyiyah|Al-Fajr|Al-Balad|Asy-Syams|Al-Lail|Ad-Duha|Asy-Syarh|At-Tin|Al-'Alaq|Al-Qadr|Al-Bayyinah|Az-Zalzalah|Al-'Adiyat|Al-Qari'ah|At-Takasur|Al-'Asr|Al-Humazah|Al-Fil|Quraisy|Al-Ma'un|Al-Kausar|Al-Kafirun|An-Nasr|Al-Lahab|Al-Ikhlas|Al-Falaq|An-Nas".split('|');
    var A = "7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6".split(',').map(Number);
    var RUNS = [[1, 2, 1], [3, 3, 3], [4, 4, 4], [5, 5, 6], [6, 6, 7], [7, 7, 8], [8, 8, 9], [9, 9, 10], [10, 11, 11], [12, 12, 12], [13, 14, 13], [15, 16, 14], [17, 18, 15], [19, 20, 16], [21, 22, 17], [23, 25, 18], [26, 27, 19], [28, 29, 20], [30, 33, 21], [34, 36, 22], [37, 39, 23], [40, 41, 24], [42, 45, 25], [46, 51, 26], [52, 57, 27], [58, 66, 28], [67, 77, 29], [78, 114, 30]];
    var J = []; RUNS.forEach(function (r) { for (var i = r[0]; i <= r[1]; i++) J[i - 1] = r[2]; });
    window.SURAH = N.map(function (n, i) { return [n, A[i], J[i]]; });
    window.surahNama = function (no) { return SURAH[no - 1] ? SURAH[no - 1][0] : '-'; };

    /* ---------- Penyimpanan ---------- */
    function load(key, seed) { try { var v = localStorage.getItem(key); if (v) return JSON.parse(v); } catch (e) { } return seed(); }
    function store(key, arr) { try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) { } }

    function seedKh() {
        var out = [], t = todayIso();
        var aktif = SANTRI.filter(function (s) { return s.status === 'Aktif'; });
        for (var d = 0; d < 7; d++) {
            var tgl = addDays(t, -d);
            ['pagi', 'siang', 'malam'].forEach(function (k) {
                if (d === 0 && k !== 'pagi') return;           // hari ini baru halaqah pagi yang tercatat
                if (k === 'malam' && d % 2 === 1) return;
                aktif.forEach(function (s) {
                    var h = hash(s.nis + tgl + k) % 100, st = h < 82 ? 'Hadir' : h < 90 ? 'Izin' : h < 96 ? 'Sakit' : 'Alfa';
                    var as = window.asatidzByHalaqah ? asatidzByHalaqah(s.halaqah) : null;
                    out.push({
                        id: tgl + '|' + k + '|' + s.nis, tgl: tgl, keg: k, nis: s.nis, status: st, niy: as ? as.niy : '',
                        ket: st === 'Izin' ? 'Izin keperluan keluarga' : st === 'Sakit' ? 'Sakit, istirahat di asrama' : st === 'Alfa' ? 'Tanpa keterangan' : ''
                    });
                });
            });
        }
        return out;
    }
    function seedPb() {
        var t = todayIso();
        var R = [[0, '2024001', 'Membaca', 2, 52, 75, 1, 'Mengulang', 'Perlu memperbaiki tajwid pada hukum mad.', '19010014'], [0, '2024003', 'Hafalan', 78, 1, 40, 30, 'Lancar', '', '19010014'],
        [0, '2024002', 'Hafalan', 55, 1, 78, 27, 'Mengulang', 'Ayat 60-78 masih tersendat.', '19020021'], [1, '2024004', 'Membaca', 3, 40, 56, 3, 'Lancar', '', '19030007'],
        [1, '2024005', 'Hafalan', 67, 1, 30, 29, 'Lancar', '', '19020021'], [1, '2024001', 'Hafalan', 36, 1, 83, 23, 'Lancar', '', '19010014'],
        [2, '2024002', 'Membaca', 18, 1, 30, 15, 'Lancar', '', '19020021'], [2, '2024003', 'Membaca', 36, 1, 40, 22, 'Lancar', '', '19010014'],
        [3, '2024005', 'Membaca', 2, 1, 40, 1, 'Lancar', '', '19020021'], [3, '2024004', 'Hafalan', 78, 1, 30, 30, 'Mengulang', 'Perlu diulang dari ayat 20.', '19030007'],
        [4, '2024001', 'Membaca', 2, 26, 51, 1, 'Lancar', '', '19010014'], [5, '2024002', 'Hafalan', 67, 1, 15, 29, 'Lancar', '', '19020021'],
        [6, '2024003', 'Hafalan', 78, 1, 20, 30, 'Lancar', '', '19010014'], [8, '2024005', 'Hafalan', 112, 1, 4, 30, 'Lancar', '', '19020021']];
        return R.map(function (r, i) { return { id: i + 1, tgl: addDays(t, -r[0]), nis: r[1], jenis: r[2], surah: r[3], a1: r[4], a2: r[5], juz: r[6], status: r[7], catatan: r[8], niy: r[9] }; });
    }
    var _kh = null, _pb = null;
    window.getKehadiran = function () { if (!_kh) _kh = load('kehadiranData2', seedKh); return _kh; };
    window.upsertKehadiran = function (list) { var a = getKehadiran(); list.forEach(function (r) { var i = a.map(function (x) { return x.id; }).indexOf(r.id); if (i > -1) a[i] = r; else a.push(r); }); store('kehadiranData2', a); };
    window.getPembelajaran = function () { if (!_pb) _pb = load('pembelajaranData', seedPb); return _pb; };
    window.savePembelajaran = function (rec) {
        var a = getPembelajaran();
        if (rec.id) { var i = a.map(function (x) { return x.id; }).indexOf(rec.id); if (i > -1) a[i] = rec; else a.push(rec); }
        else { rec.id = a.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1; a.push(rec); }
        store('pembelajaranData', a); return rec;
    };
    window.deletePembelajaran = function (id) { var a = getPembelajaran().filter(function (x) { return x.id !== id; }); _pb = a; store('pembelajaranData', a); };
    window.santriByNis = function (n) { return SANTRI.filter(function (s) { return s.nis === n; })[0]; };
    window.capaianText = function (r) { return 'Ayat ' + r.a1 + ' - ' + r.a2 + ' • Juz ' + r.juz; };
    window.pencatat = function (niy) { var a = (window.ASATIDZ || []).filter(function (x) { return x.niy === niy; })[0]; return a ? a.nama : '-'; };
})();