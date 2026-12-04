/* Pembantu bersama halaman portal Wali Santri. Dimuat setelah data.
   Bila akun wali tidak ditemukan atau tidak aktif, sesi dihapus dan pengguna kembali ke login. */
var $ = function (i) { return document.getElementById(i); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function pager(el, page, pages) {
    var b = '<button ' + (page === 1 ? 'disabled' : '') + ' data-p="' + (page - 1) + '">&lsaquo; Sebelumnya</button>';
    for (var i = 1; i <= pages; i++) b += '<button class="' + (i === page ? 'on' : '') + '" data-p="' + i + '">' + i + '</button>';
    el.innerHTML = b + '<button ' + (page === pages ? 'disabled' : '') + ' data-p="' + (page + 1) + '">Selanjutnya &rsaquo;</button>';
}
(function () {
    var w = Wali.wali();
    if (!w || w.status !== 'Aktif' || !santriByNis(w.nis)) { try { localStorage.removeItem('waliSesi'); } catch (e) { } location.replace('index.html?login=wali'); }
})();
var ME = Wali.wali(), S = santriByNis(ME.nis), AS = asatidzByHalaqah(S.halaqah), NAMA = S.nama.split(' ')[0];
function myKh() { return getKehadiran().filter(function (r) { return r.nis === ME.nis; }); }
function myPb() { return getPembelajaran().filter(function (r) { return r.nis === ME.nis; }).sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.id - a.id; }); }
function setoranText(r) { return 'Surah ' + surahNama(r.surah) + ' \u2022 Ayat ' + r.a1 + '-' + r.a2; }
function terbit() { return getPengumuman().filter(function (p) { return p.status === 'Terbit'; }).sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.id - a.id; }); }

/* Kata sandi sementara dari admin WAJIB diganti dulu. [BACKEND] cek juga di server. */
(function () {
    var t = {}; try { t = JSON.parse(localStorage.getItem('sandiSementara') || '{}'); } catch (e) { }
    if (t['wali:' + ME.nis] && !/-profil\.html/.test(location.pathname)) location.replace('wali-profil.html');
})();

/* Pengingat keamanan: selama kata sandi awal belum diganti, tampilkan ajakan di semua halaman (kecuali Profil). Bisa ditutup untuk sesi ini. */
(function () {
    var o = {}; try { o = JSON.parse(localStorage.getItem('passOverride') || '{}'); } catch (e) { }
    var kunci = 'wali:' + (ME.nis), app = document.getElementById('app');
    if (!app || o[kunci] || /-profil\.html/.test(location.pathname)) return;
    try { if (sessionStorage.getItem('sandiNanti')) return; } catch (e) { }
    var d = document.createElement('div'); d.className = 'callout warn'; d.style.cssText = 'margin-bottom:16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
    d.innerHTML = '<span style="flex:1;min-width:200px"><b>Keamanan akun:</b> Anda masih memakai kata sandi awal. <a href="wali-profil.html" style="font-weight:700;text-decoration:underline">Ganti kata sandi sekarang</a>.</span><button type="button" class="btn outline sm" style="height:32px">Nanti</button>';
    d.querySelector('button').onclick = function () { try { sessionStorage.setItem('sandiNanti', '1'); } catch (e) { } d.remove(); };
    app.insertBefore(d, app.firstChild);
})();