/* Menghubungkan halaman Pengajuan Aktivasi ke Supabase.
   Muat SETELAH santri-db.js. */
(function () {
    var DATA = [];
    // Isian pengajuan berasal dari formulir publik: buang karakter HTML sebelum ditampilkan.
    function aman(s) { return String(s == null ? '' : s).replace(/[<>"]/g, ''); }
    function lokal(iso) {
        var d = new Date(iso), p = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    window.getPengajuan = function () { return DATA; };

    window.muatPengajuan = async function () {
        await muatSantri();
        var a = await DB.from('asatidz').select('niy, nama, email, wa, jabatan, status, halaqah:halaqah(nama)');
        if (a.error) throw a.error;
        ASATIDZ.length = 0;
        a.data.forEach(function (x) { ASATIDZ.push(Object.assign({}, x, { halaqah: x.halaqah ? x.halaqah.nama : '-' })); });

        var w = await DB.from('wali').select('*').eq('status', 'Aktif');
        if (w.error) throw w.error;
        WALI.length = 0; w.data.forEach(function (x) { WALI.push(x); });

        var list = await API.pengajuan.list();
        DATA = list.map(function (p) {
            return {
                ref: aman(p.ref), tipe: p.tipe, nama: aman(p.nama), hub: aman(p.hub), wa: aman(p.wa),
                nis: aman(p.nis), niy: aman(p.niy), email: aman(p.email), waktu: lokal(p.waktu), status: p.status,
                putus: p.putus_waktu ? { waktu: lokal(p.putus_waktu), catatan: aman(p.putus_catatan) } : null
            };
        });
    };
})();