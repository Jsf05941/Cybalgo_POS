create or replace function app_private.enforce_device_limit()
returns trigger
language plpgsql
security definer
set search_path = public, app_private
as $$
declare
  allowed_devices integer;
  active_devices integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  select coalesce(p.max_registers, 1)
    into allowed_devices
  from public.business_subscriptions bs
  join public.plans p on p.id = bs.plan_id
  where bs.business_id = new.business_id
    and bs.status in ('trialing', 'active')
    and (bs.current_period_end is null or bs.current_period_end >= now())
  order by bs.created_at desc
  limit 1;

  allowed_devices := coalesce(allowed_devices, 1);

  select count(*)
    into active_devices
  from public.devices d
  where d.business_id = new.business_id
    and d.status = 'active'
    and d.id <> new.id;

  if active_devices >= allowed_devices then
    raise exception 'Device limit reached for this plan';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_device_limit_before_write on public.devices;

create trigger enforce_device_limit_before_write
before insert or update of status on public.devices
for each row
execute function app_private.enforce_device_limit();
