/* Konfigurasi portal Asatidz (dibaca dashboard.js untuk sidebar, judul, sesi, dan notifikasi).
   Harus dimuat SEBELUM dashboard.js. Asatidz hanya melihat santri binaannya sendiri.
   [BACKEND] pembatasan "hanya santri binaan sendiri" WAJIB juga diterapkan di server, bukan hanya di tampilan. */
window.PORTAL = {
    role: 'asatidz', sesKey: 'asatidzSesi', login: 'index.html?login=ustadz', title: 'Portal Asatidz', roleLabel: 'Asatidz', noProfile: true,
    deps: [['SANTRI', 'santri-data.js'], ['PENGAJUAN', 'akun-data.js'], ['getKehadiran', 'monitoring-data.js'], ['getPengumuman', 'pengumuman-data.js']],
    nav: [
        ['MENU UTAMA', [['dashboard', 'Dashboard', 'asatidz-dashboard.html', 'dashboard'], ['santri', 'Santri Binaan', 'asatidz-santri.html', 'santri']]],
        ['MONITORING HALAQAH', [['kehadiran', 'Kehadiran', 'asatidz-kehadiran.html', 'hadir'], ['setoran', 'Setoran Hafalan', 'asatidz-setoran.html', 'quran']]],
        ['INFORMASI', [['pengumuman', 'Pengumuman', 'asatidz-pengumuman.html', 'umum'], ['profil', 'Profil Saya', 'asatidz-profil.html', 'setting']]]
    ],
    notifs: function () {
        var out = [], me = window.Me && Me.asatidz(); if (!me) return out;
        var ns = Me.santri().map(function (s) { return s.nis; }), t = todayIso();
        var h = new Date().getHours(), sudah = {};
        getKehadiran().forEach(function (r) { if (r.tgl === t && ns.indexOf(r.nis) > -1) sudah[r.keg] = (sudah[r.keg] || 0) + 1; });
        var blm = KEGIATAN.filter(function (k) { return h >= SESI_MULAI[k.id] && (sudah[k.id] || 0) < ns.length; });
        if (ns.length && blm.length) out.push({ k: 'kh' + t + blm.length, ic: 'hadir', t: 'Kehadiran ' + blm.map(function (k) { return k.nama.replace('Halaqah ', ''); }).join(', ') + ' belum lengkap', s: 'Catat kehadiran santri binaan Anda', h: 'asatidz-kehadiran.html' });
        var mg = getPembelajaran().filter(function (r) { return ns.indexOf(r.nis) > -1 && r.status === 'Mengulang' && r.tgl >= addDays(t, -7); }).length;
        if (mg) out.push({ k: 'mg' + mg + t, ic: 'quran', t: mg + ' setoran perlu diulang pekan ini', s: 'Lihat riwayat setoran santri', h: 'asatidz-setoran.html' });
        var pg = getPengumuman().filter(function (r) { return r.status === 'Terbit' && r.tgl >= addDays(t, -7); }).length;
        if (pg) out.push({ k: 'pg' + pg + t, ic: 'umum', t: pg + ' pengumuman baru pekan ini', s: 'Baca informasi dari pondok', h: 'asatidz-pengumuman.html' });
        return out;
    }
};
/* Pembantu data asatidz yang sedang login (dipakai halaman portal setelah data dimuat) */
window.Me = {
    session: function () { try { return JSON.parse(localStorage.getItem('asatidzSesi') || 'null'); } catch (e) { return null; } },
    asatidz: function () { var s = this.session(); return s && s.user ? (window.ASATIDZ || []).filter(function (a) { return a.niy === s.user.niy; })[0] : null; },
    santri: function () { var a = this.asatidz(); return a ? santriHalaqah(a.halaqah) : []; },
    punya: function (nis) { return this.santri().some(function (s) { return s.nis === nis; }); }
};