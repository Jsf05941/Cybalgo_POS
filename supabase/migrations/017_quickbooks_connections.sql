create table if not exists public.quickbooks_connections (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  realm_id text,
  environment text not null default 'production' check (environment in ('sandbox', 'production')),
  status text not null default 'disconnected' check (status in ('connected', 'disconnected', 'error')),
  access_token text,
  refresh_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  connected_at timestamptz,
  disconnected_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quickbooks_oauth_states (
  state text primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  device_id text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index if not exists quickbooks_oauth_states_business_idx
  on public.quickbooks_oauth_states (business_id, created_at desc);

alter table public.quickbooks_connections enable row level security;
alter table public.quickbooks_oauth_states enable row level security;
