// Edge Function "kelola-akun": membuat akun asatidz / wali dan membuat sandi baru.
// Hanya admin aktif yang boleh memanggil. Kunci rahasia hanya ada di server Supabase.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const jawab = (isi: unknown) => new Response(JSON.stringify(isi), { headers: { ...CORS, "Content-Type": "application/json" } });

function sandiAcak() {
  const huruf = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz", angka = "23456789";
  const a = crypto.getRandomValues(new Uint32Array(10));
  return [...a].map((n, i) => (i < 8 ? huruf[n % huruf.length] : angka[n % angka.length])).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    // deno-lint-ignore no-explicit-any
    const cekEmail = (e: string) => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw new Error("Format email tidak valid."); return e; };
    const q = async (p: any) => { const r = await p; if (r.error) throw new Error(r.error.code === "23505" ? "Data sudah terdaftar (NIY, email, atau santri sudah punya akun)." : r.error.message); return r.data; };

    // 1. Pemanggil harus admin aktif
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u } = await db.auth.getUser(token);
    if (!u?.user) return jawab({ error: "Sesi tidak valid. Silakan login ulang." });
    const me = await q(db.from("akun").select("ref_peran(kode), ref_status_akun(kode)").eq("id", u.user.id).maybeSingle());
    if (me?.ref_peran.kode !== "admin" || me.ref_status_akun.kode !== "aktif") return jawab({ error: "Hanya admin." });

    const b = await req.json();
    const idRef = async (tabel: string, kode: string) => (await q(db.from(tabel).select("id").eq("kode", kode).single())).id;

    if (b.aksi === "reset_sandi") {
      const akun = await q(db.from("akun").select("id, ref_peran(kode)").eq("id", b.akun_id).single());
      if (akun.ref_peran.kode === "admin") return jawab({ error: "Sandi admin tidak diubah dari sini." });
      const sandi = sandiAcak();
      await q(db.auth.admin.updateUserById(akun.id, { password: sandi }));
      await q(db.from("akun").update({ wajib_ganti_sandi: true }).eq("id", akun.id)); // sesudah ganti sandi
      return jawab({ sandi });
    }

    if (b.aksi === "ubah_email") { // email login asatidz
      const a = await q(db.from("asatidz").select("akun_id").eq("id", b.asatidz_id).single());
      const email = cekEmail(String(b.email).trim().toLowerCase());
      await q(db.auth.admin.updateUserById(a.akun_id, { email, email_confirm: true }));
      await q(db.from("asatidz").update({ email }).eq("id", b.asatidz_id));
      return jawab({ ok: true });
    }

    if (b.aksi !== "buat_asatidz" && b.aksi !== "buat_wali") return jawab({ error: "Aksi tidak dikenal." });

    const wali = b.aksi === "buat_wali";
    let email: string;
    if (wali) {
      const s = await q(db.from("santri").select("nis").eq("id", b.santri_id).single());
      email = `${s.nis}@wali.darulbarokah.id`; // email internal; wali login memakai NIS
    } else email = cekEmail(String(b.email).trim().toLowerCase());

    // 2. Buat akun login, lalu data profilnya. Bila gagal di tengah, akun login dihapus lagi.
    const sandi = sandiAcak();
    const buat = await db.auth.admin.createUser({ email, password: sandi, email_confirm: true });
    if (buat.error) return jawab({ error: /already/i.test(buat.error.message) ? "Email / NIS ini sudah punya akun login." : buat.error.message });
    const uid = buat.data.user.id;
    try {
      await q(db.from("akun").insert({ id: uid, peran_id: await idRef("ref_peran", wali ? "wali" : "asatidz"), status_akun_id: await idRef("ref_status_akun", b.status === "nonaktif" ? "nonaktif" : "aktif") }));
      if (wali) {
        await q(db.from("wali").insert({ akun_id: uid, santri_id: b.santri_id, nama: b.nama, hubungan_id: b.hubungan_id, no_wa: b.no_wa, email: b.email || null }));
      } else {
        const a = await q(db.from("asatidz").insert({ akun_id: uid, niy: b.niy, nama: b.nama, jenis_kelamin_id: b.jenis_kelamin_id, email, no_wa: b.no_wa }).select("id").single());
        if (b.halaqah === "baru") await q(db.from("halaqah").insert({ nama: `Halaqah ${b.nama}`.slice(0, 80), asatidz_id: a.id }));
        else if (b.halaqah) await q(db.from("halaqah").update({ asatidz_id: a.id }).eq("id", b.halaqah).is("asatidz_id", null));
      }
    } catch (e) {
      await db.auth.admin.deleteUser(uid);
      throw e;
    }
    return jawab({ sandi });
  } catch (e) {
    return jawab({ error: (e as Error).message });
  }
});
