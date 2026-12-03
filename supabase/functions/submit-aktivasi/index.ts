// Edge Function: submit-aktivasi
// Menerima pengajuan akun dari aktivasi.html (publik, tanpa login).
// - Sandi dikirim ke Supabase Auth (di-hash di sana, tidak pernah disimpan sebagai teks biasa).
// - Akun dibuat dengan status 'Menunggu'; RLS membuatnya tidak bisa membaca data apa pun
//   sampai admin menyetujui lewat RPC putuskan_pengajuan().
// Deploy:  supabase functions deploy submit-aktivasi
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '*'; // isi dengan domain situs pondok
const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,   // otomatis tersedia di Edge Functions
  { auth: { persistSession: false } },
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Pesan sengaja seragam agar penyerang tak bisa menebak NIS/NIY mana yang valid.
const GAGAL = json({ ok: false, pesan: 'Pengajuan tidak dapat diproses. Periksa data Anda atau hubungi admin pondok.' }, 422);

const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '');
const clean = (s: unknown, max = 120) => String(s ?? '').trim().slice(0, max);
const sandiValid = (p: string) => p.length >= 8 && p.length <= 72 && /[A-Za-z]/.test(p) && /\d/.test(p);

function makeRef(tipe: 'wali' | 'asatidz') {
  const d = new Date();
  const stamp = d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0');
  const rand = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
  return `PA-${tipe === 'wali' ? 'W' : 'U'}-${stamp}-${rand}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, pesan: 'Method tidak diizinkan' }, 405);

  let p: Record<string, unknown>;
  try { p = await req.json(); } catch { return json({ ok: false, pesan: 'Permintaan tidak valid' }, 400); }

  const role = p.role === 'wali' ? 'wali' : (p.role === 'ustadz' || p.role === 'asatidz') ? 'asatidz' : null;
  const password = String(p.password ?? '');
  if (!role) return json({ ok: false, pesan: 'Peran tidak valid' }, 400);
  if (!sandiValid(password)) {
    return json({ ok: false, pesan: 'Kata sandi minimal 8 karakter dan harus mengandung huruf dan angka.' }, 400);
  }

  let authUserId: string | null = null;
  let waliId: number | null = null;                       // untuk rollback
  let asatidzAwal: { niy: string; email: string | null; wa: string | null; status: string } | null = null;
  try {
    if (role === 'wali') {
      const nis = digits(p.nis), nama = clean(p.namaWali), hub = clean(p.hubungan, 40), wa = clean(p.whatsapp, 20);
      if (!nis || !nama || !hub) return GAGAL;

      const { data: s } = await db.from('santri').select('nis, status').eq('nis', nis).maybeSingle();
      if (!s || s.status !== 'Aktif') return GAGAL;

      const { data: ada } = await db.from('wali').select('id').eq('nis', s.nis).maybeSingle();
      if (ada) return GAGAL;                                  // satu akun per santri

      const { data: u, error: eU } = await db.auth.admin.createUser({
        email: `${s.nis}@wali.darulbarokah.id`,               // login memakai NIS (lihat supabase-api.js)
        password, email_confirm: true, user_metadata: { role: 'wali' },
      });
      if (eU || !u.user) return GAGAL;
      authUserId = u.user.id;

      const { error: e1 } = await db.from('profiles').insert({ id: authUserId, role: 'wali', nama });
      const { data: w, error: e2 } = await db.from('wali')
        .insert({ user_id: authUserId, nis: s.nis, nama, hub, wa, status: 'Menunggu' }).select('id').single();
      if (w) waliId = w.id;
      if (e1 || e2 || !w) throw new Error('insert wali gagal');

      for (let i = 0; i < 3; i++) {
        const ref = makeRef('wali');
        const { error } = await db.from('pengajuan_aktivasi')
          .insert({ ref, tipe: 'wali', nama, hub, wa, nis: s.nis, wali_id: w.id });
        if (!error) return json({ ok: true, ref });
      }
      throw new Error('ref gagal dibuat');
    }

    // ---- asatidz ----
    const niy = digits(p.niy), nama = clean(p.namaLengkap), email = clean(p.email, 160).toLowerCase(), wa = clean(p.whatsapp, 20);
    if (!niy || !nama || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return GAGAL;

    const { data: a } = await db.from('asatidz').select('niy, email, wa, user_id, status').eq('niy', niy).maybeSingle();
    if (!a || a.user_id || a.status === 'Nonaktif') return GAGAL;       // NIY harus sudah didaftarkan admin
    if (a.email && a.email.toLowerCase() !== email) return GAGAL;       // email harus sama dengan data yayasan

    const { data: u, error: eU } = await db.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { role: 'asatidz' },
    });
    if (eU || !u.user) return GAGAL;
    authUserId = u.user.id;

    asatidzAwal = { niy: a.niy, email: a.email, wa: a.wa, status: a.status };
    const { error: e1 } = await db.from('profiles').insert({ id: authUserId, role: 'asatidz', nama });
    const { error: e2 } = await db.from('asatidz')
      .update({ user_id: authUserId, email, wa: wa || null, status: 'Menunggu' }).eq('niy', niy);
    if (e1 || e2) throw new Error('update asatidz gagal');

    for (let i = 0; i < 3; i++) {
      const ref = makeRef('asatidz');
      const { error } = await db.from('pengajuan_aktivasi')
        .insert({ ref, tipe: 'asatidz', nama, hub: 'Asatidz', wa, niy, email });
      if (!error) return json({ ok: true, ref });
    }
    throw new Error('ref gagal dibuat');
  } catch (err) {
    console.error('submit-aktivasi:', err);
    // Rollback agar pemohon bisa mengajukan ulang tanpa campur tangan admin
    if (waliId) await db.from('wali').delete().eq('id', waliId);
    if (asatidzAwal) {
      await db.from('asatidz').update({ user_id: null, email: asatidzAwal.email, wa: asatidzAwal.wa, status: asatidzAwal.status })
        .eq('niy', asatidzAwal.niy);
    }
    if (authUserId) await db.auth.admin.deleteUser(authUserId);        // profiles ikut terhapus (cascade)
    return json({ ok: false, pesan: 'Terjadi kesalahan. Coba lagi nanti.' }, 500);
  }
});