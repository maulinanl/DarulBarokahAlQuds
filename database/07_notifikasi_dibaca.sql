-- Tanda "sudah dibaca" lonceng notifikasi (asatidz & wali), sama di semua perangkat.
-- Cukup dijalankan sekali di SQL Editor. Tidak menghapus data.
create table if not exists public.notif_dibaca (
    akun_id uuid not null default auth.uid () references public.akun on delete cascade,
    kunci varchar(60) not null,
    dibaca_pada timestamptz not null default now(),
    primary key (akun_id, kunci)
);

alter table public.notif_dibaca enable row level security;

drop policy if exists milik_sendiri on public.notif_dibaca;

create policy milik_sendiri on public.notif_dibaca for all to authenticated using (
    akun_id = auth.uid ()
    and public.peran_saya () is not null
)
with
    check (
        akun_id = auth.uid ()
        and public.peran_saya () is not null
    );

revoke all on public.notif_dibaca from anon, authenticated;

grant select, insert, update on public.notif_dibaca to authenticated;

grant all on public.notif_dibaca to service_role;