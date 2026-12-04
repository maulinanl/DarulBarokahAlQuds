/* Pembantu halaman Profil (asatidz & wali): ganti kata sandi + ubah nomor WhatsApp.
   Butuh auth.js. [BACKEND] kedua fungsi ini diganti pemanggilan API. */
function initProfil(cfg) {
    var $ = function (i) { return document.getElementById(i); };
    function pesan(el, ok, teks) { el.innerHTML = '<div class="callout ' + (ok ? 'ok' : 'fail') + '">' + teks + '</div>'; }
    $('tampil').onchange = function () { ['lama', 'baru', 'ulang'].forEach(function (i) { $(i).type = $('tampil').checked ? 'text' : 'password'; }); };
    $('pwForm').onsubmit = function (e) {
        e.preventDefault(); var m = $('pwMsg');
        if (!$('lama').value || !$('baru').value || !$('ulang').value) return pesan(m, false, 'Semua kolom kata sandi wajib diisi.');
        if ($('baru').value !== $('ulang').value) return pesan(m, false, 'Ulangi kata sandi baru tidak sama.');
        var r = Auth.gantiPassword(cfg.role, cfg.id, $('lama').value, $('baru').value);
        if (!r.ok) return pesan(m, false, r.pesan);
        $('lama').value = $('baru').value = $('ulang').value = ''; if ($('wajib')) $('wajib').innerHTML = ''; pesan(m, true, 'Kata sandi berhasil diganti. Gunakan kata sandi baru saat masuk berikutnya.'); toast('Kata sandi diganti');
    };
    var KEY = 'kontakOverride', ov = {}; try { ov = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { }
    var kk = cfg.role + ':' + cfg.id; $('wa').value = ov[kk] || cfg.wa || '';
    var kunci = cfg.role + ':' + cfg.id, sementara = {}; try { sementara = JSON.parse(localStorage.getItem('sandiSementara') || '{}'); } catch (e) { }
    if (sementara[kunci] && $('wajib')) pesan($('wajib'), false, 'Anda masih memakai kata sandi sementara. Ganti dulu untuk membuka halaman lain.');
    $('waForm').onsubmit = function (e) {
        e.preventDefault(); var v = $('wa').value.replace(/[\s-]/g, ''), m = $('waMsg');
        if (!/^(\+62|62|0)8\d{8,12}$/.test(v)) return pesan(m, false, 'Nomor WhatsApp tidak valid. Contoh: 081234567890.');
        var salah = cfg.periksa && cfg.periksa(); if (salah) return pesan(m, false, salah);
        if (cfg.simpan) cfg.simpan($('wa').value.trim());
        ov[kk] = $('wa').value.trim(); try { localStorage.setItem(KEY, JSON.stringify(ov)); } catch (er) { }
        var t = cfg.simpan ? 'Profil disimpan' : 'Nomor WhatsApp disimpan'; pesan(m, true, t + '.'); toast(t);
    };
}