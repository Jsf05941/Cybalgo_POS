alter table sync_events
  drop constraint sync_events_entity_check;

alter table sync_events
  add constraint sync_events_entity_check
  check (entity in ('business_profile', 'products', 'categories', 'customers', 'users', 'sales', 'offline_activations', 'devices', 'local_licenses'));
