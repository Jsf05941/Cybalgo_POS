alter table products
  add column if not exists item_type text not null default 'product';

alter table products
  drop constraint if exists products_item_type_check;

alter table products
  add constraint products_item_type_check
  check (item_type in ('product', 'service'));

update products
set item_type = 'service'
where lower(category) like '%service%';
