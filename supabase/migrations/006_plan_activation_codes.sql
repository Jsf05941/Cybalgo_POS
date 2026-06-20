create type plan_activation_code_status as enum ('active', 'paused', 'expired');

create table plan_activation_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  plan_id uuid not null references plans(id) on delete restrict,
  status plan_activation_code_status not null default 'active',
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  redeemed_count integer not null default 0 check (redeemed_count >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

create table plan_activation_code_redemptions (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references plan_activation_codes(id) on delete restrict,
  business_id uuid not null references businesses(id) on delete cascade,
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz not null default now(),
  unique (code_id, business_id)
);

alter table plan_activation_codes enable row level security;
alter table plan_activation_code_redemptions enable row level security;

create policy "members can read own plan code redemptions"
on plan_activation_code_redemptions for select
using (app_private.is_business_member(business_id));

create policy "owners and admins create plan code redemptions"
on plan_activation_code_redemptions for insert
with check (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

create policy "plan activation codes are hidden from clients"
on plan_activation_codes for select
using (false);

insert into plan_activation_codes (code, plan_id, max_redemptions)
select 'CYBALGO-FOUNDERS', id, 100
from plans
where code = 'pro'
on conflict (code) do nothing;

insert into plan_activation_codes (code, plan_id, max_redemptions)
select 'CYBALGO-PARTNER', id, 250
from plans
where code = 'growth'
on conflict (code) do nothing;

insert into plan_activation_codes (code, plan_id, max_redemptions)
select 'POS-DEMO', id, 500
from plans
where code = 'starter'
on conflict (code) do nothing;
