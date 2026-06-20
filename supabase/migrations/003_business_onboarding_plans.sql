create type business_status as enum ('trialing', 'active', 'past_due', 'disabled');
create type billing_interval as enum ('monthly', 'yearly');
create type subscription_status as enum ('trialing', 'active', 'past_due', 'canceled');

alter table businesses
  add column owner_id uuid references auth.users(id) on delete set null,
  add column legal_name text,
  add column contact_email text,
  add column contact_phone text,
  add column address_line1 text,
  add column address_line2 text,
  add column city text,
  add column state_region text,
  add column postal_code text,
  add column country text not null default 'US',
  add column status business_status not null default 'trialing';

create table plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  monthly_price numeric(12, 2) not null check (monthly_price >= 0),
  yearly_price numeric(12, 2) not null check (yearly_price >= 0),
  max_registers integer not null default 1 check (max_registers > 0),
  max_users integer not null default 3 check (max_users > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table business_subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  plan_id uuid not null references plans(id) on delete restrict,
  status subscription_status not null default 'trialing',
  billing_interval billing_interval not null default 'monthly',
  provider text not null default 'manual',
  provider_customer_id text,
  provider_subscription_id text,
  trial_ends_at timestamptz,
  current_period_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id)
);

create index businesses_owner_idx on businesses(owner_id);
create index business_subscriptions_business_idx on business_subscriptions(business_id);
create index business_subscriptions_plan_idx on business_subscriptions(plan_id);

create or replace function app_private.is_business_owner(target_business_id uuid)
returns boolean
language sql
security definer
set search_path = public, app_private
as $$
  select exists (
    select 1
    from businesses
    where id = target_business_id
      and owner_id = auth.uid()
  );
$$;

create policy "authenticated users can create businesses"
on businesses for insert
with check (auth.uid() is not null and owner_id = auth.uid());

create policy "owners can read own businesses before membership"
on businesses for select
using (owner_id = auth.uid());

create policy "owners can create first owner membership"
on business_members for insert
with check (
  user_id = auth.uid()
  and role = 'owner'
  and active = true
  and app_private.is_business_owner(business_id)
);

alter table plans enable row level security;
alter table business_subscriptions enable row level security;

create policy "active plans are readable"
on plans for select
using (active = true);

create policy "members can read subscriptions"
on business_subscriptions for select
using (app_private.is_business_member(business_id));

create policy "owners and admins create subscriptions"
on business_subscriptions for insert
with check (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

create policy "owners and admins update subscriptions"
on business_subscriptions for update
using (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]))
with check (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

insert into plans (code, name, description, monthly_price, yearly_price, max_registers, max_users)
values
  ('starter', 'Starter', 'Single-location POS for a small business.', 29.00, 290.00, 1, 3),
  ('growth', 'Growth', 'Multi-user POS with realtime admin reporting.', 79.00, 790.00, 3, 10),
  ('pro', 'Pro', 'Larger teams with advanced reporting and more registers.', 149.00, 1490.00, 10, 30)
on conflict (code) do nothing;
