/* Pengumuman dari Supabase. Dimuat SESUDAH pengumuman-data.js (hanya dipakai untuk fungsi tampilan);
   fungsi baca/simpan data contohnya diganti di sini. Asatidz & wali hanya menerima yang berstatus Terbit (diatur RLS). */
(function () {
    var LIST = [], KAT = {}, STS = {};
    function baru(a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.id - a.id; }
    async function ambil() {
        var d = await DB.q(sb.from('pengumuman').select('*').order('tanggal', { ascending: false }).order('id', { ascending: false }).limit(1000));
        LIST = d.map(function (r) { return { id: r.id, judul: r.judul, isi: r.isi, kategori: KAT[r.kategori_id], tgl: r.tanggal, status: STS[r.status_pengumuman_id], penting: r.penting }; });
    }
    function lapor(er) { alert('Gagal: ' + er.message); throw er; }
    function idDari(peta, nama) { return +Object.keys(peta).filter(function (k) { return peta[k] === nama; })[0]; }
    window.Pgm = {
        muat: async function () {
            var d = await Promise.all([DB.q(sb.from('ref_kategori_pengumuman').select('id,nama').order('urutan')), DB.q(sb.from('ref_status_pengumuman').select('id,nama'))]);
            KAT = {}; STS = {}; d[0].forEach(function (r) { KAT[r.id] = r.nama; }); d[1].forEach(function (r) { STS[r.id] = r.nama; });
            KATEGORI_PGM.length = 0; d[0].forEach(function (r) { KATEGORI_PGM.push(r.nama); });
            await ambil();
        },
        galat: function (er) {
            var d = document.createElement('div'); d.className = 'callout fail'; d.textContent = 'Gagal memuat pengumuman: ' + er.message;
            document.getElementById('app').prepend(d);
        }
    };
    window.getPengumuman = function () { return LIST.map(function (r) { return Object.assign({}, r); }); };
    window.terbit = function () { return getPengumuman().filter(function (p) { return p.status === 'Terbit'; }).sort(baru); };
    window.savePengumuman = async function (o) {
        var baris = { judul: o.judul, isi: o.isi, kategori_id: idDari(KAT, o.kategori), status_pengumuman_id: idDari(STS, o.status), tanggal: o.tgl, penting: o.penting };
        try {
            if (!o.id) {
                var u = (await sb.auth.getSession()).data.session.user.id;
                baris.dibuat_oleh = (await DB.q(sb.from('admin').select('id').eq('akun_id', u).single())).id;
            }
            var h = await DB.q(o.id ? sb.from('pengumuman').update(baris).eq('id', o.id).select('id') : sb.from('pengumuman').insert(baris).select('id'));
            if (!h.length) throw new Error('Pengumuman tidak bisa disimpan.');
            await ambil();
        } catch (er) { lapor(er); }
    };
    window.deletePengumuman = async function (id) {
        try {
            var h = await DB.q(sb.from('pengumuman').delete().eq('id', id).select('id'));
            if (!h.length) throw new Error('Pengumuman tidak bisa dihapus.');
            await ambil();
        } catch (er) { lapor(er); }
    };
})();
