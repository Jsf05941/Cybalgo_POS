alter table public.plans
  add column if not exists stripe_monthly_price_id text,
  add column if not exists stripe_yearly_price_id text;

create table if not exists public.stripe_checkout_sessions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete set null,
  plan_id uuid not null references public.plans(id) on delete restrict,
  plan_code text not null,
  billing_interval public.billing_interval not null default 'monthly',
  device_id text,
  business_payload jsonb not null default '{}'::jsonb,
  stripe_session_id text unique,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists stripe_checkout_sessions_session_idx
on public.stripe_checkout_sessions(stripe_session_id);

create index if not exists stripe_checkout_sessions_business_idx
on public.stripe_checkout_sessions(business_id);

alter table public.stripe_checkout_sessions enable row level security;

drop policy if exists "billing sessions are hidden from clients" on public.stripe_checkout_sessions;
create policy "billing sessions are hidden from clients"
on public.stripe_checkout_sessions
for all
using (false)
with check (false);

create or replace function app_private.enforce_device_limit()
returns trigger
language plpgsql
security definer
set search_path = public, app_private
as $$
declare
  allowed_devices integer;
  active_devices integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  select coalesce(p.max_registers, 1)
    into allowed_devices
  from public.business_subscriptions bs
  join public.plans p on p.id = bs.plan_id
  where bs.business_id = new.business_id
    and bs.status in ('trialing', 'active')
    and (bs.current_period_ends_at is null or bs.current_period_ends_at >= now())
  order by bs.created_at desc
  limit 1;

  allowed_devices := coalesce(allowed_devices, 1);

  select count(*)
    into active_devices
  from public.devices d
  where d.business_id = new.business_id
    and d.status = 'active'
    and d.id <> new.id;

  if active_devices >= allowed_devices then
    raise exception 'Device limit reached for this plan';
  end if;

  return new;
end;
$$;
