create index sale_items_business_idx on sale_items(business_id);
create index sale_items_product_idx on sale_items(product_id);
create index sales_customer_idx on sales(customer_id);
create index sales_cashier_idx on sales(cashier_id);
create index stock_movements_product_idx on stock_movements(product_id);
create index stock_movements_sale_idx on stock_movements(sale_id);
create index stock_movements_created_by_idx on stock_movements(created_by);

drop policy "owners and admins manage business members" on business_members;
drop policy "managers can manage products" on products;
drop policy "members can manage customers" on customers;

create policy "owners and admins create business members"
on business_members for insert
with check (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

create policy "owners and admins update business members"
on business_members for update
using (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]))
with check (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

create policy "owners and admins delete business members"
on business_members for delete
using (app_private.has_business_role(business_id, array['owner', 'admin']::app_role[]));

create policy "managers create products"
on products for insert
with check (app_private.has_business_role(business_id, array['owner', 'admin', 'manager']::app_role[]));

create policy "managers update products"
on products for update
using (app_private.has_business_role(business_id, array['owner', 'admin', 'manager']::app_role[]))
with check (app_private.has_business_role(business_id, array['owner', 'admin', 'manager']::app_role[]));

create policy "managers delete products"
on products for delete
using (app_private.has_business_role(business_id, array['owner', 'admin', 'manager']::app_role[]));

create policy "members create customers"
on customers for insert
with check (app_private.is_business_member(business_id));

create policy "members update customers"
on customers for update
using (app_private.is_business_member(business_id))
with check (app_private.is_business_member(business_id));

create policy "members delete customers"
on customers for delete
using (app_private.is_business_member(business_id));
