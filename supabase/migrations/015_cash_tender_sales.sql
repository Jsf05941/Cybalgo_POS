alter table sales
  add column if not exists cash_received numeric(12, 2);

alter table sales
  add column if not exists change_due numeric(12, 2);

alter table sales
  drop constraint if exists sales_cash_received_check;

alter table sales
  drop constraint if exists sales_change_due_check;

alter table sales
  add constraint sales_cash_received_check
  check (cash_received is null or cash_received >= 0);

alter table sales
  add constraint sales_change_due_check
  check (change_due is null or change_due >= 0);
