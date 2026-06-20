create extension if not exists pgcrypto;

create schema if not exists app_private;

create type app_role as enum ('owner', 'admin', 'manager', 'cashier');
create type payment_method as enum ('cash', 'card');
create type stock_movement_type as enum ('sale', 'adjustment', 'restock', 'return');

create table businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  currency text not null default 'USD',
  timezone text not null default 'America/New_York',
  created_at timestamptz not null default now()
);

create table business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null default 'cashier',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  sku text not null,
  category text not null,
  price numeric(12, 2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, sku)
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table sales (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  cashier_id uuid references auth.users(id) on delete set null,
  payment_method payment_method not null,
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  tax numeric(12, 2) not null default 0 check (tax >= 0),
  total numeric(12, 2) not null check (total >= 0),
  created_at timestamptz not null default now()
);

create table sale_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  sale_id uuid not null references sales(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  product_name text not null,
  sku text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0)
);

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  sale_id uuid references sales(id) on delete set null,
  movement_type stock_movement_type not null,
  quantity_delta integer not null,
  reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index business_members_user_idx on business_members(user_id);
create index products_business_idx on products(business_id);
create index customers_business_idx on customers(business_id);
create index sales_business_created_idx on sales(business_id, created_at desc);
create index sale_items_sale_idx on sale_items(sale_id);
create index stock_movements_business_created_idx on stock_movements(business_id, created_at desc);

create or replace function app_private.is_business_member(target_business_id uuid)
returns boolean
language sql
security definer
set search_path = public, app_private
as $$
  select exists (
    select 1
    from business_members
    where business_id = target_business_id
      and user_id = auth.uid()
      and active = true
  );
$$;

create or replace function app_private.has_business_role(target_business_id uuid, allowed_roles app_role[])
returns boolean
language sql
security definer
set search_path = public, app_private
as $$
  select exists (
    select 1
    from business_members
    where business_id = target_business_id
      and user_id = auth.uid()
      and active = true
      and role = any(allowed_roles)
  );
$$;

alter table businesses enable row level security;
alter table business_members enable row level security;
alter table products enable row level security;
alter table customers enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table stock_movements enable row level security;

create policy "members can read businesses"
on businesses for select
using (app_private.is_business_member(id));

create policy "owners and admins can update businesses"
on businesses for update
using (app_private.has_business_role(id, array['owner', 'admin']::app_role[]))
with check (app_private.has_business_role(id, array['owner', 'admin']::app_role[]));

create policy "members can read business members"
on business_members for select
using (app_private.is_business_member(business_id));

create policy "owners and admins manage business members"
on business_members for all
using (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]))
with check (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

create policy "members can read products"
on products for select
using (app_private.is_business_member(business_id));

create policy "managers can manage products"
on products for all
using (app_private.has_business_role(business_id, array['owner', 'admin', 'manager']::app_role[]))
with check (app_private.has_business_role(business_id, array['owner', 'admin', 'manager']::app_role[]));

create policy "members can read customers"
on customers for select
using (app_private.is_business_member(business_id));

create policy "members can manage customers"
on customers for all
using (app_private.is_business_member(business_id))
with check (app_private.is_business_member(business_id));

create policy "members can read sales"
on sales for select
using (app_private.is_business_member(business_id));

create policy "members can create sales"
on sales for insert
with check (app_private.is_business_member(business_id));

create policy "members can read sale items"
on sale_items for select
using (app_private.is_business_member(business_id));

create policy "members can create sale items"
on sale_items for insert
with check (app_private.is_business_member(business_id));

create policy "members can read stock movements"
on stock_movements for select
using (app_private.is_business_member(business_id));

create policy "members can create stock movements"
on stock_movements for insert
with check (app_private.is_business_member(business_id));
