/* Konfigurasi portal Wali Santri (dibaca dashboard.js). Dimuat SEBELUM dashboard.js.
   Wali hanya melihat data putra/putri sendiri (satu wali = satu santri).
   [BACKEND] pembatasan "hanya santri sendiri" WAJIB juga diterapkan di server, bukan hanya di tampilan. */
window.PORTAL = {
    role: 'wali', sesKey: 'waliSesi', login: 'index.html?login=wali', title: 'Portal Wali Santri', roleLabel: 'Wali Santri', noProfile: true,
    deps: [],
    nav: [
        ['MENU UTAMA', [['dashboard', 'Dashboard', 'wali-dashboard.html', 'dashboard']]],
        ['PERKEMBANGAN SANTRI', [['kehadiran', 'Kehadiran', 'wali-kehadiran.html', 'hadir'], ['hafalan', 'Hafalan Al-Qur\'an', 'wali-hafalan.html', 'quran']]],
        ['ADMINISTRASI', [['pembayaran', 'Pembayaran SPP', 'wali-pembayaran.html', 'bayar']]],
        ['INFORMASI', [['pengumuman', 'Pengumuman', 'wali-pengumuman.html', 'umum'], ['profil', 'Profil Saya', 'wali-profil.html', 'setting']]]
    ],
    notifs: function () { return []; } // notifikasi menyusul setelah kehadiran, pembayaran, pengumuman tersambung
};
