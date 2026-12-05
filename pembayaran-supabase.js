/* Pembayaran SPP dari Supabase. Dimuat SESUDAH pembayaran-data.js (hanya dipakai untuk fungsi tampilan);
   fungsi baca/simpan data contohnya diganti di sini. */
(function () {
    var TG = [], BATAL = [], ATUR = {}, MT = {};
    function bersih(s) { return String(s == null ? '' : s).replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”'); }
    function nisDari(id) { var s = SANTRI.filter(function (x) { return x.id === id; })[0]; return s && s.nis; }
    async function tagihan() {
        var out = [], dari = 0;
        for (; ;) { var d = await DB.q(sb.from('tagihan').select('*').order('id').range(dari, dari + 999)); out = out.concat(d); if (d.length < 1000) break; dari += 1000; }
        TG = out.filter(function (r) { return nisDari(r.santri_id); }).map(function (r) {
            return { id: r.id, nis: nisDari(r.santri_id), bulan: r.periode.slice(0, 7), jenis: 'SPP', nominal: r.nominal, status: r.tanggal_bayar ? 'Lunas' : 'Belum Bayar', tglBayar: r.tanggal_bayar || '', metode: r.metode_bayar_id ? MT[r.metode_bayar_id] : '', catatan: bersih(r.catatan) };
        });
    }
    async function pengaturan() {
        ATUR = await DB.q(sb.from('pengaturan').select('*').eq('id', 1).single());
        REKENING.bank = bersih(ATUR.nama_bank) || '[Nama Bank]'; REKENING.no = bersih(ATUR.no_rekening) || '[Nomor Rekening]'; REKENING.an = bersih(ATUR.atas_nama) || REKENING.an;
    }
    async function batal(peran) {
        if (peran !== 'admin') return;
        var d = await DB.q(sb.from('riwayat_pembatalan').select('*,tagihan(santri_id,periode)').order('dibatalkan_pada', { ascending: false }));
        BATAL = d.map(function (r) { return { tagihanId: r.tagihan_id, nis: nisDari(r.tagihan.santri_id), bulan: r.tagihan.periode.slice(0, 7), alasan: bersih(r.alasan), dibatalkan: new Date(r.dibatalkan_pada).toLocaleDateString('en-CA') }; });
    }
    function lapor(er) { alert('Gagal: ' + er.message); throw er; }

    window.Bayar = {
        muat: async function (peran) {
            var d = await Promise.all([
                DB.q(sb.from('ref_metode_bayar').select('id,nama').order('urutan')),
                DB.q(sb.from('santri').select('id,wali_nama,ref_hubungan_wali(nama)'))
            ]);
            MT = {}; d[0].forEach(function (m) { MT[m.id] = m.nama; });
            METODE.length = 0; d[0].forEach(function (m) { METODE.push(m.nama); });
            d[1].forEach(function (x) { var s = SANTRI.filter(function (y) { return y.id === x.id; })[0]; if (s) { s.wali = bersih(x.wali_nama); s.hub = x.ref_hubungan_wali.nama; } });
            await Promise.all([pengaturan(), tagihan()]);
            await batal(peran);
        },
        galat: function (er) {
            var d = document.createElement('div'); d.className = 'callout fail'; d.textContent = 'Gagal memuat data pembayaran: ' + er.message;
            (document.getElementById('app') || document.body).prepend(d);
        }
    };
    window.getPembayaran = function () { return TG; };
    window.getNominal = function () { return ATUR.nominal_spp; };
    window.getPembatalan = function () { return BATAL; };
    window.catatBayar = async function (id, tgl, metode, catatan) {
        var mid = +Object.keys(MT).filter(function (k) { return MT[k] === metode; })[0];
        try {
            var h = await DB.q(sb.from('tagihan').update({ tanggal_bayar: tgl, metode_bayar_id: mid, catatan: catatan || null }).eq('id', id).is('tanggal_bayar', null).select('id'));
            await tagihan();
            if (!h.length) throw new Error('Tagihan ini sudah dicatat lunas.');
        } catch (er) { lapor(er); }
    };
    window.batalkanBayar = async function (id, alasan) {
        try { await DB.q(sb.rpc('batalkan_pembayaran', { p_tagihan: id, p_alasan: alasan })); await tagihan(); await batal('admin'); } catch (er) { lapor(er); }
    };
    window.buatTagihan = async function (bulan) {
        try { var n = await DB.q(sb.rpc('buat_tagihan', { p_periode: bulan + '-01' })); await tagihan(); return n; } catch (er) { lapor(er); }
    };
    window.ubahNominal = async function (nominal, dariBulan) {
        try { var n = await DB.q(sb.rpc('ubah_nominal_spp', { p_nominal: nominal, p_dari: dariBulan + '-01' })); await pengaturan(); await tagihan(); return n; } catch (er) { lapor(er); }
    };
})();
