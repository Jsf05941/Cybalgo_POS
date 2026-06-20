alter table sales
  add column if not exists status text not null default 'completed';

alter table sales
  add column if not exists voided_at timestamptz;

alter table sales
  drop constraint if exists sales_status_check;

alter table sales
  add constraint sales_status_check
  check (status in ('completed', 'edited', 'voided'));
