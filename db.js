/* Pembantu halaman admin yang sudah memakai Supabase. Muat SESUDAH supabase-config.js. */
(function () {
    function keLogin() {
        try { localStorage.removeItem('adminSesi'); } catch (e) { }
        location.replace('admin-login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search));
    }
    window.DB = {
        /* Pastikan sesi Supabase masih ada; bila tidak, kembali ke login. */
        siap: async function () {
            if (!window.sb) throw new Error('Tidak bisa memuat library Supabase. Periksa koneksi internet.');
            var r = await sb.auth.getSession();
            if (!r.data.session) { keLogin(); return new Promise(function () { }); }
        },
        /* Jalankan query; lempar pesan yang bisa dibaca bila gagal. */
        q: async function (query) {
            var r = await query;
            if (r.error) throw new Error(r.error.code === '23505' ? 'Nama sudah dipakai.' : r.error.message);
            return r.data;
        },
        esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); },
        inisial: function (n) { return String(n || '?').split(' ').slice(0, 2).map(function (x) { return x[0] || ''; }).join('').toUpperCase(); },
        tgl: function (iso) { return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }); }
    };

    /* Panggil Edge Function kelola-akun. */
    DB.akun = async function (isi) {
        var r = await sb.functions.invoke('kelola-akun', { body: isi });
        if (r.error) throw new Error('Edge Function "kelola-akun" tidak bisa dihubungi. Pastikan sudah di-deploy di Supabase.');
        if (r.data.error) throw new Error(r.data.error);
        return r.data;
    };

    /* Kotak informasi akun + tombol kirim WhatsApp. */
    DB.tampilAkun = function (cfg) {
        var wali = cfg.role === 'wali', label = wali ? 'NIS' : 'Email';
        var url = new URL('index.html?login=' + (wali ? 'wali' : 'ustadz'), location.href).href;
        var pesan = "Assalamu'alaikum " + cfg.nama + ",\n\nAkun " + (wali ? 'Wali Santri' + (cfg.santri ? ' untuk ananda ' + cfg.santri : '') : 'Asatidz') +
            " di Web Monitoring Pondok Pesantren Darul Barokah Al-Quds sudah dibuat.\n\n" + label + ": " + cfg.id + "\nKata sandi sementara: " + cfg.sandi +
            "\nMasuk di: " + url + "\n\nSetelah masuk, Anda wajib mengganti kata sandi. Mohon jangan teruskan pesan ini kepada orang lain.";
        var d = document.createElement('div');
        d.id = 'akunModal'; d.className = 'akm'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'akmJudul');
        d.innerHTML = '<div class="akm-box"><div class="akm-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></div>' +
            '<h3 id="akmJudul">Akun siap dikirim</h3><p class="akm-sub" data-k="nama"></p>' +
            '<dl><div><dt>' + label + '</dt><dd data-k="id"></dd></div><div><dt>Kata sandi sementara</dt><dd class="sandi" data-k="sandi"></dd></div><div><dt>Nomor WhatsApp tujuan</dt><dd data-k="wa"></dd></div></dl>' +
            '<p class="akm-note">Kata sandi hanya ditampilkan sekali. Kirim atau salin sebelum menutup.</p>' +
            '<a class="btn akm-wa" data-k="kirim" target="_blank" rel="noopener">Kirim ke WhatsApp</a>' +
            '<div class="akm-row"><button type="button" class="btn outline" data-k="salin">Salin Pesan</button><button type="button" class="akm-link" data-k="tutup">Selesai</button></div></div>';
        var q = function (k) { return d.querySelector('[data-k="' + k + '"]'); };
        q('nama').textContent = cfg.nama + (wali ? (cfg.santri ? ' \u2022 wali dari ' + cfg.santri : '') : ' \u2022 Asatidz'); q('id').textContent = cfg.id; q('sandi').textContent = cfg.sandi; q('wa').textContent = cfg.wa || '-';
        q('kirim').href = 'https://wa.me/' + String(cfg.wa || '').replace(/\D/g, '').replace(/^0/, '62') + '?text=' + encodeURIComponent(pesan);
        q('salin').onclick = function () { if (navigator.clipboard) navigator.clipboard.writeText(pesan).then(function () { q('salin').textContent = 'Tersalin'; }); };
        q('tutup').onclick = function () { d.remove(); if (cfg.selesai) cfg.selesai(); };
        document.body.appendChild(d);
    };
})();

/* Aksesibilitas: kolom tanpa label diberi nama, tombol Esc menutup dialog, dan fokus pindah ke dalam dialog yang terbuka. */
(function () {
    var timer;
    function beriNama() {
        document.querySelectorAll('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),select,textarea').forEach(function (e) {
            if (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || (e.labels && e.labels.length)) return;
            var n = e.getAttribute('placeholder') || e.getAttribute('title') || (e.options && e.options[0] && e.options[0].text);
            if (n) e.setAttribute('aria-label', n.replace(/\.{3}$/, ''));
        });
    }
    function fokusDialog(m) {
        setTimeout(function () {
            var f = m.querySelector('input:not([type=hidden]),select,textarea,button,a[href]');
            if (f && !m.contains(document.activeElement)) f.focus();
        }, 60);
    }
    document.addEventListener('DOMContentLoaded', function () {
        beriNama();
        new MutationObserver(function (list) {
            clearTimeout(timer); timer = setTimeout(beriNama, 150);
            list.forEach(function (r) { if (r.type === 'attributes' && r.target.classList && r.target.classList.contains('modal') && r.target.classList.contains('open')) fokusDialog(r.target); });
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    });
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        var m = document.querySelector('.modal.open:not([data-wajib])');
        if (m) { m.classList.remove('open'); e.preventDefault(); }
    });
})();
