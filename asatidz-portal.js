/* Konfigurasi portal Asatidz (dibaca dashboard.js untuk sidebar, judul, sesi, dan notifikasi).
   Harus dimuat SEBELUM dashboard.js. Asatidz hanya melihat santri binaannya sendiri.
   [BACKEND] pembatasan "hanya santri binaan sendiri" WAJIB juga diterapkan di server, bukan hanya di tampilan. */
window.PORTAL = {
    role: 'asatidz', sesKey: 'asatidzSesi', login: 'index.html?login=ustadz', title: 'Portal Asatidz', roleLabel: 'Asatidz', noProfile: true,
    deps: [],
    nav: [
        ['MENU UTAMA', [['dashboard', 'Dashboard', 'asatidz-dashboard.html', 'dashboard'], ['santri', 'Santri Binaan', 'asatidz-santri.html', 'santri']]],
        ['MONITORING HALAQAH', [['kehadiran', 'Kehadiran', 'asatidz-kehadiran.html', 'hadir'], ['setoran', 'Setoran Hafalan', 'asatidz-setoran.html', 'quran']]],
        ['INFORMASI', [['pengumuman', 'Pengumuman', 'asatidz-pengumuman.html', 'umum'], ['profil', 'Profil Saya', 'asatidz-profil.html', 'setting']]]
    ],
    notifs: function () { return []; } // notifikasi menyusul setelah kehadiran, pembayaran, pengumuman tersambung
};
