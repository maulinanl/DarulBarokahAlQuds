/* Label Pengumuman. Baca/simpan data ada di pengumuman-supabase.js. */
(function () {
    window.KATEGORI_PGM = []; // diisi dari tabel ref_kategori_pengumuman
    window.pgmChip = function (st) { return '<span class="chip st' + (st === 'Draft' ? ' wait' : '') + '">' + st + '</span>'; };
})();