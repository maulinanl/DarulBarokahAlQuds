/* Sambungan ke Supabase. Publishable key aman ditaruh di web karena data dijaga RLS.
   JANGAN PERNAH menaruh secret / service_role key di file mana pun di sini.
   Harus dimuat SESUDAH library supabase-js. */
(function () {
    var URL_PROYEK = 'https://jipvuiqbdxxlavmqqbbd.supabase.co';
    var KUNCI = 'sb_publishable_nSjuygaeL1TvC2J3HfqBvg_zoI9tgyN';
    if (window.supabase && window.supabase.createClient) window.sb = window.supabase.createClient(URL_PROYEK, KUNCI);
})();
