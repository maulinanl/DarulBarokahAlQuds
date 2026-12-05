-- Hafalan yang sudah dimiliki santri SEBELUM web dipakai. Diisi sekali (bisa diperbaiki).
-- Cukup dijalankan sekali di SQL Editor. Tidak menghapus data.
create table if not exists public.hafalan_awal (
    santri_id uuid not null references public.santri on delete cascade,
    surah_id smallint not null references public.ref_surah,
    ayat_awal smallint not null check (ayat_awal >= 1),
    ayat_akhir smallint not null,
    diisi_oleh uuid default auth.uid () references public.akun,
    diisi_pada timestamptz not null default now(),
    primary key (
        santri_id,
        surah_id,
        ayat_awal
    ),
    check (ayat_akhir >= ayat_awal)
);

create or replace function public.cek_hafalan_awal() returns trigger language plpgsql security definer set search_path = public as $$
declare s ref_surah;
begin
  select * into s from ref_surah where id = new.surah_id;
  if new.ayat_akhir > s.jumlah_ayat then raise exception 'Surah % hanya memiliki % ayat.', s.nama, s.jumlah_ayat; end if;
  return new;
end $$;

drop trigger if exists hafalan_awal_cek on public.hafalan_awal;

create trigger hafalan_awal_cek before insert or update on public.hafalan_awal for each row execute function public.cek_hafalan_awal();

-- Simpan sekaligus (ganti seluruh isi hafalan awal satu santri). Hak akses tetap diperiksa RLS.
create or replace function public.simpan_hafalan_awal(p_santri uuid, p_data jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not (adalah_admin() or (peran_saya() = 'asatidz' and santri_binaan(p_santri))) then
    raise exception 'Anda tidak berhak mengubah hafalan santri ini.';
  end if;
  delete from hafalan_awal where santri_id = p_santri;
  insert into hafalan_awal (santri_id, surah_id, ayat_awal, ayat_akhir)
  select p_santri, (x->>'surah')::smallint, (x->>'a1')::smallint, (x->>'a2')::smallint from jsonb_array_elements(p_data) x;
end $$;

alter table public.hafalan_awal enable row level security;

drop policy if exists admin_semua on public.hafalan_awal;

drop policy if exists asatidz_binaan on public.hafalan_awal;

drop policy if exists wali_baca on public.hafalan_awal;

create policy admin_semua on public.hafalan_awal for all to authenticated using (public.adalah_admin ())
with
    check (public.adalah_admin ());

create policy asatidz_binaan on public.hafalan_awal for all to authenticated using (
    public.peran_saya () = 'asatidz'
    and public.santri_binaan (santri_id)
)
with
    check (
        public.peran_saya () = 'asatidz'
        and public.santri_binaan (santri_id)
    );

create policy wali_baca on public.hafalan_awal for
select to authenticated using (
        santri_id = public.id_santri_anak ()
    );

revoke all on public.hafalan_awal from anon, authenticated;

grant
select, insert,
update, delete on public.hafalan_awal to authenticated;

grant all on public.hafalan_awal to service_role;

revoke execute on function public.simpan_hafalan_awal(uuid, jsonb) from public, anon;

grant
execute on function public.simpan_hafalan_awal (uuid, jsonb) to authenticated;