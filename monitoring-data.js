/* Daftar surah dan fungsi tampilan Kehadiran + Pembelajaran Al-Qur'an.
   Baca/simpan data ada di monitoring-supabase.js. */
(function () {
    var pad = function (n) { return String(n).padStart(2, '0'); };
    window.isoOf = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    window.todayIso = function () { return isoOf(new Date()); };
    window.addDays = function (iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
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
    /* Awal tiap juz: [surah, ayat] menurut Mushaf Pojok Menara Kudus.
       Bila diubah, samakan juga dengan juz_dari() di database/10_juz_dan_validasi.sql. */
    var AWAL_JUZ = [[1, 1], [2, 142], [2, 253], [3, 92], [4, 24], [4, 148], [5, 83], [6, 111], [7, 88], [8, 41], [9, 94], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56], [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [45, 33], [51, 31], [58, 1], [67, 1], [78, 1]];
    window.juzDari = function (surah, ayat) {
        return AWAL_JUZ.filter(function (a) { return a[0] < surah || (a[0] === surah && a[1] <= ayat); }).length;
    };
    /* Juz setoran = juz tempat AYAT TERAKHIR berada. */
    window.juzSetoran = function (surah, a1, a2) {
        if (!surah || !(a2 >= 1) || a2 > SURAH[surah - 1][1]) return { juz: '', ket: 'Terisi otomatis dari surah dan ayat terakhir.' };
        return { juz: juzDari(surah, a2), ket: 'Otomatis dari ayat terakhir (Mushaf Pojok Menara Kudus).' };
    };
    /* Isi satu juz sebagai daftar [surah, dariAyat, sampaiAyat]. */
    window.bagianJuz = function (j) {
        var a = AWAL_JUZ[j - 1], b = AWAL_JUZ[j] || [115, 1], out = [];
        for (var s = a[0]; s <= 114 && s <= b[0]; s++) {
            var dari = s === a[0] ? a[1] : 1, sampai = s === b[0] ? b[1] - 1 : SURAH[s - 1][1];
            if (sampai >= dari) out.push([s, dari, sampai]);
        }
        return out;
    };
    /* Gabungkan rentang yang tumpang tindih atau bersambung, per surah. */
    window.gabungRentang = function (list) {
        var out = [];
        list.slice().sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }).forEach(function (r) {
            var t = out[out.length - 1];
            if (t && t[0] === r[0] && r[1] <= t[2] + 1) t[2] = Math.max(t[2], r[2]); else out.push(r.slice());
        });
        return out;
    };
    window.HAFALAN_AWAL = {}; // { nis: [[surah, a1, a2]] }
    window.hitungHafalan = function (list) {
        var cov = gabungRentang(list), perSurah = {}, total = 0, hafal = 0, penuh = 0, juzList = [], selesai = 0;
        cov.forEach(function (r) { perSurah[r[0]] = (perSurah[r[0]] || 0) + Math.max(0, Math.min(r[2], SURAH[r[0] - 1][1]) - r[1] + 1); });
        SURAH.forEach(function (s, i) { total += s[1]; var c = perSurah[i + 1] || 0; hafal += c; if (c >= s[1]) penuh++; });
        for (var n = 1; n <= 30; n++) {
            var j = { juz: n, total: 0, hafal: 0, surah: [] };
            bagianJuz(n).forEach(function (p) {
                var c = 0, t = p[2] - p[1] + 1;
                cov.forEach(function (r) { if (r[0] === p[0]) c += Math.max(0, Math.min(r[2], p[2]) - Math.max(r[1], p[1]) + 1); });
                j.total += t; j.hafal += c;
                if (c > 0) j.surah.push({ nama: SURAH[p[0] - 1][0], hafal: c, total: t, penuh: c >= t });
            });
            if (!j.hafal) continue;
            if (j.hafal >= j.total) selesai++;
            j.persen = Math.round(j.hafal * 1000 / j.total) / 10; juzList.push(j);
        }
        /* Juz yang masih berjalan ditampilkan lebih dulu. */
        juzList.sort(function (a, b) { return (a.persen >= 100) - (b.persen >= 100) || b.juz - a.juz; });
        return { totalAyat: total, hafal: hafal, persen: Math.round(hafal * 1000 / total) / 10, surahPenuh: penuh, juzSelesai: selesai, juz: juzList };
    };
    window.progresHafalan = function (nis) {
        var list = (HAFALAN_AWAL[nis] || []).slice();
        getPembelajaran().forEach(function (r) { if (r.nis === nis && r.jenis === 'Hafalan' && r.status === 'Lancar') list.push([r.surah, r.a1, r.a2]); });
        return hitungHafalan(list);
    };
    /* Tampilan progres. maks = jumlah juz yang ditampilkan (kosong = semua). */
    window.progresHtml = function (p, maks) {
        var f = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }, c = function (n) { return String(n).replace('.', ','); };
        if (!p.hafal) return '<div class="prog"><p class="rs-empty">Belum ada hafalan yang tercatat.</p></div>';
        var js = maks ? p.juz.slice(0, maks) : p.juz;
        return '<div class="prog"><div class="prog-sum"><div><b>' + f(p.hafal) + '</b><small>ayat dihafal dari ' + f(p.totalAyat) + ' (' + c(p.persen) + '%)</small></div><div><b>' + p.surahPenuh + '</b><small>surah selesai dari 114</small></div></div>' +
            js.map(function (j) {
                return '<details class="prog-j"><summary><span class="jn">Juz ' + j.juz + '</span><span class="pb"><i style="width:' + j.persen + '%"></i></span><span class="pp">' + c(j.persen) + '%</span></summary><ul>' +
                    j.surah.map(function (s) { return '<li><span>' + s.nama + (s.penuh ? ' \u2713' : '') + '</span><span>' + s.hafal + ' / ' + s.total + ' ayat</span></li>'; }).join('') + '</ul></details>';
            }).join('') + (maks && p.juz.length > maks ? '<p class="prog-note">+' + (p.juz.length - maks) + ' juz lainnya</p>' : '') +
            '<p class="prog-note">Dihitung dari hafalan awal ditambah setoran hafalan berstatus lancar. Murojaah tidak menambah progres.</p></div>';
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
    
    window.capaianText = function (r) { return 'Ayat ' + r.a1 + ' - ' + r.a2 + ' • Juz ' + r.juz; };
    window.pencatat = function (niy) { var a = (window.ASATIDZ || []).filter(function (x) { return x.niy === niy; })[0]; return a ? a.nama : '-'; };
})();