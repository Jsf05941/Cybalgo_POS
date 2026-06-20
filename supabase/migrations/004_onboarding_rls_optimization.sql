drop policy "members can read businesses" on businesses;
drop policy "owners can read own businesses before membership" on businesses;
drop policy "authenticated users can create businesses" on businesses;
drop policy "owners and admins create business members" on business_members;
drop policy "owners can create first owner membership" on business_members;

create policy "members and owners can read businesses"
on businesses for select
using (
  app_private.is_business_member(id)
  or owner_id = (select auth.uid())
);

create policy "authenticated users can create businesses"
on businesses for insert
with check (
  (select auth.uid()) is not null
  and owner_id = (select auth.uid())
);

create policy "owners and admins create business members"
on business_members for insert
with check (
  app_private.has_business_role(business_id, array['owner', 'admin']::app_role[])
  or (
    user_id = (select auth.uid())
    and role = 'owner'
    and active = true
    and app_private.is_business_owner(business_id)
  )
);
