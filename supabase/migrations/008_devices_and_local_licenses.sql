create type device_status as enum ('active', 'disabled');
create type local_license_status as enum ('active', 'grace', 'expired', 'disabled');
create type local_license_source as enum ('stripe', 'offline_code', 'manual');

create table devices (
  id text primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  platform text not null,
  status device_status not null default 'active',
  activated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  deactivated_at timestamptz
);

create table local_licenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  device_id text not null references devices(id) on delete cascade,
  plan_id uuid references plans(id) on delete set null,
  plan_code text not null,
  source local_license_source not null,
  source_ref text,
  status local_license_status not null default 'active',
  valid_until timestamptz not null,
  grace_until timestamptz not null,
  issued_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now()
);

create index devices_business_status_idx on devices(business_id, status);
create index local_licenses_business_device_idx on local_licenses(business_id, device_id, issued_at desc);

alter table devices enable row level security;
alter table local_licenses enable row level security;

create policy "members can read devices"
on devices for select
using (app_private.is_business_member(business_id));

create policy "owners and admins manage devices"
on devices for all
using (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]))
with check (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

create policy "members can read local licenses"
on local_licenses for select
using (app_private.is_business_member(business_id));

create policy "owners and admins create local licenses"
on local_licenses for insert
with check (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

alter table sync_events
  drop constraint sync_events_entity_check;

alter table sync_events
  add constraint sync_events_entity_check
  check (entity in ('products', 'customers', 'users', 'sales', 'offline_activations', 'devices', 'local_licenses'));
