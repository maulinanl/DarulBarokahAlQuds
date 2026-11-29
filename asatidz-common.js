/* Pembantu bersama halaman portal Asatidz. Dimuat setelah data (santri, akun, monitoring, pengumuman).
   Bila akun asatidz tidak ditemukan atau tidak aktif, sesi dihapus dan pengguna kembali ke login. */
var $ = function (i) { return document.getElementById(i); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function pager(el, page, pages) {
    var b = '<button ' + (page === 1 ? 'disabled' : '') + ' data-p="' + (page - 1) + '">&lsaquo; Sebelumnya</button>';
    for (var i = 1; i <= pages; i++) b += '<button class="' + (i === page ? 'on' : '') + '" data-p="' + i + '">' + i + '</button>';
    el.innerHTML = b + '<button ' + (page === pages ? 'disabled' : '') + ' data-p="' + (page + 1) + '">Selanjutnya &rsaquo;</button>';
}
(function () {
    var a = Me.asatidz();
    if (!a || a.status !== 'Aktif') { try { localStorage.removeItem('asatidzSesi'); } catch (e) { } location.replace('index.html?login=ustadz'); }
})();
var ME = Me.asatidz(), MY = Me.santri().slice().sort(function (a, b) { return a.nama.localeCompare(b.nama); }), MYNIS = MY.map(function (s) { return s.nis; });
function nmS(nis) { return (santriByNis(nis) || { nama: nis }).nama; }
function mySetoran() { return getPembelajaran().filter(function (r) { return MYNIS.indexOf(r.nis) > -1; }).sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.id - a.id; }); }
function setoranText(r) { return 'Surah ' + surahNama(r.surah) + ' \u2022 Ayat ' + r.a1 + '-' + r.a2; }