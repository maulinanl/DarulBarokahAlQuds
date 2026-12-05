/* Format dan status Pembayaran SPP. Baca/simpan data ada di pembayaran-supabase.js. */
(function () {
    var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    window.METODE = []; // diisi dari tabel ref_metode_bayar
    /* Isi sesuai rekening pondok; tampil di cetak tagihan */
    window.REKENING = { bank: '[Nama Bank]', no: '[Nomor Rekening]', an: 'Pondok Pesantren Darul Barokah Al-Quds' };
    window.rupiah = function (n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); };
    window.bulanLabel = function (ym) { var p = ym.split('-'); return BLN[+p[1] - 1] + ' ' + p[0]; };
    window.bulanIni = function () { return todayIso().slice(0, 7); };
    window.noKuitansi = function (r) { return 'KW/' + r.tglBayar.slice(0, 4) + '/' + String(r.id).padStart(4, '0'); };
    window.terbilang = function (n) {
        var s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
        function t(n) {
            n = Math.floor(n);
            if (n < 12) return s[n]; if (n < 20) return t(n - 10) + ' belas';
            if (n < 100) return t(n / 10) + ' puluh' + (n % 10 ? ' ' + t(n % 10) : '');
            if (n < 200) return 'seratus' + (n > 100 ? ' ' + t(n - 100) : '');
            if (n < 1000) return t(n / 100) + ' ratus' + (n % 100 ? ' ' + t(n % 100) : '');
            if (n < 2000) return 'seribu' + (n > 1000 ? ' ' + t(n - 1000) : '');
            if (n < 1e6) return t(n / 1000) + ' ribu' + (n % 1000 ? ' ' + t(n % 1000) : '');
            if (n < 1e9) return t(n / 1e6) + ' juta' + (n % 1e6 ? ' ' + t(n % 1e6) : '');
            return t(n / 1e9) + ' miliar' + (n % 1e9 ? ' ' + t(n % 1e9) : '');
        }
        return n ? t(n) : 'nol';
    };
    window.statusBayar = function (r) { return r.status === 'Lunas' ? 'Lunas' : (r.bulan < bulanIni() ? 'Menunggak' : 'Belum Bayar'); };
    window.bayarChip = function (st) { return '<span class="chip st' + (st === 'Menunggak' ? ' off' : st === 'Belum Bayar' ? ' wait' : '') + '">' + st + '</span>'; };
    /* Ringkasan satu santri: semua tagihan, yang belum lunas, dan status keseluruhan */
    window.rekapSantri = function (nis) {
        var all = getPembayaran().filter(function (r) { return r.nis === nis; }).sort(function (a, b) { return a.bulan < b.bulan ? -1 : 1; });
        var unpaid = all.filter(function (r) { return r.status !== 'Lunas'; }), past = unpaid.filter(function (r) { return r.bulan < bulanIni(); });
        var total = unpaid.reduce(function (t, r) { return t + r.nominal; }, 0);
        return { all: all, unpaid: unpaid, past: past, total: total, status: past.length ? 'Menunggak' : unpaid.length ? 'Belum Bayar' : 'Lunas' };
    };
})();