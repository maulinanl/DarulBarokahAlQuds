/* Form "Hafalan Awal": hafalan yang sudah dimiliki santri sebelum web dipakai.
   Dipakai admin (detail santri) dan asatidz (santri binaan). Butuh monitoring-data.js dan db.js. */
(function () {
    function isi(html) { var t = document.createElement('div'); t.innerHTML = html; return t.firstChild; }
    function pilihanSurah(n) {
        return '<option value="">Pilih surah</option>' + SURAH.map(function (s, i) { return '<option value="' + (i + 1) + '"' + (n === i + 1 ? ' selected' : '') + '>' + (i + 1) + '. ' + s[0] + ' (' + s[1] + ' ayat)</option>'; }).join('');
    }
    window.editorHafalanAwal = async function (santriId, nama) {
        var lama;
        try { lama = await DB.q(sb.from('hafalan_awal').select('surah_id,ayat_awal,ayat_akhir').eq('santri_id', santriId)); }
        catch (er) { return alert('Gagal memuat hafalan awal: ' + er.message); }
        var rentang = gabungRentang(lama.map(function (r) { return [r.surah_id, r.ayat_awal, r.ayat_akhir]; }));
        function tercakup(p) { return rentang.some(function (r) { return r[0] === p[0] && r[1] <= p[1] && r[2] >= p[2]; }); }
        var penuh = []; for (var j = 1; j <= 30; j++) if (bagianJuz(j).every(tercakup)) penuh.push(j);
        /* Sisanya (di luar juz yang sudah penuh) ditampilkan sebagai baris per surah. */
        var sisa = rentang;
        penuh.forEach(function (j) {
            bagianJuz(j).forEach(function (p) {
                var baru = [];
                sisa.forEach(function (r) {
                    if (r[0] !== p[0] || r[2] < p[1] || r[1] > p[2]) return baru.push(r);
                    if (r[1] < p[1]) baru.push([r[0], r[1], p[1] - 1]);
                    if (r[2] > p[2]) baru.push([r[0], p[2] + 1, r[2]]);
                });
                sisa = baru;
            });
        });
        var cek = ''; for (var k = 1; k <= 30; k++) cek += '<label style="display:flex;gap:6px;align-items:center;font-size:12.5px"><input type="checkbox" value="' + k + '"' + (penuh.indexOf(k) > -1 ? ' checked' : '') + '> Juz ' + k + '</label>';
        var m = isi('<div style="position:fixed;inset:0;z-index:300;background:rgba(10,30,22,.5);display:flex;align-items:center;justify-content:center;padding:16px">' +
            '<form class="card" novalidate role="dialog" aria-modal="true" aria-label="Hafalan Awal" style="width:100%;max-width:560px;max-height:90vh;overflow:auto">' +
            '<h3 class="t">Hafalan Awal</h3><p style="font-size:12.5px;margin:4px 0 14px">' + DB.esc(nama) + ': hafalan yang sudah dimiliki sebelum dicatat di web ini. Setoran baru tidak perlu dimasukkan di sini.</p>' +
            '<b style="font-size:13px">1. Juz yang sudah selesai</b><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:8px;margin:8px 0 16px">' + cek + '</div>' +
            '<b style="font-size:13px">2. Hafalan di luar juz di atas</b><p style="font-size:12px;margin:4px 0 8px">Misalnya sedang di tengah surah: pilih surahnya, isi dari ayat berapa sampai berapa.</p><div data-baris></div>' +
            '<button type="button" class="btn sm2 outline" data-tambah>Tambah surah</button><p class="err" data-salah style="margin-top:10px"></p>' +
            '<div class="form-actions" style="margin-top:12px"><button type="button" class="btn outline" data-batal>Batal</button><button type="submit" class="btn">Simpan</button></div></form></div>');
        var wadah = m.querySelector('[data-baris]'), salah = m.querySelector('[data-salah]');
        function baris(r) {
            var b = isi('<div data-r style="display:grid;grid-template-columns:minmax(0,1fr) 64px 64px auto;gap:6px;margin-bottom:8px">' +
                '<select class="input plain" aria-label="Surah">' + pilihanSurah(r && r[0]) + '</select>' +
                '<input class="input plain" type="number" min="1" placeholder="Dari" aria-label="Dari ayat" value="' + (r ? r[1] : '') + '">' +
                '<input class="input plain" type="number" min="1" placeholder="Sampai" aria-label="Sampai ayat" value="' + (r ? r[2] : '') + '">' +
                '<button type="button" class="btn sm2 outline" aria-label="Hapus baris">&times;</button></div>');
            b.querySelector('button').onclick = function () { b.remove(); };
            wadah.appendChild(b);
        }
        sisa.forEach(baris);
        m.querySelector('[data-tambah]').onclick = function () { baris(); };
        m.querySelector('[data-batal]').onclick = function () { m.remove(); };
        m.querySelector('form').onsubmit = function (e) {
            e.preventDefault(); salah.textContent = '';
            var data = [];
            m.querySelectorAll('input[type=checkbox]:checked').forEach(function (c) { data = data.concat(bagianJuz(+c.value)); });
            var rs = wadah.querySelectorAll('[data-r]');
            for (var i = 0; i < rs.length; i++) {
                var s = +rs[i].querySelector('select').value, n = rs[i].querySelectorAll('input'), a = +n[0].value, z = +n[1].value;
                if (!s || !(a >= 1) || !(z >= a) || z % 1 || a % 1) { salah.textContent = 'Baris ' + (i + 1) + ': pilih surah, lalu isi ayat dengan benar (sampai tidak boleh lebih kecil dari dari).'; return; }
                if (z > SURAH[s - 1][1]) { salah.textContent = 'Surah ' + SURAH[s - 1][0] + ' hanya memiliki ' + SURAH[s - 1][1] + ' ayat.'; return; }
                data.push([s, a, z]);
            }
            var tombol = m.querySelector('[type=submit]'); tombol.disabled = true;
            DB.q(sb.rpc('simpan_hafalan_awal', { p_santri: santriId, p_data: gabungRentang(data).map(function (r) { return { surah: r[0], a1: r[1], a2: r[2] }; }) }))
                .then(function () { location.reload(); })
                .catch(function (er) { salah.textContent = 'Gagal menyimpan: ' + er.message; tombol.disabled = false; });
        };
        document.body.appendChild(m);
    };
})();
