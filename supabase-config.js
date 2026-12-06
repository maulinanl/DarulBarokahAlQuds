/* Sambungan ke Supabase. Publishable key aman ditaruh di web karena data dijaga RLS.
   JANGAN PERNAH menaruh secret / service_role key di file mana pun di sini.
   Harus dimuat SESUDAH library supabase-js. */
(function () {
    var URL_PROYEK = 'https://jipvuiqbdxxlavmqqbbd.supabase.co';
    var KUNCI = 'sb_publishable_nSjuygaeL1TvC2J3HfqBvg_zoI9tgyN';
    /* Pengaman XSS: karakter < > " pada semua teks dari database diganti padanan yang tampil mirip,
       sehingga isian pengguna tidak pernah dijalankan sebagai kode HTML. */
    function bersih(k, v) { return typeof v === 'string' ? v.replace(/</g, '\u2039').replace(/>/g, '\u203a').replace(/"/g, '\u201d') : v; }
    async function ambil(url, opsi) {
        var r = await fetch(url, opsi);
        if (String(url && url.url || url).indexOf('/rest/v1/') < 0 || !/json/.test(r.headers.get('content-type') || '')) return r;
        var teks = await r.text();
        if (teks) teks = JSON.stringify(JSON.parse(teks, bersih));
        return new Response(teks || null, { status: r.status, statusText: r.statusText, headers: r.headers });
    }
    if (window.supabase && window.supabase.createClient) window.sb = window.supabase.createClient(URL_PROYEK, KUNCI, { global: { fetch: ambil } });
})();
