create table if not exists public.quickbooks_sale_sync (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  sale_id text not null,
  quickbooks_sales_receipt_id text,
  status text not null default 'pending' check (status in ('pending', 'synced', 'failed')),
  error_message text,
  payload jsonb,
  created_at timestamptz not null default now(),
  synced_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (business_id, sale_id)
);

create index if not exists quickbooks_sale_sync_business_idx
  on public.quickbooks_sale_sync (business_id, created_at desc);

alter table public.quickbooks_sale_sync enable row level security;
