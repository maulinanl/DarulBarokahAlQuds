/* Penjaga dan pembantu bersama portal Asatidz & Wali (Supabase). Dimuat sesudah dashboard.js dan db.js. */
(function () {
    var P = window.PORTAL;
    function keluar() {
        try { localStorage.removeItem(P.sesKey); } catch (e) { }
        location.replace(P.login);
        return new Promise(function () { });
    }
    /* Isi lonceng, dihitung dari data yang ada (RLS membatasi ke santri yang berhak). */
    async function notifikasi() {
        var kini = new Date(), hari = kini.toLocaleDateString('en-CA'), list = [];
        var batas = new Date(kini - 6 * 864e5).toLocaleDateString('en-CA');
        if (P.role === 'asatidz') {
            var d = await Promise.all([
                DB.q(sb.from('santri').select('id,ref_status_santri!inner(kode)').eq('ref_status_santri.kode', 'aktif')),
                DB.q(sb.from('ref_sesi').select('id,kode,jam_mulai')),
                DB.q(sb.from('kehadiran').select('santri_id,sesi_id').eq('tanggal', hari))
            ]);
            var jam = kini.toTimeString().slice(0, 5), aktif = {};
            d[0].forEach(function (x) { aktif[x.id] = 1; });
            d[1].forEach(function (sesi) {
                if (String(sesi.jam_mulai).slice(0, 5) > jam) return;
                var isi = d[2].filter(function (k) { return k.sesi_id === sesi.id && aktif[k.santri_id]; }).length, kurang = d[0].length - isi;
                if (kurang > 0) list.push({ k: 'kh:' + hari + ':' + sesi.kode, t: 'Kehadiran halaqah ' + sesi.kode + ' belum lengkap', s: kurang + ' santri belum dicatat hari ini', h: 'asatidz-kehadiran.html', ic: 'hadir' });
            });
        } else {
            var tg = await DB.q(sb.from('tagihan').select('id,periode,nominal').is('tanggal_bayar', null).order('periode'));
            tg.forEach(function (r) {
                var bln = new Date(r.periode + 'T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
                list.push({ k: 'tg:' + r.id, t: 'SPP ' + bln + ' belum dibayar', s: 'Rp ' + Number(r.nominal).toLocaleString('id-ID'), h: 'wali-pembayaran.html', ic: 'bayar' });
            });
        }
        var pg = await DB.q(sb.from('pengumuman').select('id,judul,tanggal,ref_status_pengumuman!inner(kode)').eq('ref_status_pengumuman.kode', 'terbit').gte('tanggal', batas).order('tanggal', { ascending: false }));
        pg.forEach(function (r) { list.push({ k: 'pg:' + r.id, t: 'Pengumuman baru', s: r.judul, h: P.role + '-pengumuman.html', ic: 'umum' }); });
        /* Kalau tabel notif_dibaca belum dibuat, lonceng tetap tampil (semua dianggap belum dibaca). */
        var sudah = list.length ? await sb.from('notif_dibaca').select('kunci').in('kunci', list.map(function (n) { return n.k; })) : { data: [] };
        window.setNotif(list, (sudah.data || []).map(function (x) { return x.kunci; }), function (keys) {
            return sb.from('notif_dibaca').upsert(keys.map(function (k) { return { kunci: k }; }), { onConflict: 'akun_id,kunci' })
                .then(function (h) { if (h.error) console.warn('Tanda dibaca gagal disimpan:', h.error.message); });
        });
    }
    window.Portal = {
        /* Periksa sesi, status akun, dan kewajiban ganti sandi. Mengembalikan { akunId, saya, sesi }. */
        mulai: async function () {
            if (!window.sb) throw new Error('Tidak bisa memuat library Supabase. Periksa koneksi internet.');
            var r = await sb.auth.getSession();
            if (!r.data.session) return keluar();
            var id = r.data.session.user.id;
            var a = await DB.q(sb.from('akun').select('wajib_ganti_sandi, ref_peran(kode), ref_status_akun(kode)').eq('id', id).maybeSingle());
            if (!a || a.ref_peran.kode !== P.role || a.ref_status_akun.kode !== 'aktif') { await sb.auth.signOut(); return keluar(); }
            if (a.wajib_ganti_sandi) { location.replace('ganti-sandi.html?peran=' + P.role); return new Promise(function () { }); }
            var saya = await DB.q(sb.from(P.role).select('*').eq('akun_id', id).single());
            notifikasi().catch(function (er) { console.warn('Notifikasi gagal dimuat:', er.message); });
            return { akunId: id, saya: saya, email: r.data.session.user.email };
        },
        /* Untuk halaman yang datanya belum tersambung. */
        belum: function () {
            var app = document.getElementById('app');
            var judul = (app.querySelector('h2') || {}).textContent || 'Halaman';
            app.innerHTML = '<div class="page-head"><div><h2></h2></div></div><div class="card"><p>Halaman ini belum tersambung ke database. Akan tersedia pada tahap berikutnya.</p></div>';
            app.querySelector('h2').textContent = judul;
        },
        galat: function (er) {
            var d = document.createElement('div'); d.className = 'callout fail'; d.style.marginBottom = '16px';
            d.textContent = 'Gagal memuat data: ' + er.message;
            document.getElementById('app').prepend(d);
        },
        /* Form ganti kata sandi dan nomor WhatsApp di halaman Profil. */
        profil: function (cfg) {
            var $ = function (i) { return document.getElementById(i); };
            function pesan(el, ok, teks) { el.innerHTML = '<div class="callout ' + (ok ? 'ok' : 'fail') + '"></div>'; el.firstChild.textContent = teks; }
            $('wa').value = cfg.wa || '';
            $('tampil').onchange = function () { ['lama', 'baru', 'ulang'].forEach(function (i) { $(i).type = $('tampil').checked ? 'text' : 'password'; }); };
            $('pwForm').onsubmit = async function (e) {
                e.preventDefault(); var m = $('pwMsg'), b = this.querySelector('[type=submit]');
                if (!$('lama').value || !$('baru').value || !$('ulang').value) return pesan(m, false, 'Semua kolom kata sandi wajib diisi.');
                if ($('baru').value !== $('ulang').value) return pesan(m, false, 'Ulangi kata sandi baru tidak sama.');
                b.disabled = true;
                var r = await Auth.gantiPassword(cfg.email, $('lama').value, $('baru').value);
                b.disabled = false;
                if (!r.ok) return pesan(m, false, r.pesan);
                $('lama').value = $('baru').value = $('ulang').value = ''; pesan(m, true, 'Kata sandi berhasil diganti.'); toast('Kata sandi diganti');
            };
            $('waForm').onsubmit = async function (e) {
                e.preventDefault(); var v = $('wa').value.trim(), m = $('waMsg');
                if (!/^(\+62|62|0)8\d{8,12}$/.test(v.replace(/[\s-]/g, ''))) return pesan(m, false, 'Nomor WhatsApp tidak valid. Contoh: 081234567890.');
                try {
                    if (cfg.simpan) await cfg.simpan(v); else await DB.q(sb.rpc('ubah_wa_saya', { p_no_wa: v }));
                    var t = cfg.simpan ? 'Profil disimpan' : 'Nomor WhatsApp disimpan'; pesan(m, true, t + '.'); toast(t);
                } catch (er) { pesan(m, false, er.message); }
            };
        },
        /* Kehadiran hari ini dan setoran terbaru di dashboard portal (RLS membatasi ke santri yang berhak). */
        ringkas: async function () {
            var $ = function (i) { return document.getElementById(i); };
            var kini = new Date(), iso = function (d) { return d.toLocaleDateString('en-CA'); };
            var d = await Promise.all([
                DB.q(sb.from('kehadiran').select('ref_sesi(kode,nama),ref_status_kehadiran(nama)').eq('tanggal', iso(kini))),
                DB.q(sb.from('setoran').select('tanggal,ayat_awal,ayat_akhir,santri(nama),ref_surah(nama),ref_jenis_setoran(nama),ref_status_setoran(nama)').order('tanggal', { ascending: false }).order('id', { ascending: false }).limit(200))
            ]);
            var kh = d[0], pb = d[1], minggu = iso(new Date(kini - 6 * 864e5)), bulan = iso(kini).slice(0, 7);
            function jml(ls, f) { return ls.filter(f).length; }
            var hadir = jml(kh, function (r) { return r.ref_status_kehadiran.nama === 'Hadir'; });
            if ($('sHadir')) $('sHadir').textContent = kh.length ? hadir + '/' + kh.length : '-';
            if ($('sKh')) { $('sKh').textContent = '-'; $('sKhEm').textContent = 'Lihat menu Kehadiran'; }
            if ($('sUl')) { var p = pb.filter(function (r) { return r.tanggal >= minggu; }); $('sSet').textContent = p.length; $('sUl').textContent = jml(p, function (r) { return r.ref_status_setoran.nama === 'Mengulang'; }); }
            else { $('sSet').textContent = jml(pb, function (r) { return r.tanggal.slice(0, 7) === bulan; }); $('sSetEm').textContent = 'Catatan bulan ini'; }
            $('hq').innerHTML = ['Pagi', 'Siang', 'Malam'].map(function (s) {
                var r = kh.filter(function (x) { return x.ref_sesi.nama === s; }), h = jml(r, function (x) { return x.ref_status_kehadiran.nama === 'Hadir'; });
                var isi = !r.length ? 'Belum dicatat' : r.length === 1 ? r[0].ref_status_kehadiran.nama : h + ' dari ' + r.length + ' hadir';
                return '<div class="card" style="padding:12px"><small>Halaqah ' + s + '</small><br><b>' + isi + '</b></div>';
            }).join('');
            $('rows').innerHTML = pb.slice(0, 5).map(function (r) {
                return '<tr><td>' + DB.esc(r.santri.nama) + '</td><td>' + r.ref_jenis_setoran.nama + '</td><td>Surah ' + DB.esc(r.ref_surah.nama) + ' ' + r.ayat_awal + '-' + r.ayat_akhir + '</td><td>' + DB.tgl(r.tanggal) + '</td><td>' + r.ref_status_setoran.nama + '</td></tr>';
            }).join('') || '<tr><td colspan="5">Belum ada setoran.</td></tr>';
        },
        /* Pengumuman terbit di dashboard portal. */
        pengumuman: async function () {
            var d = await DB.q(sb.from('pengumuman').select('judul,tanggal,penting,status_pengumuman_id,ref_status_pengumuman!inner(kode)').eq('ref_status_pengumuman.kode', 'terbit').order('tanggal', { ascending: false }).limit(50));
            var batas = new Date(Date.now() - 6 * 864e5).toLocaleDateString('en-CA');
            var el = document.getElementById('sPg'); if (el) el.textContent = d.filter(function (p) { return p.tanggal >= batas; }).length;
            var ul = document.getElementById('ann'); if (ul) ul.innerHTML = d.slice(0, 3).map(function (p) { return '<li><small>' + DB.tgl(p.tanggal) + (p.penting ? ' \u2022 Penting' : '') + '</small><br><a href="asatidz-pengumuman.html">' + DB.esc(p.judul) + '</a></li>'; }).join('') || '<li>Belum ada pengumuman.</li>';
        },
        kosong: function (id, teks, kolom) {
            var e = document.getElementById(id); if (!e) return;
            e.innerHTML = kolom ? '<tr><td colspan="' + kolom + '">' + teks + '</td></tr>' : '<p style="font-size:12.5px">' + teks + '</p>';
        }
    };
})();
