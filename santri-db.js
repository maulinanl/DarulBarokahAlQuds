/* Menghubungkan halaman Data Santri ke Supabase.
   Isi array contoh (SANTRI, ASATIDZ) diganti dengan data dari database.
   Muat SETELAH supabase-api.js, santri-data.js, dan akun-data.js. */
(function () {
    window.muatSantri = async function () {
        if (!(await Auth.verifikasi())) { location.replace('admin-login.html'); return new Promise(function () { }); }

        var santri = await API.santri.list();
        var asatidz = await DB.from('asatidz').select('niy, nama, status, halaqah:halaqah(nama)').order('nama');
        if (asatidz.error) throw asatidz.error;

        SANTRI.length = 0;
        santri.forEach(function (s) {
            SANTRI.push(Object.assign({}, s, {
                kamar: s.kamar || '',
                halaqah: s.halaqah ? s.halaqah.nama : '',
                halaqahId: s.halaqah_id,
                wali: s.wali_nama || ''
            }));
        });

        ASATIDZ.length = 0;
        asatidz.data.forEach(function (a) {
            ASATIDZ.push(Object.assign({}, a, { halaqah: a.halaqah ? a.halaqah.nama : '' }));
        });
    };
})();