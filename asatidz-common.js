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

/* Kata sandi sementara dari admin WAJIB diganti dulu. [BACKEND] cek juga di server. */
(function () {
    var t = {}; try { t = JSON.parse(localStorage.getItem('sandiSementara') || '{}'); } catch (e) { }
    if (t['asatidz:' + ME.niy] && !/-profil\.html/.test(location.pathname)) location.replace('asatidz-profil.html');
})();

/* Pengingat keamanan: selama kata sandi awal belum diganti, tampilkan ajakan di semua halaman (kecuali Profil). Bisa ditutup untuk sesi ini. */
(function () {
    var o = {}; try { o = JSON.parse(localStorage.getItem('passOverride') || '{}'); } catch (e) { }
    var kunci = 'asatidz:' + (ME.niy), app = document.getElementById('app');
    if (!app || o[kunci] || /-profil\.html/.test(location.pathname)) return;
    try { if (sessionStorage.getItem('sandiNanti')) return; } catch (e) { }
    var d = document.createElement('div'); d.className = 'callout warn'; d.style.cssText = 'margin-bottom:16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
    d.innerHTML = '<span style="flex:1;min-width:200px"><b>Keamanan akun:</b> Anda masih memakai kata sandi awal. <a href="asatidz-profil.html" style="font-weight:700;text-decoration:underline">Ganti kata sandi sekarang</a>.</span><button type="button" class="btn outline sm" style="height:32px">Nanti</button>';
    d.querySelector('button').onclick = function () { try { sessionStorage.setItem('sandiNanti', '1'); } catch (e) { } d.remove(); };
    app.insertBefore(d, app.firstChild);
})();