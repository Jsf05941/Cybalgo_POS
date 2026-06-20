create table if not exists public.email_verifications (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'expired')),
  attempts integer not null default 0 check (attempts >= 0),
  expires_at timestamptz not null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists email_verifications_email_status_idx
on public.email_verifications(email, status, created_at desc);

create index if not exists email_verifications_expires_idx
on public.email_verifications(expires_at);

alter table public.email_verifications enable row level security;

drop policy if exists "email verifications are hidden from clients" on public.email_verifications;
create policy "email verifications are hidden from clients"
on public.email_verifications
for all
using (false)
with check (false);
