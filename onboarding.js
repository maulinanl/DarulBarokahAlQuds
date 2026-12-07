/* Sambutan pertama kali masuk: (1) persetujuan kebijakan privasi untuk asatidz dan wali, (2) tur singkat fitur.
   Dimuat di tiga dashboard (admin, asatidz, wali) SESUDAH db.js. Tanda "sudah" disimpan di database
   (persetujuan dan notif_dibaca) supaya tidak muncul lagi di perangkat lain. Versi kebijakan dinaikkan bila isinya berubah. */
(function () {
    var VERSI = 'v1', TUR = 'tur:v1';
    var P = window.PORTAL, role = P ? P.role : 'admin';
    var SLIDE = {
        admin: [
            ['Selamat datang, Admin', 'Dari sini Anda mengelola santri, akun, kamar, halaqah, kehadiran, hafalan, dan SPP. Tur singkat ini hanya muncul sekali.'],
            ['Data santri dan naik kelas', 'Di Data Santri ada tombol Naik Kelas untuk memindahkan banyak santri sekaligus tiap tahun ajaran, dan Luluskan untuk kelas 12.'],
            ['SPP dan tagihan', 'Menu Pembayaran untuk membuat tagihan bulanan, mencatat pembayaran, dan mencetak tagihan atau bukti bayar.'],
            ['Laporan dan log', 'Laporan & Ekspor mengunduh data ke Excel. Log Aktivitas mencatat siapa mengubah apa dan kapan.'],
            ['Butuh bantuan?', 'Menu Panduan Pengguna di bagian bawah sidebar berisi langkah-langkah untuk tugas yang sering dilakukan.']
        ],
        asatidz: [
            ['Selamat datang, Ustadz/Ustadzah', 'Portal ini untuk mencatat kehadiran dan setoran hafalan santri binaan Anda. Tur singkat ini hanya muncul sekali.'],
            ['Kehadiran', 'Catat kehadiran per sesi. Catatan bisa Anda ubah sampai 7 hari ke belakang. Lewat dari itu, hubungi admin.'],
            ['Setoran hafalan', 'Catat surah, ayat, juz, dan status setoran. Anda hanya melihat dan mengubah santri binaan sendiri.'],
            ['Butuh bantuan?', 'Menu Panduan di sidebar menjelaskan langkahnya satu per satu.']
        ],
        wali: [
            ['Selamat datang, Bapak/Ibu', 'Di sini Anda bisa memantau kehadiran, hafalan, dan pembayaran SPP putra/putri Anda. Tur singkat ini hanya muncul sekali.'],
            ['Kehadiran dan hafalan', 'Lihat rekap kehadiran dan perkembangan hafalan Al-Qur\'an. Data diperbarui oleh asatidz.'],
            ['Pembayaran SPP', 'Lihat tagihan dan riwayat pembayaran. Pembayaran dicatat admin setelah diterima. Nomor rekening ada di halaman pembayaran.'],
            ['Butuh bantuan?', 'Menu Panduan di sidebar menjelaskan cara memakai portal ini.']
        ]
    }[role] || [];
    function el(h) { var d = document.createElement('div'); d.className = 'modal open'; d.setAttribute('data-wajib', ''); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.innerHTML = '<div class="dlg">' + h + '</div>'; document.body.appendChild(d); return d; }
    function esc(s) { return DB.esc(s); }
    function tanda(kunci) { try { sessionStorage.setItem('ob:' + kunci, '1'); } catch (e) { } }
    function sudahSesi(kunci) { try { return sessionStorage.getItem('ob:' + kunci) === '1'; } catch (e) { return false; } }

    async function setuju(uid) {
        if (role === 'admin' || sudahSesi(VERSI)) return;
        var r = await sb.from('persetujuan').select('versi').eq('akun_id', uid).eq('versi', VERSI).maybeSingle();
        if (r.error) { console.warn('Persetujuan gagal dibaca:', r.error.message); return; }
        if (r.data) return;
        await new Promise(function (ok) {
            var m = el('<h3>Kebijakan Privasi</h3><p class="sub">Sebelum memakai portal, mohon baca bagaimana pondok mengelola data santri. Data dipakai hanya untuk pembinaan, administrasi, dan komunikasi pondok dengan wali.</p>' +
                '<p><a href="kebijakan-privasi.html" target="_blank" rel="noopener" style="font-weight:700;color:var(--c-primary)">Baca kebijakan privasi lengkap</a></p>' +
                '<label style="display:flex;gap:8px;margin:12px 0;font-weight:600;text-align:left"><input type="checkbox" id="obCek"> Saya sudah membaca dan menyetujui kebijakan privasi.</label><div id="obErr"></div>' +
                '<div class="form-actions"><button class="btn outline" type="button" id="obTolak">Tidak setuju, keluar</button><button class="btn" type="button" id="obOk" disabled>Setuju dan lanjut</button></div>');
            var c = m.querySelector('#obCek'), b = m.querySelector('#obOk');
            c.onchange = function () { b.disabled = !c.checked; };
            m.querySelector('#obTolak').onclick = async function () { try { await sb.auth.signOut(); } catch (e) { } location.replace(P ? P.login : 'admin-login.html'); };
            b.onclick = async function () {
                b.disabled = true;
                var w = await sb.from('persetujuan').insert({ versi: VERSI });
                if (w.error && w.error.code !== '23505') { m.querySelector('#obErr').innerHTML = '<p class="err">Gagal menyimpan persetujuan: ' + esc(w.error.message) + '</p>'; b.disabled = false; return; }
                tanda(VERSI); m.remove(); ok();
            };
        });
    }

    async function tur(uid) {
        if (!SLIDE.length || sudahSesi(TUR)) return;
        var r = await sb.from('notif_dibaca').select('kunci').eq('akun_id', uid).eq('kunci', TUR).maybeSingle();
        if (r.error || r.data) return;
        var i = 0;
        var m = el('<div id="obIsi"></div>');
        function selesai() { tanda(TUR); m.remove(); sb.from('notif_dibaca').insert({ kunci: TUR }).then(function (x) { if (x.error && x.error.code !== '23505') console.warn('Tur gagal disimpan:', x.error.message); }); }
        function gambar() {
            var s = SLIDE[i], akhir = i === SLIDE.length - 1;
            var titik = SLIDE.map(function (_, k) { return '<span style="width:8px;height:8px;border-radius:50%;display:inline-block;margin:0 3px;background:' + (k === i ? 'var(--c-primary)' : '#cbd5d1') + '"></span>'; }).join('');
            m.querySelector('#obIsi').innerHTML = '<h3>' + esc(s[0]) + '</h3><p class="sub">' + esc(s[1]) + '</p><div style="margin:14px 0" aria-hidden="true">' + titik + '</div>' +
                '<div class="form-actions">' + (akhir ? '' : '<button class="btn outline" type="button" id="obLewat">Lewati</button>') + '<button class="btn" type="button" id="obNext">' + (akhir ? 'Mulai' : 'Lanjut') + '</button></div>';
            var l = m.querySelector('#obLewat'); if (l) l.onclick = selesai;
            m.querySelector('#obNext').onclick = function () { if (akhir) selesai(); else { i++; gambar(); } };
            m.querySelector('#obNext').focus();
        }
        gambar();
    }

    async function jalan() {
        var s = await sb.auth.getSession(); if (!s.data.session) return;
        var uid = s.data.session.user.id;
        var a = await sb.from('akun').select('wajib_ganti_sandi').eq('id', uid).maybeSingle();
        if (a.error || !a.data || a.data.wajib_ganti_sandi) return;
        await setuju(uid);
        await tur(uid);
    }
    function mulai() { if (!window.sb || !window.DB) return; jalan().catch(function (e) { console.warn('Sambutan dilewati:', e.message); }); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(mulai, 600); }); else setTimeout(mulai, 600);
})();
