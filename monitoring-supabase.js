/* Kehadiran & setoran dari Supabase. Dimuat SESUDAH monitoring-data.js (hanya dipakai untuk daftar surah dan
   fungsi tampilan); fungsi baca/simpan data contohnya diganti di sini. */
(function () {
    var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    var KH = [], PB = [], ID = {}, role;
    function $(i) { return document.getElementById(i); }
    /* Teks dari database dibersihkan karena halaman menyusunnya sebagai HTML. */
    function bersih(s) { return String(s == null ? '' : s).replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”'); }
    async function semua(buat) { // Supabase membatasi 1000 baris per permintaan
        var out = [], dari = 0;
        for (; ;) { var d = await DB.q(buat().order('id').range(dari, dari + 999)); out = out.concat(d); if (d.length < 1000) return out; dari += 1000; }
    }
    window.tglPanjang = function (iso) { if (!iso) return '-'; var d = new Date(iso + 'T00:00:00'); return d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear(); };
    window.tglPendek = function (iso) { if (!iso) return '-'; var d = new Date(iso + 'T00:00:00'); return String(d.getDate()).padStart(2, '0') + ' ' + BLN[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear(); };
    window.bulanLabel = function (m) { return BLN[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); };
    window.inisial = DB.inisial;

    async function muat(saya) {
        var d = await Promise.all([
            DB.q(sb.from('santri').select('id,nis,nama,halaqah_id,kamar(nama),halaqah(nama),ref_status_santri(nama)').order('nama')),
            role === 'wali' ? DB.q(sb.rpc('pengampu_anak')) : DB.q(sb.from('asatidz').select('id,niy,nama,akun(ref_status_akun(kode))').order('nama')),
            DB.q(sb.from('halaqah').select('id,nama,asatidz_id')),
            DB.q(sb.from('ref_sesi').select('id,kode,jam_mulai')), DB.q(sb.from('ref_status_kehadiran').select('id,nama')),
            DB.q(sb.from('ref_jenis_setoran').select('id,nama')), DB.q(sb.from('ref_status_setoran').select('id,nama')),
            semua(function () { return sb.from('kehadiran').select('*'); }),
            semua(function () { return sb.from('setoran').select('*'); })
        ]);
        /* Hari libur. Bila tabel belum dibuat (SQL 16), halaman tetap jalan tanpa libur. */
        window.LIBUR = [];
        try { window.LIBUR = (await DB.q(sb.from('hari_libur').select('id,nama,mulai,selesai').order('mulai'))).map(function (h) { return { id: h.id, nama: bersih(h.nama), mulai: h.mulai, selesai: h.selesai }; }); }
        catch (er) { console.warn('Hari libur tidak dimuat:', er.message); }
        window.liburPada = function (iso) { return window.LIBUR.filter(function (h) { return iso >= h.mulai && iso <= h.selesai; })[0] || null; };
        /* Bila tabel hafalan_awal belum dibuat, halaman tetap jalan tanpa hafalan awal. */
        var awal = [];
        try {
            for (var dari = 0; ; dari += 1000) {
                var bag = await DB.q(sb.from('hafalan_awal').select('santri_id,surah_id,ayat_awal,ayat_akhir').order('santri_id').order('surah_id').order('ayat_awal').range(dari, dari + 999));
                awal = awal.concat(bag); if (bag.length < 1000) break;
            }
        } catch (er) { console.warn('Hafalan awal tidak dimuat:', er.message); }
        function peta(ls, k) { var a = {}, b = {}; ls.forEach(function (r) { a[r.id] = r[k]; b[r[k]] = r.id; }); return { nama: a, id: b }; }
        var sesi = peta(d[3], 'kode'), stk = peta(d[4], 'nama'), jns = peta(d[5], 'nama'), sts = peta(d[6], 'nama');
        d[3].forEach(function (r) { SESI_MULAI[r.kode] = +r.jam_mulai.slice(0, 2); });
        window.SANTRI = d[0].map(function (s) { return { id: s.id, nis: s.nis, nama: bersih(s.nama), kamar: bersih(s.kamar ? s.kamar.nama : '-'), halaqah: bersih(s.halaqah ? s.halaqah.nama : '-'), status: s.ref_status_santri.nama }; });
        var hqAs = {}; d[2].forEach(function (h) { if (h.asatidz_id) hqAs[h.asatidz_id] = bersih(h.nama); });
        window.ASATIDZ = role === 'wali'
            ? d[1].filter(function (r) { return r.asatidz; }).map(function (r) { return { id: null, niy: 'pengampu', nama: bersih(r.asatidz), halaqah: bersih(r.halaqah), status: 'Aktif' }; })
            : d[1].map(function (a) { return { id: a.id, niy: a.niy, nama: bersih(a.nama), halaqah: hqAs[a.id] || '', status: !a.akun || a.akun.ref_status_akun.kode === 'aktif' ? 'Aktif' : 'Nonaktif' }; });
        ID = { sesi: sesi, stk: stk, jns: jns, sts: sts, santri: {}, nis: {}, niy: {}, as: {} };
        SANTRI.forEach(function (s) { ID.santri[s.nis] = s.id; ID.nis[s.id] = s.nis; });
        ASATIDZ.forEach(function (a) { if (a.id) { ID.niy[a.id] = a.niy; ID.as[a.niy] = a.id; } });
        /* Pencatat yang datanya tidak boleh dibaca (asatidz lain) diberi penanda agar dianggap bukan milik sendiri. */
        window.HAFALAN_AWAL = {};
        awal.forEach(function (r) { var n = ID.nis[r.santri_id]; if (n) (HAFALAN_AWAL[n] = HAFALAN_AWAL[n] || []).push([r.surah_id, r.ayat_awal, r.ayat_akhir]); });
        function niy(id) { return !id || role === 'wali' ? '' : ID.niy[id] || '#' + id; }
        KH = d[7].filter(function (r) { return ID.nis[r.santri_id]; }).map(function (r) {
            var keg = sesi.nama[r.sesi_id], nis = ID.nis[r.santri_id];
            return { id: r.tanggal + '|' + keg + '|' + nis, tgl: r.tanggal, keg: keg, nis: nis, status: stk.nama[r.status_kehadiran_id], ket: bersih(r.keterangan), niy: niy(r.asatidz_id) };
        });
        PB = d[8].filter(function (r) { return ID.nis[r.santri_id]; }).map(function (r) {
            return { id: r.id, tgl: r.tanggal, nis: ID.nis[r.santri_id], jenis: jns.nama[r.jenis_setoran_id], surah: r.surah_id, a1: r.ayat_awal, a2: r.ayat_akhir, juz: r.juz, status: sts.nama[r.status_setoran_id], catatan: bersih(r.catatan), niy: niy(r.asatidz_id) };
        });
    }

    window.santriByNis = function (n) { return SANTRI.filter(function (s) { return s.nis === n; })[0]; };
    window.asatidzByNiy = function (n) { return ASATIDZ.filter(function (a) { return a.niy === n; })[0]; };
    window.asatidzByHalaqah = function (h) { return ASATIDZ.filter(function (a) { return a.halaqah === h; })[0]; };
    window.getKehadiran = function () { return KH; };
    window.getPembelajaran = function () { return PB; };

    function lapor(er) { alert('Gagal menyimpan: ' + er.message); throw er; }
    window.upsertKehadiran = async function (list) {
        var baris = list.map(function (r) { return { santri_id: ID.santri[r.nis], tanggal: r.tgl, sesi_id: ID.sesi.id[r.keg], status_kehadiran_id: ID.stk.id[r.status], keterangan: r.ket || null }; });
        await DB.q(sb.from('kehadiran').upsert(baris, { onConflict: 'santri_id,tanggal,sesi_id' })).catch(lapor);
        list.forEach(function (r) { var i = KH.map(function (x) { return x.id; }).indexOf(r.id); if (i > -1) KH[i] = r; else KH.push(r); });
    };
    window.savePembelajaran = async function (r) {
        var baris = { santri_id: ID.santri[r.nis], tanggal: r.tgl, jenis_setoran_id: ID.jns.id[r.jenis], surah_id: r.surah, ayat_awal: r.a1, ayat_akhir: r.a2, juz: r.juz, status_setoran_id: ID.sts.id[r.status], catatan: r.catatan || null };
        if (ID.as[r.niy]) baris.asatidz_id = ID.as[r.niy];
        var h = await DB.q(r.id ? sb.from('setoran').update(baris).eq('id', r.id).select('id') : sb.from('setoran').insert(baris).select('id')).catch(lapor);
        if (!h.length) lapor(new Error('Catatan tidak bisa diubah.'));
        r.catatan = bersih(r.catatan);
        var i = PB.map(function (x) { return x.id; }).indexOf(r.id);
        if (i > -1) PB[i] = r; else { r.id = h[0].id; PB.push(r); }
    };
    window.deletePembelajaran = async function (id) {
        var h = await DB.q(sb.from('setoran').delete().eq('id', id).select('id')).catch(lapor);
        if (!h.length) lapor(new Error('Hanya administrator yang dapat menghapus catatan.'));
        PB = PB.filter(function (x) { return x.id !== id; });
    };

    window.M = {
        /* peran: 'admin' | 'asatidz' | 'wali'. Memuat data lalu menjalankan kode halaman. */
        mulai: function (peran, jalankan) {
            role = peran;
            if (window.fillIcons) fillIcons();
            var siap = peran === 'admin' ? DB.siap() : Portal.mulai();
            siap.then(async function (p) {
                await muat();
                window.$ = $;
                window.esc = function (s) { return DB.esc(s); };
                window.pager = window.pager || function (el, page, pages) {
                    var b = '<button ' + (page === 1 ? 'disabled' : '') + ' data-p="' + (page - 1) + '">&lsaquo; Sebelumnya</button>';
                    for (var i = 1; i <= pages; i++) b += '<button class="' + (i === page ? 'on' : '') + '" data-p="' + i + '">' + i + '</button>';
                    el.innerHTML = b + '<button ' + (page === pages ? 'disabled' : '') + ' data-p="' + (page + 1) + '">Selanjutnya &rsaquo;</button>';
                };
                window.nmS = function (nis) { return (santriByNis(nis) || { nama: nis }).nama; };
                window.setoranText = function (r) { return 'Surah ' + surahNama(r.surah) + ' • Ayat ' + r.a1 + '-' + r.a2; };
                function baru(a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.id - a.id; }
                if (peran === 'asatidz') {
                    var me = ASATIDZ.filter(function (a) { return a.id === p.saya.id; })[0];
                    window.ME = { niy: me.niy, nama: me.nama, halaqah: me.halaqah || 'Belum ada halaqah' };
                    window.MY = SANTRI.filter(function (s) { return s.status === 'Aktif'; });
                    window.MYNIS = MY.map(function (s) { return s.nis; });
                    window.mySetoran = function () { return PB.filter(function (r) { return MYNIS.indexOf(r.nis) > -1; }).sort(baru); };
                }
                if (peran === 'wali') {
                    window.S = SANTRI[0]; window.ME = { nis: S.nis }; window.AS = ASATIDZ[0] || null;
                    window.myKh = function () { return KH.slice(); };
                    window.myPb = function () { return PB.slice().sort(baru); };
                }
                jalankan(p);
            }).catch(function (er) {
                var d = document.createElement('div'); d.className = 'callout fail'; d.style.marginBottom = '16px';
                d.textContent = 'Gagal memuat data: ' + er.message; ($('app') || document.body).prepend(d);
            });
        }
    };
})();
