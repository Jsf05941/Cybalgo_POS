create table sync_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  local_event_id bigint not null,
  entity text not null check (entity in ('products', 'customers', 'users', 'sales')),
  entity_id text not null,
  operation text not null check (operation in ('insert', 'upsert', 'delete')),
  payload jsonb not null default '{}'::jsonb,
  device_id text,
  created_at timestamptz not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (business_id, device_id, local_event_id)
);

create index sync_events_business_received_idx on sync_events(business_id, received_at desc);
create index sync_events_unprocessed_idx on sync_events(business_id, received_at)
where processed_at is null;

alter table sync_events enable row level security;

create policy "members can read sync events"
on sync_events for select
using (app_private.is_business_member(business_id));

create policy "members can create sync events"
on sync_events for insert
with check (app_private.is_business_member(business_id));
