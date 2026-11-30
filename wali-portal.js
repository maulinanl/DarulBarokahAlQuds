/* Konfigurasi portal Wali Santri (dibaca dashboard.js). Dimuat SEBELUM dashboard.js.
   Wali hanya melihat data putra/putri sendiri (satu wali = satu santri).
   [BACKEND] pembatasan "hanya santri sendiri" WAJIB juga diterapkan di server, bukan hanya di tampilan. */
window.PORTAL = {
    role: 'wali', sesKey: 'waliSesi', login: 'index.html?login=wali', title: 'Portal Wali Santri', roleLabel: 'Wali Santri', noProfile: true,
    deps: [['SANTRI', 'santri-data.js'], ['PENGAJUAN', 'akun-data.js'], ['getKehadiran', 'monitoring-data.js'], ['getPembayaran', 'pembayaran-data.js'], ['getPengumuman', 'pengumuman-data.js']],
    nav: [
        ['MENU UTAMA', [['dashboard', 'Dashboard', 'wali-dashboard.html', 'dashboard']]],
        ['PERKEMBANGAN SANTRI', [['kehadiran', 'Kehadiran', 'wali-kehadiran.html', 'hadir'], ['hafalan', 'Hafalan Al-Qur\'an', 'wali-hafalan.html', 'quran']]],
        ['ADMINISTRASI', [['pembayaran', 'Pembayaran SPP', 'wali-pembayaran.html', 'bayar']]],
        ['INFORMASI', [['pengumuman', 'Pengumuman', 'wali-pengumuman.html', 'umum'], ['profil', 'Profil Saya', 'wali-profil.html', 'setting']]]
    ],
    notifs: function () {
        var out = [], w = window.Wali && Wali.wali(); if (!w) return out;
        var t = todayIso(), nm = w.santri.split(' ')[0];
        var rk = rekapSantri(w.nis);
        if (rk.past.length) out.push({ k: 'tg' + rk.past.length + t, ic: 'bayar', t: 'SPP ' + rk.past.length + ' bulan belum dibayar', s: 'Total ' + rupiah(rk.total) + '. Lihat rincian tagihan', h: 'wali-pembayaran.html' });
        else if (rk.unpaid.length) out.push({ k: 'tb' + rk.unpaid.length + t, ic: 'bayar', t: 'SPP bulan ini belum dibayar', s: rupiah(rk.total) + ' menunggu pelunasan', h: 'wali-pembayaran.html' });
        var tdy = getKehadiran().filter(function (r) { return r.nis === w.nis && r.tgl === t && r.status !== 'Hadir'; });
        if (tdy.length) out.push({ k: 'kh' + tdy.length + t, ic: 'hadir', t: nm + ' tercatat ' + tdy[0].status.toLowerCase() + ' hari ini', s: tdy.map(function (r) { return kegNama(r.keg); }).join(', '), h: 'wali-kehadiran.html' });
        var ul = getPembelajaran().filter(function (r) { return r.nis === w.nis && r.status === 'Mengulang' && r.tgl >= addDays(t, -7); }).length;
        if (ul) out.push({ k: 'ul' + ul + t, ic: 'quran', t: nm + ' perlu mengulang ' + ul + ' setoran', s: 'Lihat catatan asatidz', h: 'wali-hafalan.html' });
        var pg = getPengumuman().filter(function (r) { return r.status === 'Terbit' && r.tgl >= addDays(t, -7); }).length;
        if (pg) out.push({ k: 'pg' + pg + t, ic: 'umum', t: pg + ' pengumuman baru pekan ini', s: 'Baca informasi dari pondok', h: 'wali-pengumuman.html' });
        return out;
    }
};
window.Wali = {
    session: function () { try { return JSON.parse(localStorage.getItem('waliSesi') || 'null'); } catch (e) { return null; } },
    wali: function () { var s = this.session(); return s && s.user ? (window.WALI || []).filter(function (w) { return w.nis === s.user.nis; })[0] : null; }
};