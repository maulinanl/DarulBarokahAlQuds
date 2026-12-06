/* Bagian bersama halaman Data Santri (tersambung Supabase). Butuh supabase-config.js dan db.js. */
(function () {
    var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    var $ = function (i) { return document.getElementById(i); };
    var SD = window.SD = {};
    SD.PILIH = '*, kamar(nama), halaqah(id,nama,asatidz(nama)), ref_status_santri(kode,nama), ref_jenis_kelamin(kode), ref_kelas(kode), ref_hubungan_wali(nama)';
    SD.chip = function (s) { var k = s.ref_status_santri.kode; return '<span class="chip st' + (k === 'aktif' ? '' : ' off') + '">' + s.ref_status_santri.nama + '</span>'; };
    SD.tglPanjang = function (t) { var p = String(t).slice(0, 10).split('-'); return +p[2] + ' ' + BLN[+p[1] - 1] + ' ' + p[0]; };
    SD.pengampu = function (h) { return h ? (h.asatidz ? h.asatidz.nama : h.nama + ' (belum ada pengampu)') : '-'; };
    SD.ambil = function () {
        var nis = new URLSearchParams(location.search).get('nis') || '';
        return DB.q(sb.from('santri').select(SD.PILIH).eq('nis', nis).maybeSingle()).then(function (s) { if (!s) throw new Error('Santri tidak ditemukan.'); return s; });
    };
    SD.kartu = function (s) {
        $('ini').textContent = DB.inisial(s.nama); $('pnama').textContent = s.nama; $('pst').innerHTML = SD.chip(s).replace('chip st', 'chip st small');
        $('pnis').textContent = 'NIS: ' + s.nis; $('pdaftar').textContent = 'Terdaftar sejak ' + SD.tglPanjang(s.tanggal_daftar);
        $('pkamar').textContent = s.kamar ? s.kamar.nama : 'Belum ada kamar'; $('phalaqah').textContent = s.halaqah ? s.halaqah.nama : '-';
    };
    SD.galat = function (m) {
        var x = $('galat');
        if (!x) { x = document.createElement('div'); x.id = 'galat'; x.className = 'callout fail'; x.style.margin = '12px 0'; var f = document.querySelector('#f .form-actions'); if (f) (f.closest('.form-foot') || f).before(x); else $('app').prepend(x); }
        x.textContent = m; x.hidden = !m;
    };

    /* Form tambah (tanpa argumen santri) dan edit. */
    SD.form = async function (edit) {
        var f = $('f'), tombol = f.querySelector('[type=submit]'), s = null, wali = null;
        tombol.disabled = true;
        await DB.siap();
        var d = await Promise.all([
            DB.q(sb.from('ref_jenis_kelamin').select('id,kode')), DB.q(sb.from('ref_status_santri').select('id,kode')),
            DB.q(sb.from('ref_kelas').select('id,kode').order('urutan')), DB.q(sb.from('ref_hubungan_wali').select('id,nama').order('urutan')),
            DB.q(sb.from('kamar').select('*').order('nama')), DB.q(sb.from('halaqah').select('id,nama,aktif,asatidz(nama)').order('nama')),
            DB.q(sb.from('santri').select('id,kamar_id,halaqah_id,ref_status_santri(kode)'))
        ]);
        var JK = {}, STS = {}, KAMARS = d[4], HQ = d[5], SEMUA = d[6];
        d[0].forEach(function (r) { JK[r.kode] = r.id; }); d[1].forEach(function (r) { STS[r.kode] = r.id; });
        if (edit) s = await SD.ambil();
        $('status').innerHTML = '<option value="aktif">Aktif</option><option value="tidak_aktif">Tidak Aktif</option><option value="mutasi">Mutasi</option><option value="lulus">Lulus</option>';
        $('kelas').innerHTML = '<option value="">Pilih kelas</option>' + d[2].map(function (r) { return '<option value="' + r.id + '">Kelas ' + r.kode + '</option>'; }).join('');
        $('hub').innerHTML = '<option value="">Pilih hubungan</option>' + d[3].map(function (r) { return '<option value="' + r.id + '">' + DB.esc(r.nama) + '</option>'; }).join('');
        function aktif(r) { return r.ref_status_santri.kode === 'aktif' && (!s || r.id !== s.id); }
        $('halaqah').innerHTML = '<option value="">Pilih halaqah...</option>' + HQ.filter(function (h) { return h.aktif || (s && s.halaqah_id === h.id); }).map(function (h) {
            var n = SEMUA.filter(function (r) { return aktif(r) && r.halaqah_id === h.id; }).length;
            return '<option value="' + h.id + '">' + DB.esc(h.nama + ' — ' + (h.asatidz ? h.asatidz.nama : 'belum ada pengampu')) + ' (' + n + ' santri)</option>';
        }).join('');
        function isiKamar() {
            var jk = JK[$('jk').value], cur = $('kamar').value;
            var ls = KAMARS.filter(function (k) { return k.jenis_kelamin_id === jk && (k.aktif || (s && s.kamar_id === k.id)); });
            $('kamar').innerHTML = '<option value="">' + (!jk ? 'Pilih jenis kelamin dulu' : ls.length ? 'Pilih kamar' : 'Belum ada kamar. Tambahkan di Kelola Kamar') + '</option>' + ls.map(function (k) {
                var n = SEMUA.filter(function (r) { return aktif(r) && r.kamar_id === k.id; }).length;
                return '<option value="' + k.id + '"' + (n >= k.kapasitas ? ' disabled' : '') + '>' + DB.esc(k.nama) + ' (' + n + '/' + k.kapasitas + (n >= k.kapasitas ? ', penuh' : '') + ')</option>';
            }).join('');
            $('kamar').value = cur;
        }
        $('jk').addEventListener('change', isiKamar);
        if (s) {
            SD.kartu(s);
            var isi = { nis: s.nis, nama: s.nama, jk: s.ref_jenis_kelamin.kode, tempat: s.tempat_lahir, lahir: s.tanggal_lahir, alamat: s.alamat, status: s.ref_status_santri.kode, kelas: s.kelas_id, halaqah: s.halaqah_id, wali: s.wali_nama, hub: s.wali_hubungan_id, wa: s.wali_no_wa };
            Object.keys(isi).forEach(function (k) { $(k).value = isi[k]; });
            isiKamar(); $('kamar').value = s.kamar_id || '';
            $('upd').textContent = 'Terakhir diperbarui: ' + DB.tgl(s.diubah_pada);
            $('halaqah').addEventListener('change', function () { $('alasanBox').style.display = this.value && +this.value !== s.halaqah_id ? '' : 'none'; });
        } else isiKamar();
        $('lahir').max = new Date().toLocaleDateString('en-CA');
        tombol.disabled = false;

        function val() {
            var ok = true;
            f.querySelectorAll('.err').forEach(function (e) { e.remove(); }); f.querySelectorAll('.input.bad').forEach(function (e) { e.classList.remove('bad'); });
            function bad(id, m) { var el = $(id); el.classList.add('bad'); var p = document.createElement('p'); p.className = 'err'; p.textContent = m; (el.closest('.field') || el).after(p); ok = false; }
            if (!/^\d{7}$/.test($('nis').value.trim())) bad('nis', 'NIS harus 7 digit: tahun (4 digit) + nomor urut (3 digit).');
            [['nama', 'Nama lengkap wajib diisi.'], ['jk', 'Pilih jenis kelamin.'], ['tempat', 'Tempat lahir wajib diisi.'], ['lahir', 'Tanggal lahir wajib diisi.'], ['alamat', 'Alamat domisili wajib diisi.'], ['kelas', 'Pilih kelas.'], ['halaqah', 'Pilih halaqah.'], ['wali', 'Nama orang tua / wali wajib diisi.'], ['hub', 'Pilih hubungan keluarga.']].forEach(function (x) { if (!$(x[0]).value.trim()) bad(x[0], x[1]); });
            if ($('lahir').value && $('lahir').value >= $('lahir').max) bad('lahir', 'Tanggal lahir harus sebelum hari ini.');
            if ($('status').value === 'aktif' && !$('kamar').value) bad('kamar', 'Pilih kamar.');
            if (!/^08[\d-]{8,13}$/.test($('wa').value.trim())) bad('wa', 'Nomor WhatsApp wajib diisi (awali dengan 08).');
            return ok;
        }

        f.onsubmit = async function (e) {
            e.preventDefault(); if (!val()) return;
            tombol.disabled = true; SD.galat('');
            var v = function (i) { return $(i).value.trim(); };
            var data = {
                nama: v('nama'), jenis_kelamin_id: JK[v('jk')], tempat_lahir: v('tempat'), tanggal_lahir: v('lahir'), alamat: v('alamat'),
                status_santri_id: STS[v('status')], kelas_id: +v('kelas'), kamar_id: v('kamar') ? +v('kamar') : null,
                wali_nama: v('wali'), wali_hubungan_id: +v('hub'), wali_no_wa: v('wa')
            };
            try {
                if (s) {
                    await DB.q(sb.from('santri').update(data).eq('id', s.id));
                    if (+v('halaqah') !== s.halaqah_id) await DB.q(sb.rpc('pindah_halaqah', { p_santri: s.id, p_halaqah: +v('halaqah'), p_alasan: v('alasan') }));
                    toast('Perubahan data santri disimpan');
                    setTimeout(function () { location.href = 'data-santri.html'; }, 900); return;
                }
                data.nis = v('nis'); data.halaqah_id = +v('halaqah');
                var ada = await DB.q(sb.from('santri').select('id').eq('nis', data.nis).maybeSingle());
                if (ada) throw new Error('NIS ' + data.nis + ' sudah terdaftar.');
                var baru = await DB.q(sb.from('santri').insert(data).select('id').single());
                /* 1 santri = 1 akun wali, dibuat otomatis. */
                try {
                    var r = await DB.akun({ aksi: 'buat_wali', santri_id: baru.id, nama: data.wali_nama, hubungan_id: data.wali_hubungan_id, no_wa: data.wali_no_wa, email: '', status: 'aktif' });
                    toast('Data santri dan akun wali dibuat');
                    DB.tampilAkun({ role: 'wali', nama: data.wali_nama, id: data.nis, sandi: r.sandi, wa: data.wali_no_wa, santri: data.nama, selesai: function () { location.href = 'data-santri.html'; } });
                } catch (er) {
                    alert('Data santri SUDAH tersimpan, tetapi akun wali gagal dibuat:\n' + er.message + '\n\nBuat akunnya lewat tombol "Buat Akun Wali" di detail santri.');
                    location.href = 'data-santri-detail.html?nis=' + data.nis;
                }
            } catch (er) { SD.galat(er.message); tombol.disabled = false; }
        };
    };
})();
