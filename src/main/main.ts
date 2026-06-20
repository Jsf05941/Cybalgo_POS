import { app, BrowserWindow, ipcMain, shell } from "electron";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

type Product = {
  id: string;
  name: string;
  itemType: "product" | "service";
  category: string;
  price: number;
  stock: number;
  sku: string;
};

type BusinessProfile = {
  businessName: string;
  legalName: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  stateRegion: string;
  country: string;
  currencyCode: string;
};

type CatalogCategory = {
  id: string;
  name: string;
  kind: "product" | "service";
  active: boolean;
  createdAt: string;
};

type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  active: boolean;
};

type UserAccount = {
  id: string;
  name: string;
  email: string;
  role: "Admin" | "Manager" | "Cashier";
  pin: string;
  active: boolean;
};

type CartLine = Product & {
  quantity: number;
};

type Sale = {
  id: string;
  createdAt: string;
  method: "Cash" | "Card";
  total: number;
  status?: "completed" | "edited" | "voided";
  voidedAt?: string;
  cashReceived?: number;
  changeDue?: number;
  quickBooksStatus?: "pending" | "synced" | "failed";
  quickBooksId?: string;
  quickBooksSyncedAt?: string;
  quickBooksError?: string;
  items: CartLine[];
  customer?: Customer;
};

type DatabaseSnapshot = {
  version: 1;
  businessProfile?: BusinessProfile;
  catalog: Product[];
  categories?: CatalogCategory[];
  customers: Customer[];
  users: UserAccount[];
  sales: Sale[];
  offlineActivations?: OfflineActivation[];
};

type OfflineActivation = {
  code: string;
  plan: "starter" | "growth" | "pro";
  activatedAt: string;
  businessName: string;
};

type DeviceRecord = {
  id: string;
  name: string;
  platform: string;
  status: "active" | "disabled";
  activatedAt: string;
  lastSeenAt: string;
  deactivatedAt: string | null;
};

type LocalLicense = {
  deviceId: string;
  businessName: string;
  plan: "starter" | "growth" | "pro";
  source: "stripe" | "offline_code" | "manual";
  sourceRef: string | null;
  status: "active" | "grace" | "expired" | "disabled" | "missing";
  validUntil: string;
  graceUntil: string;
  lastCheckedAt: string;
};

type CloudConfig = {
  endpoint: string;
  businessId: string;
};

type BillingCheckoutPayload = {
  plan: LocalLicense["plan"];
  interval?: "monthly" | "yearly";
  businessId?: string;
  businessName: string;
  legalName: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  stateRegion: string;
  country: string;
  deviceId?: string;
};

type QuickBooksStatus = {
  configured: boolean;
  connected: boolean;
  status: "connected" | "disconnected" | "error" | "not_configured" | "missing_business";
  realmId?: string | null;
  environment?: "sandbox" | "production";
  connectedAt?: string | null;
  disconnectedAt?: string | null;
  lastError?: string | null;
  message?: string;
};

type QuickBooksSaleSyncResult = {
  ok: boolean;
  quickBooksId?: string;
  syncedAt?: string;
  message?: string;
};

type CloudLinkPayload = {
  email: string;
  businessName: string;
  legalName?: string;
  ownerName?: string;
  phone?: string;
  address?: string;
  city?: string;
  stateRegion?: string;
  country?: string;
  productCode?: string;
  allowCreate?: boolean;
};

type EmailVerificationPayload = {
  email: string;
  businessName?: string;
  ownerName?: string;
  language?: "fr" | "en" | "es";
};

type EmailVerificationResult = {
  ok: boolean;
  sent?: boolean;
  expiresAt?: string;
  devCode?: string;
  message?: string;
};

type UserPinEmailPayload = {
  email: string;
  userName: string;
  businessName?: string;
  pin: string;
  language?: "fr" | "en" | "es";
};

type CloudLinkResult = {
  ok: boolean;
  businessId?: string;
  businessName?: string | null;
  email?: string | null;
  status?: string | null;
  planCode?: LocalLicense["plan"];
  validUntil?: string;
  graceUntil?: string;
  message?: string;
};

type SyncQueueRow = {
  id: number;
  entity: string;
  entityId: string;
  operation: string;
  payload: unknown;
  status: "pending" | "synced" | "failed";
  attempts: number;
  createdAt: string;
  syncedAt: string | null;
  lastError: string | null;
};

type SqlJsDatabase = {
  exec: (sql: string, params?: unknown[]) => Array<{ columns: string[]; values: unknown[][] }>;
  run: (sql: string, params?: unknown[]) => void;
  export: () => Uint8Array;
};

type SqlJsStatic = {
  Database: new (data?: Uint8Array) => SqlJsDatabase;
};

const initSqlJs = require("sql.js") as (options: { locateFile: (file: string) => string }) => Promise<SqlJsStatic>;

let database: SqlJsDatabase | null = null;

const DEFAULT_BILLING_API_URL = "https://efawjpdzpjvqsuhaqtwk.supabase.co/functions/v1/stripe-checkout";
const DEFAULT_QUICKBOOKS_API_URL = "https://efawjpdzpjvqsuhaqtwk.supabase.co/functions/v1/quickbooks-connect";
const DEFAULT_CLOUD_LINK_API_URL = "https://efawjpdzpjvqsuhaqtwk.supabase.co/functions/v1/cloud-link";
const DEFAULT_EMAIL_VERIFICATION_API_URL = "https://efawjpdzpjvqsuhaqtwk.supabase.co/functions/v1/email-verification";
const DEFAULT_USER_PIN_EMAIL_API_URL = "https://efawjpdzpjvqsuhaqtwk.supabase.co/functions/v1/user-pin-email";
const DEFAULT_DESKTOP_SYNC_API_URL = "https://efawjpdzpjvqsuhaqtwk.supabase.co/functions/v1/desktop-sync";
const DEFAULT_SUPABASE_URL = "https://efawjpdzpjvqsuhaqtwk.supabase.co";

const getDatabasePath = () => path.join(app.getPath("userData"), "cybalgo-pos.db");
const getLegacyJsonPath = () => path.join(app.getPath("userData"), "alez-pos-db.json");
const getSqlWasmPath = () =>
  app.isPackaged
    ? path.join(process.resourcesPath, "app.asar.unpacked", "node_modules", "sql.js", "dist", "sql-wasm.wasm")
    : path.join(app.getAppPath(), "node_modules", "sql.js", "dist", "sql-wasm.wasm");

const nowIso = () => new Date().toISOString();

const sqlValue = (value: unknown) => {
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value === undefined) return null;
  return value;
};

const readSingle = <T,>(sql: string, params: unknown[] = []) => {
  const result = database?.exec(sql, params);
  if (!result?.[0]?.values?.[0]) return null;
  const columns = result[0].columns;
  const values = result[0].values[0];
  return Object.fromEntries(columns.map((column, index) => [column, values[index]])) as T;
};

const readMany = <T,>(sql: string, params: unknown[] = []) => {
  const result = database?.exec(sql, params);
  if (!result?.[0]) return [];
  const columns = result[0].columns;
  return result[0].values.map((values) =>
    Object.fromEntries(columns.map((column, index) => [column, values[index]]))
  ) as T[];
};

const saveDatabaseFile = async () => {
  if (!database) return;
  const databasePath = getDatabasePath();
  await fs.mkdir(path.dirname(databasePath), { recursive: true });
  await fs.writeFile(databasePath, Buffer.from(database.export()));
};

const createSchema = () => {
  database?.run(`
    create table if not exists products (
      id text primary key,
      name text not null,
      item_type text not null default 'product',
      category text not null,
      price real not null,
      stock integer not null,
      sku text not null unique,
      updated_at text not null
    );

    create table if not exists categories (
      id text primary key,
      name text not null unique,
      kind text not null,
      active integer not null default 1,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists business_profile (
      id integer primary key check (id = 1),
      business_name text not null default '',
      legal_name text not null default '',
      owner_name text not null default '',
      email text not null default '',
      phone text not null default '',
      address text not null default '',
      city text not null default '',
      state_region text not null default '',
      country text not null default '',
      updated_at text not null
    );

    create table if not exists customers (
      id text primary key,
      name text not null,
      phone text not null default '',
      email text not null default '',
      notes text not null default '',
      active integer not null default 1,
      updated_at text not null
    );

    create table if not exists users (
      id text primary key,
      name text not null,
      email text not null unique,
      role text not null,
      pin text not null,
      active integer not null default 1,
      updated_at text not null
    );

    create table if not exists sales (
      id text primary key,
      created_at text not null,
      method text not null,
      total real not null,
      status text not null default 'completed',
      voided_at text,
      cash_received real,
      change_due real,
      quickbooks_status text not null default 'pending',
      quickbooks_id text,
      quickbooks_synced_at text,
      quickbooks_error text,
      customer_json text,
      items_json text not null,
      updated_at text not null
    );

    create table if not exists sync_queue (
      id integer primary key autoincrement,
      entity text not null,
      entity_id text not null,
      operation text not null,
      payload_json text not null,
      status text not null default 'pending',
      attempts integer not null default 0,
      created_at text not null,
      synced_at text,
      last_error text
    );

    create table if not exists offline_activations (
      code text not null,
      plan text not null,
      activated_at text not null,
      business_name text not null
    );

    create table if not exists app_meta (
      key text primary key,
      value text not null
    );

    create table if not exists devices (
      id text primary key,
      name text not null,
      platform text not null,
      status text not null default 'active',
      activated_at text not null,
      last_seen_at text not null,
      deactivated_at text
    );

    create table if not exists local_licenses (
      id integer primary key autoincrement,
      device_id text not null references devices(id) on delete cascade,
      business_name text not null,
      plan text not null,
      source text not null,
      source_ref text,
      status text not null default 'active',
      valid_until text not null,
      grace_until text not null,
      last_checked_at text not null,
      created_at text not null
    );

    create index if not exists sync_queue_status_idx on sync_queue(status, created_at);
    create index if not exists local_licenses_device_idx on local_licenses(device_id, created_at desc);
  `);

  const productColumns = readMany<{ name: string }>("pragma table_info(products)").map((column) => column.name);
  if (!productColumns.includes("item_type")) {
    database?.run("alter table products add column item_type text not null default 'product'");
    database?.run("update products set item_type = 'service' where lower(category) like '%service%'");
  }

  const saleColumns = readMany<{ name: string }>("pragma table_info(sales)").map((column) => column.name);
  if (!saleColumns.includes("cash_received")) {
    database?.run("alter table sales add column cash_received real");
  }
  if (!saleColumns.includes("change_due")) {
    database?.run("alter table sales add column change_due real");
  }
  if (!saleColumns.includes("status")) {
    database?.run("alter table sales add column status text not null default 'completed'");
  }
  if (!saleColumns.includes("voided_at")) {
    database?.run("alter table sales add column voided_at text");
  }
  if (!saleColumns.includes("quickbooks_status")) {
    database?.run("alter table sales add column quickbooks_status text not null default 'pending'");
  }
  if (!saleColumns.includes("quickbooks_id")) {
    database?.run("alter table sales add column quickbooks_id text");
  }
  if (!saleColumns.includes("quickbooks_synced_at")) {
    database?.run("alter table sales add column quickbooks_synced_at text");
  }
  if (!saleColumns.includes("quickbooks_error")) {
    database?.run("alter table sales add column quickbooks_error text");
  }
};

const loadLegacyJson = async () => {
  try {
    const contents = await fs.readFile(getLegacyJsonPath(), "utf8");
    const parsed = JSON.parse(contents) as Partial<DatabaseSnapshot>;
    if (
      Array.isArray(parsed.catalog) &&
      Array.isArray(parsed.customers) &&
      Array.isArray(parsed.users) &&
      Array.isArray(parsed.sales)
    ) {
      return parsed as DatabaseSnapshot;
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw error;
  }

  return null;
};

const initializeDatabase = async () => {
  if (database) return database;

  const SQL = await initSqlJs({
    locateFile: () => getSqlWasmPath()
  });

  try {
    const data = await fs.readFile(getDatabasePath());
    database = new SQL.Database(new Uint8Array(data));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw error;
    database = new SQL.Database();
  }

  createSchema();

  const productCount = readSingle<{ total: number }>("select count(*) as total from products")?.total ?? 0;
  if (Number(productCount) === 0) {
    const legacy = await loadLegacyJson();
    if (legacy) {
      await writeDatabase(legacy, false);
    } else {
      await saveDatabaseFile();
    }
  }

  database?.run(`
    delete from sync_queue
    where status = 'pending'
      and id not in (
        select max(id)
        from sync_queue
        where status = 'pending'
        group by entity, entity_id
      );
  `);

  return database;
};

const queueSyncEvent = (entity: string, entityId: string, operation: string, payload: unknown) => {
  const payloadJson = JSON.stringify(payload);
  const pending = readSingle<{ id: number; payload_json: string }>(
    "select id, payload_json from sync_queue where entity = ? and entity_id = ? and status = 'pending' order by id desc limit 1",
    [entity, entityId]
  );

  if (pending) {
    if (pending.payload_json === payloadJson) return;
    database?.run(
      `update sync_queue
       set operation = ?, payload_json = ?, attempts = 0, created_at = ?, last_error = null
       where id = ?`,
      [operation === "delete" ? "delete" : "upsert", payloadJson, nowIso(), pending.id]
    );
    return;
  }

  database?.run(
    `insert into sync_queue (entity, entity_id, operation, payload_json, status, attempts, created_at)
     values (?, ?, ?, ?, 'pending', 0, ?)`,
    [entity, entityId, operation, payloadJson, nowIso()]
  );
};

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const getCurrentDeviceId = () => {
  const existing = readSingle<{ value: string }>("select value from app_meta where key = 'device_id'")?.value;
  if (existing) return existing;

  const id = `dev_${crypto.randomUUID()}`;
  database?.run("insert into app_meta (key, value) values ('device_id', ?)", [id]);
  return id;
};

const ensureCurrentDevice = () => {
  const id = getCurrentDeviceId();
  const existing = readSingle<DeviceRecord>("select id, name, platform, status, activated_at as activatedAt, last_seen_at as lastSeenAt, deactivated_at as deactivatedAt from devices where id = ?", [id]);
  const now = nowIso();
  const name = os.hostname() || "This device";
  const platform = `${process.platform} ${os.release()}`;

  if (!existing) {
    const device: DeviceRecord = {
      id,
      name,
      platform,
      status: "active",
      activatedAt: now,
      lastSeenAt: now,
      deactivatedAt: null
    };
    database?.run(
      `insert into devices (id, name, platform, status, activated_at, last_seen_at)
       values (?, ?, ?, 'active', ?, ?)`,
      [device.id, device.name, device.platform, device.activatedAt, device.lastSeenAt]
    );
    queueSyncEvent("devices", device.id, "upsert", device);
    return device;
  }

  database?.run("update devices set name = ?, platform = ?, last_seen_at = ? where id = ?", [name, platform, now, id]);
  return { ...existing, name, platform, lastSeenAt: now };
};

const readDevices = async () => {
  await initializeDatabase();
  ensureCurrentDevice();
  await saveDatabaseFile();
  return readMany<DeviceRecord>(
    "select id, name, platform, status, activated_at as activatedAt, last_seen_at as lastSeenAt, deactivated_at as deactivatedAt from devices order by last_seen_at desc"
  );
};

const getLicenseState = (license: Omit<LocalLicense, "status"> | null, deviceStatus: DeviceRecord["status"]) => {
  if (!license) return "missing";
  if (deviceStatus === "disabled") return "disabled";
  const now = new Date();
  if (now <= new Date(license.validUntil)) return "active";
  if (now <= new Date(license.graceUntil)) return "grace";
  return "expired";
};

const getLicenseStatus = async () => {
  await initializeDatabase();
  const device = ensureCurrentDevice();
  const rawLicense = readSingle<Omit<LocalLicense, "status">>(
    `select
       device_id as deviceId,
       business_name as businessName,
       plan,
       source,
       source_ref as sourceRef,
       valid_until as validUntil,
       grace_until as graceUntil,
       last_checked_at as lastCheckedAt
     from local_licenses
     where device_id = ?
     order by id desc
     limit 1`,
    [device.id]
  );
  const status = getLicenseState(rawLicense, device.status);

  if (rawLicense) {
    database?.run("update local_licenses set status = ?, last_checked_at = ? where device_id = ? and created_at = (select max(created_at) from local_licenses where device_id = ?)", [
      status,
      nowIso(),
      device.id,
      device.id
    ]);
  }

  await saveDatabaseFile();
  return {
    device,
    license: rawLicense ? { ...rawLicense, status } : null,
    status
  };
};

const issueLocalLicense = async (
  plan: LocalLicense["plan"],
  businessName: string,
  source: LocalLicense["source"],
  sourceRef: string | null
) => {
  await initializeDatabase();
  const device = ensureCurrentDevice();
  const now = new Date();
  const validUntil = addDays(now, 30).toISOString();
  const graceUntil = addDays(now, 37).toISOString();
  const license: LocalLicense = {
    deviceId: device.id,
    businessName,
    plan,
    source,
    sourceRef,
    status: "active",
    validUntil,
    graceUntil,
    lastCheckedAt: now.toISOString()
  };

  database?.run(
    `insert into local_licenses
      (device_id, business_name, plan, source, source_ref, status, valid_until, grace_until, last_checked_at, created_at)
     values (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`,
    [license.deviceId, license.businessName, license.plan, license.source, license.sourceRef, license.validUntil, license.graceUntil, license.lastCheckedAt, now.toISOString()]
  );
  queueSyncEvent("devices", device.id, "upsert", device);
  queueSyncEvent("local_licenses", device.id, "upsert", license);
  await saveDatabaseFile();
  return { ok: true, license, device };
};

const disableCurrentDevice = async () => {
  await initializeDatabase();
  const device = ensureCurrentDevice();
  const now = nowIso();
  database?.run("update devices set status = 'disabled', deactivated_at = ?, last_seen_at = ? where id = ?", [now, now, device.id]);
  database?.run("update local_licenses set status = 'disabled', last_checked_at = ? where device_id = ?", [now, device.id]);
  const disabledDevice = { ...device, status: "disabled" as const, deactivatedAt: now, lastSeenAt: now };
  queueSyncEvent("devices", device.id, "upsert", disabledDevice);
  await saveDatabaseFile();
  return { ok: true, device: disabledDevice };
};

const disableDevice = async (deviceId: string) => {
  await initializeDatabase();
  const currentDeviceId = getCurrentDeviceId();
  if (deviceId === currentDeviceId) return disableCurrentDevice();

  const config = await getCloudConfig();
  if (!config) {
    return { ok: false, message: "Cloud connection is required to deactivate another device." };
  }

  const now = nowIso();
  await desktopSyncRequest(config, { action: "disable_device", targetDeviceId: deviceId });

  database?.run("update devices set status = 'disabled', deactivated_at = ?, last_seen_at = ? where id = ?", [now, now, deviceId]);
  await saveDatabaseFile();
  return { ok: true };
};

const upsertProduct = (product: Product, queue = true) => {
  const itemType = product.itemType ?? (product.category.toLowerCase().includes("service") ? "service" : "product");
  const existing = readSingle<{ payload: string }>(
    "select json_object('id', id, 'name', name, 'itemType', item_type, 'category', category, 'price', price, 'stock', stock, 'sku', sku) as payload from products where id = ?",
    [product.id]
  );
  const nextPayload = JSON.stringify({ ...product, itemType });
  database?.run(
    `insert into products (id, name, item_type, category, price, stock, sku, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?)
     on conflict(id) do update set
       name = excluded.name,
       item_type = excluded.item_type,
       category = excluded.category,
       price = excluded.price,
       stock = excluded.stock,
       sku = excluded.sku,
       updated_at = excluded.updated_at`,
    [product.id, product.name, itemType, product.category, product.price, product.stock, product.sku, nowIso()]
  );
  if (queue && existing?.payload !== nextPayload) {
    queueSyncEvent("products", product.id, existing ? "upsert" : "insert", { ...product, itemType });
  }
};

const upsertCategory = (category: CatalogCategory, queue = true) => {
  const existing = readSingle<{ payload: string }>(
    "select json_object('id', id, 'name', name, 'kind', kind, 'active', active, 'createdAt', created_at) as payload from categories where id = ?",
    [category.id]
  );
  database?.run(
    `insert into categories (id, name, kind, active, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?)
     on conflict(id) do update set
       name = excluded.name,
       kind = excluded.kind,
       active = excluded.active,
       updated_at = excluded.updated_at`,
    [category.id, category.name, category.kind, sqlValue(category.active), category.createdAt, nowIso()]
  );
  if (queue && existing?.payload !== JSON.stringify({ ...category, active: category.active ? 1 : 0 })) {
    queueSyncEvent("categories", category.id, existing ? "upsert" : "insert", category);
  }
};

const upsertBusinessProfile = (profile: BusinessProfile | undefined, queue = true) => {
  if (!profile) return;
  const payload = {
    businessName: profile.businessName,
    legalName: profile.legalName,
    ownerName: profile.ownerName,
    email: profile.email,
    phone: profile.phone,
    address: profile.address,
    city: profile.city,
    stateRegion: profile.stateRegion,
    country: profile.country
  };
  const existing = readSingle<{ payload: string }>(
    `select json_object(
      'businessName', business_name,
      'legalName', legal_name,
      'ownerName', owner_name,
      'email', email,
      'phone', phone,
      'address', address,
      'city', city,
      'stateRegion', state_region,
      'country', country
    ) as payload from business_profile where id = 1`
  );

  database?.run(
    `insert into business_profile
      (id, business_name, legal_name, owner_name, email, phone, address, city, state_region, country, updated_at)
     values (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict(id) do update set
       business_name = excluded.business_name,
       legal_name = excluded.legal_name,
       owner_name = excluded.owner_name,
       email = excluded.email,
       phone = excluded.phone,
       address = excluded.address,
       city = excluded.city,
       state_region = excluded.state_region,
       country = excluded.country,
       updated_at = excluded.updated_at`,
    [
      payload.businessName,
      payload.legalName,
      payload.ownerName,
      payload.email,
      payload.phone,
      payload.address,
      payload.city,
      payload.stateRegion,
      payload.country,
      nowIso()
    ]
  );

  if (queue && existing?.payload !== JSON.stringify(payload)) {
    queueSyncEvent("business_profile", "business_profile", existing ? "upsert" : "insert", payload);
  }
};

const readBusinessProfile = () =>
  readSingle<BusinessProfile>(
    `select
      business_name as businessName,
      legal_name as legalName,
      owner_name as ownerName,
      email,
      phone,
      address,
      city,
      state_region as stateRegion,
      country
     from business_profile
     where id = 1`
  );

const saveBusinessProfile = async (profile: BusinessProfile) => {
  await initializeDatabase();
  upsertBusinessProfile(profile);
  await saveDatabaseFile();
  return { ok: true, profile: readBusinessProfile(), path: getDatabasePath() };
};

const upsertCustomer = (customer: Customer, queue = true) => {
  const existing = readSingle<{ payload: string }>(
    "select json_object('id', id, 'name', name, 'phone', phone, 'email', email, 'notes', notes, 'active', active) as payload from customers where id = ?",
    [customer.id]
  );
  database?.run(
    `insert into customers (id, name, phone, email, notes, active, updated_at)
     values (?, ?, ?, ?, ?, ?, ?)
     on conflict(id) do update set
       name = excluded.name,
       phone = excluded.phone,
       email = excluded.email,
       notes = excluded.notes,
       active = excluded.active,
       updated_at = excluded.updated_at`,
    [customer.id, customer.name, customer.phone, customer.email, customer.notes, sqlValue(customer.active), nowIso()]
  );
  if (queue && existing?.payload !== JSON.stringify({ ...customer, active: customer.active ? 1 : 0 })) {
    queueSyncEvent("customers", customer.id, existing ? "upsert" : "insert", customer);
  }
};

const upsertUser = (user: UserAccount, queue = true) => {
  const existing = readSingle<{ payload: string }>(
    "select json_object('id', id, 'name', name, 'email', email, 'role', role, 'pin', pin, 'active', active) as payload from users where id = ?",
    [user.id]
  );
  database?.run(
    `insert into users (id, name, email, role, pin, active, updated_at)
     values (?, ?, ?, ?, ?, ?, ?)
     on conflict(id) do update set
       name = excluded.name,
       email = excluded.email,
       role = excluded.role,
       pin = excluded.pin,
       active = excluded.active,
       updated_at = excluded.updated_at`,
    [user.id, user.name, user.email, user.role, user.pin, sqlValue(user.active), nowIso()]
  );
  if (queue && existing?.payload !== JSON.stringify({ ...user, active: user.active ? 1 : 0 })) {
    queueSyncEvent("users", user.id, existing ? "upsert" : "insert", { ...user, pin: undefined });
  }
};

const upsertSale = (sale: Sale, queue = true) => {
  const existing = readSingle<{
    method: string;
    total: number;
    status: string;
    voided_at: string | null;
    cash_received: number | null;
    change_due: number | null;
    quickbooks_status: string;
    quickbooks_id: string | null;
    quickbooks_synced_at: string | null;
    quickbooks_error: string | null;
    customer_json: string | null;
    items_json: string;
  }>(
    "select method, total, status, voided_at, cash_received, change_due, quickbooks_status, quickbooks_id, quickbooks_synced_at, quickbooks_error, customer_json, items_json from sales where id = ?",
    [sale.id]
  );
  const nextStatus = sale.status ?? "completed";
  const nextCustomerJson = sale.customer ? JSON.stringify(sale.customer) : null;
  const nextItemsJson = JSON.stringify(sale.items);
  const changed =
    !existing ||
    existing.method !== sale.method ||
    Number(existing.total) !== sale.total ||
    existing.status !== nextStatus ||
    existing.voided_at !== (sale.voidedAt ?? null) ||
    existing.cash_received !== (sale.cashReceived ?? null) ||
    existing.change_due !== (sale.changeDue ?? null) ||
    existing.quickbooks_status !== (sale.quickBooksStatus ?? "pending") ||
    existing.quickbooks_id !== (sale.quickBooksId ?? null) ||
    existing.quickbooks_synced_at !== (sale.quickBooksSyncedAt ?? null) ||
    existing.quickbooks_error !== (sale.quickBooksError ?? null) ||
    existing.customer_json !== nextCustomerJson ||
    existing.items_json !== nextItemsJson;
  database?.run(
    `insert into sales (id, created_at, method, total, status, voided_at, cash_received, change_due, quickbooks_status, quickbooks_id, quickbooks_synced_at, quickbooks_error, customer_json, items_json, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict(id) do update set
       created_at = excluded.created_at,
       method = excluded.method,
       total = excluded.total,
       status = excluded.status,
       voided_at = excluded.voided_at,
       cash_received = excluded.cash_received,
       change_due = excluded.change_due,
       quickbooks_status = excluded.quickbooks_status,
       quickbooks_id = excluded.quickbooks_id,
       quickbooks_synced_at = excluded.quickbooks_synced_at,
       quickbooks_error = excluded.quickbooks_error,
       customer_json = excluded.customer_json,
       items_json = excluded.items_json,
       updated_at = excluded.updated_at`,
    [
      sale.id,
      sale.createdAt,
      sale.method,
      sale.total,
      nextStatus,
      sale.voidedAt ?? null,
      sale.cashReceived ?? null,
      sale.changeDue ?? null,
      sale.quickBooksStatus ?? "pending",
      sale.quickBooksId ?? null,
      sale.quickBooksSyncedAt ?? null,
      sale.quickBooksError ?? null,
      nextCustomerJson,
      nextItemsJson,
      nowIso()
    ]
  );
  if (queue && changed) {
    queueSyncEvent("sales", sale.id, existing ? "upsert" : "insert", sale);
  }
};

const replaceOfflineActivations = (activations: OfflineActivation[] = [], queue = true) => {
  const existingKeys = new Set(
    readMany<{ code: string; activated_at: string }>("select code, activated_at from offline_activations").map(
      (activation) => `${activation.code}:${activation.activated_at}`
    )
  );

  database?.run("delete from offline_activations");
  activations.forEach((activation) => {
    database?.run(
      `insert into offline_activations (code, plan, activated_at, business_name)
       values (?, ?, ?, ?)`,
      [activation.code, activation.plan, activation.activatedAt, activation.businessName]
    );
    const activationKey = `${activation.code}:${activation.activatedAt}`;
    if (queue && !existingKeys.has(activationKey)) {
      queueSyncEvent("offline_activations", activation.code, "insert", activation);
    }
  });
};

const deleteMissingRows = <T extends { id: string }>(table: string, entity: string, incoming: T[], queue = true) => {
  const ids = new Set(incoming.map((item) => item.id));
  const existing = readMany<{ id: string }>(`select id from ${table}`);
  existing.forEach((row) => {
    if (!ids.has(row.id)) {
      database?.run(`delete from ${table} where id = ?`, [row.id]);
      if (queue) queueSyncEvent(entity, row.id, "delete", { id: row.id });
    }
  });
};

const readDatabase = async (): Promise<DatabaseSnapshot> => {
  await initializeDatabase();
  const storedBusinessProfile = readBusinessProfile();
  const catalog = readMany<Product>(
    "select id, name, item_type as itemType, category, price, stock, sku from products order by updated_at desc"
  );
  const categories = readMany<{ id: string; name: string; kind: CatalogCategory["kind"]; active: number; created_at: string }>(
    "select id, name, kind, active, created_at from categories order by created_at asc"
  ).map((category) => ({
    id: category.id,
    name: category.name,
    kind: category.kind,
    active: Boolean(category.active),
    createdAt: category.created_at
  }));
  const customers = readMany<Omit<Customer, "active"> & { active: number }>(
    "select id, name, phone, email, notes, active from customers order by updated_at desc"
  ).map((customer) => ({ ...customer, active: Boolean(customer.active) }));
  const users = readMany<Omit<UserAccount, "active"> & { active: number }>(
    "select id, name, email, role, pin, active from users order by updated_at desc"
  ).map((user) => ({ ...user, active: Boolean(user.active) }));
  const sales = readMany<{
    id: string;
    created_at: string;
    method: "Cash" | "Card";
    total: number;
    status: "completed" | "edited" | "voided";
    voided_at: string | null;
    cash_received: number | null;
    change_due: number | null;
    quickbooks_status: "pending" | "synced" | "failed";
    quickbooks_id: string | null;
    quickbooks_synced_at: string | null;
    quickbooks_error: string | null;
    customer_json: string | null;
    items_json: string;
  }>("select id, created_at, method, total, status, voided_at, cash_received, change_due, quickbooks_status, quickbooks_id, quickbooks_synced_at, quickbooks_error, customer_json, items_json from sales order by created_at desc").map((sale) => ({
    id: sale.id,
    createdAt: sale.created_at,
    method: sale.method,
    total: sale.total,
    status: sale.status,
    voidedAt: sale.voided_at ?? undefined,
    cashReceived: sale.cash_received ?? undefined,
    changeDue: sale.change_due ?? undefined,
    quickBooksStatus: sale.quickbooks_status,
    quickBooksId: sale.quickbooks_id ?? undefined,
    quickBooksSyncedAt: sale.quickbooks_synced_at ?? undefined,
    quickBooksError: sale.quickbooks_error ?? undefined,
    items: JSON.parse(sale.items_json) as CartLine[],
    customer: sale.customer_json ? (JSON.parse(sale.customer_json) as Customer) : undefined
  }));
  const offlineActivations = readMany<{
    code: string;
    plan: "starter" | "growth" | "pro";
    activated_at: string;
    business_name: string;
  }>("select code, plan, activated_at, business_name from offline_activations order by activated_at desc").map(
    (activation) => ({
      code: activation.code,
      plan: activation.plan,
      activatedAt: activation.activated_at,
      businessName: activation.business_name
    })
  );

  return { version: 1, businessProfile: storedBusinessProfile ?? undefined, catalog, categories, customers, users, sales, offlineActivations };
};

const writeDatabase = async (data: DatabaseSnapshot, queue = true) => {
  await initializeDatabase();

  upsertBusinessProfile(data.businessProfile, queue);
  data.categories?.forEach((category) => upsertCategory(category, queue));
  data.catalog.forEach((product) => upsertProduct(product, queue));
  data.customers.forEach((customer) => upsertCustomer(customer, queue));
  data.users.forEach((user) => upsertUser(user, queue));
  data.sales.forEach((sale) => upsertSale(sale, queue));
  replaceOfflineActivations(data.offlineActivations ?? [], queue);

  deleteMissingRows("categories", "categories", data.categories ?? [], queue);
  deleteMissingRows("products", "products", data.catalog, queue);
  deleteMissingRows("customers", "customers", data.customers, queue);
  deleteMissingRows("users", "users", data.users, queue);

  await saveDatabaseFile();
  return { ok: true, path: getDatabasePath() };
};

const getSyncStatus = async () => {
  await initializeDatabase();
  const config = await getCloudConfig();
  const license = await getLicenseStatus();
  const cloudConfigured = Boolean(config && (license.status === "active" || license.status === "grace"));
  const pending = readSingle<{ total: number }>("select count(*) as total from sync_queue where status = 'pending'")?.total ?? 0;
  const failed = readSingle<{ total: number }>("select count(*) as total from sync_queue where status = 'failed'")?.total ?? 0;
  const lastSynced = readSingle<{ synced_at: string }>(
    "select synced_at from sync_queue where status = 'synced' order by synced_at desc limit 1"
  )?.synced_at;

  return {
    databasePath: getDatabasePath(),
    cloudConfigured,
    pending: Number(pending),
    failed: Number(failed),
    lastSynced: lastSynced ?? null
  };
};

const readEnvFile = async () => {
  const envPaths = [path.join(process.cwd(), ".env.local"), path.join(process.cwd(), ".env")];
  const values: Record<string, string> = {};

  for (const envPath of envPaths) {
    try {
      const contents = await fs.readFile(envPath, "utf8");
      contents.split(/\r?\n/).forEach((line) => {
        const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (match) values[match[1]] = match[2].replace(/^"|"$/g, "");
      });
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") throw error;
    }
  }

  return values;
};

const getCloudConfig = async (): Promise<CloudConfig | null> => {
  const env = await readEnvFile();
  const endpoint = process.env.CYBALGO_DESKTOP_SYNC_API_URL ?? env.CYBALGO_DESKTOP_SYNC_API_URL ?? DEFAULT_DESKTOP_SYNC_API_URL;
  const businessId = process.env.CYBALGO_BUSINESS_ID ?? env.CYBALGO_BUSINESS_ID ?? getStoredCloudBusinessId();

  if (!endpoint || !businessId) return null;
  return { endpoint, businessId };
};

const getStoredCloudBusinessId = () =>
  readSingle<{ value: string }>("select value from app_meta where key = 'cloud_business_id'")?.value ?? "";

const setStoredCloudBusinessId = (businessId: string) => {
  database?.run(
    `insert into app_meta (key, value)
     values ('cloud_business_id', ?)
     on conflict(key) do update set value = excluded.value`,
    [businessId]
  );
};

const desktopSyncRequest = async <T,>(config: CloudConfig, body: Record<string, unknown>) => {
  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      businessId: config.businessId,
      deviceId: getCurrentDeviceId(),
      ...body
    })
  });

  const result = (await response.json().catch(() => ({}))) as T & { ok?: boolean; message?: string };
  if (!response.ok || result.ok === false) throw new Error(result.message ?? JSON.stringify(result));
  return result;
};

const pullCloudEntitlements = async () => {
  await initializeDatabase();
  const config = await getCloudConfig();
  if (!config) return { ok: false, message: "Cloud connection is not configured.", devices: await readDevices(), status: await getLicenseStatus() };

  const result = await desktopSyncRequest<{
    ok: boolean;
    devices: Array<{
      id: string;
      name: string;
      platform: string;
      status: "active" | "disabled";
      activated_at: string;
      last_seen_at: string;
      deactivated_at: string | null;
    }>;
    licenses: Array<{
      device_id: string;
      plan_code: "starter" | "growth" | "pro";
      source: "stripe" | "offline_code" | "manual";
      source_ref: string | null;
      status: "active" | "grace" | "expired" | "disabled";
      valid_until: string;
      grace_until: string;
      last_checked_at: string;
      issued_at: string;
    }>;
  }>(config, { action: "entitlements" });

  const cloudDevices = result.devices ?? [];
  cloudDevices.forEach((device: {
    id: string;
    name: string;
    platform: string;
    status: "active" | "disabled";
    activated_at: string;
    last_seen_at: string;
    deactivated_at: string | null;
  }) => {
    database?.run(
      `insert into devices (id, name, platform, status, activated_at, last_seen_at, deactivated_at)
       values (?, ?, ?, ?, ?, ?, ?)
       on conflict(id) do update set
         name = excluded.name,
         platform = excluded.platform,
         status = excluded.status,
         activated_at = excluded.activated_at,
         last_seen_at = excluded.last_seen_at,
         deactivated_at = excluded.deactivated_at`,
      [device.id, device.name, device.platform, device.status, device.activated_at, device.last_seen_at, device.deactivated_at]
    );
  });

  const cloudLicenses = result.licenses ?? [];

  const currentDeviceId = getCurrentDeviceId();
  const licenseStatusPriority = { active: 4, grace: 3, expired: 2, disabled: 1 };
  const currentLicense = cloudLicenses
    .filter((license) => license.device_id === currentDeviceId)
    .sort((left, right) => {
      const statusDifference = licenseStatusPriority[right.status] - licenseStatusPriority[left.status];
      if (statusDifference) return statusDifference;

      const validUntilDifference = new Date(right.valid_until).getTime() - new Date(left.valid_until).getTime();
      if (validUntilDifference) return validUntilDifference;

      return new Date(right.issued_at).getTime() - new Date(left.issued_at).getTime();
    })[0];
  if (currentLicense) {
    database?.run(
      `insert into local_licenses
        (device_id, business_name, plan, source, source_ref, status, valid_until, grace_until, last_checked_at, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        currentLicense.device_id,
        config.businessId,
        currentLicense.plan_code,
        currentLicense.source,
        currentLicense.source_ref,
        currentLicense.status,
        currentLicense.valid_until,
        currentLicense.grace_until,
        currentLicense.last_checked_at,
        nowIso()
      ]
    );
  }

  await saveDatabaseFile();
  return { ok: true, devices: await readDevices(), status: await getLicenseStatus() };
};

const pushSyncQueue = async () => {
  await initializeDatabase();
  const config = await getCloudConfig();
  if (!config) return { ok: false, pushed: 0, message: "Cloud connection is not configured.", status: await getSyncStatus() };

  const events = readMany<SyncQueueRow & { payload_json: string; created_at: string; synced_at: string | null; last_error: string | null }>(
    `select id, entity, entity_id as entityId, operation, payload_json, status, attempts, created_at as createdAt, synced_at as syncedAt, last_error as lastError
     from sync_queue
     where status in ('pending', 'failed')
     order by created_at asc
     limit 50`
  );

  if (events.length === 0) return { ok: true, pushed: 0, status: await getSyncStatus() };

  try {
    const result = await desktopSyncRequest<{ ok: boolean; pushed: number }>(config, {
      action: "push",
      events: events.map((event) => ({
        local_event_id: event.id,
        entity: event.entity,
        entity_id: event.entityId,
        operation: event.operation,
        payload: JSON.parse(event.payload_json),
        created_at: event.createdAt
      }))
    });

    const syncedAt = nowIso();
    events.forEach((event) => {
      database?.run("update sync_queue set status = 'synced', synced_at = ?, last_error = null where id = ?", [
        syncedAt,
        event.id
      ]);
    });
    await saveDatabaseFile();
    return { ok: true, pushed: result.pushed ?? events.length, status: await getSyncStatus() };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    events.forEach((event) => {
      database?.run("update sync_queue set status = 'failed', attempts = attempts + 1, last_error = ? where id = ?", [
        message,
        event.id
      ]);
    });
    await saveDatabaseFile();
    return { ok: false, pushed: 0, message, status: await getSyncStatus() };
  }
};

const createStripeCheckout = async (payload: BillingCheckoutPayload) => {
  await initializeDatabase();
  const env = await readEnvFile();
  const checkoutEndpoint =
    process.env.CYBALGO_BILLING_API_URL ??
    env.CYBALGO_BILLING_API_URL ??
    process.env.CYBALGO_STRIPE_CHECKOUT_ENDPOINT ??
    env.CYBALGO_STRIPE_CHECKOUT_ENDPOINT ??
    DEFAULT_BILLING_API_URL;
  const fallbackCheckoutUrl = process.env.CYBALGO_STRIPE_CHECKOUT_URL ?? env.CYBALGO_STRIPE_CHECKOUT_URL;

  if (checkoutEndpoint) {
    const device = ensureCurrentDevice();
    const response = await fetch(checkoutEndpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...payload, deviceId: payload.deviceId ?? device.id, interval: payload.interval ?? "monthly" })
    });

    if (!response.ok) {
      return { ok: false, message: await response.text() };
    }

    const data = (await response.json()) as { url?: string; message?: string };
    if (!data.url) return { ok: false, message: data.message ?? "Stripe checkout URL was not returned." };
    await shell.openExternal(data.url);
    return { ok: true };
  }

  if (fallbackCheckoutUrl) {
    const url = new URL(fallbackCheckoutUrl);
    url.searchParams.set("plan", payload.plan);
    url.searchParams.set("email", payload.email);
    await shell.openExternal(url.toString());
    return { ok: true };
  }

  return { ok: false, message: "Billing API URL is not configured yet." };
};

const linkCloudBusiness = async (payload: CloudLinkPayload): Promise<CloudLinkResult> => {
  await initializeDatabase();
  const env = await readEnvFile();
  const endpoint = process.env.CYBALGO_CLOUD_LINK_API_URL ?? env.CYBALGO_CLOUD_LINK_API_URL ?? DEFAULT_CLOUD_LINK_API_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? env.SUPABASE_ANON_KEY;
  const device = ensureCurrentDevice();
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(anonKey ? { apikey: anonKey } : {})
    },
    body: JSON.stringify({
      email: payload.email,
      businessName: payload.businessName,
      legalName: payload.legalName,
      ownerName: payload.ownerName,
      phone: payload.phone,
      address: payload.address,
      city: payload.city,
      stateRegion: payload.stateRegion,
      country: payload.country,
      productCode: payload.productCode,
      allowCreate: payload.allowCreate,
      deviceId: device.id
    })
  });

  const result = (await response.json().catch(() => ({}))) as CloudLinkResult;
  if (!response.ok || !result.ok || !result.businessId) {
    return { ok: false, message: result.message ?? "Cloud business could not be linked." };
  }

  setStoredCloudBusinessId(result.businessId);
  await saveDatabaseFile();
  return result;
};

const emailVerificationRequest = async (
  action: "start" | "verify",
  payload: EmailVerificationPayload & { code?: string }
): Promise<EmailVerificationResult> => {
  const env = await readEnvFile();
  const endpoint =
    process.env.CYBALGO_EMAIL_VERIFICATION_API_URL ??
    env.CYBALGO_EMAIL_VERIFICATION_API_URL ??
    DEFAULT_EMAIL_VERIFICATION_API_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? env.SUPABASE_ANON_KEY;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(anonKey ? { apikey: anonKey } : {})
    },
    body: JSON.stringify({ ...payload, action })
  });

  const result = (await response.json().catch(() => ({}))) as EmailVerificationResult;
  if (!response.ok || !result.ok) {
    return { ok: false, message: result.message ?? "Email verification failed." };
  }

  return result;
};

const sendUserPinEmail = async (payload: UserPinEmailPayload): Promise<EmailVerificationResult> => {
  const env = await readEnvFile();
  const endpoint =
    process.env.CYBALGO_USER_PIN_EMAIL_API_URL ??
    env.CYBALGO_USER_PIN_EMAIL_API_URL ??
    DEFAULT_USER_PIN_EMAIL_API_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? env.SUPABASE_ANON_KEY;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(anonKey ? { apikey: anonKey } : {})
    },
    body: JSON.stringify(payload)
  });

  const result = (await response.json().catch(() => ({}))) as EmailVerificationResult;
  if (!response.ok || !result.ok) {
    return { ok: false, message: result.message ?? "PIN email failed." };
  }

  return result;
};

const getQuickBooksEndpoint = async () => {
  const env = await readEnvFile();
  return process.env.CYBALGO_QUICKBOOKS_API_URL ?? env.CYBALGO_QUICKBOOKS_API_URL ?? DEFAULT_QUICKBOOKS_API_URL;
};

const getQuickBooksCloudIdentity = async () => {
  const env = await readEnvFile();
  const supabaseUrl = process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? env.SUPABASE_URL ?? DEFAULT_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? env.SUPABASE_ANON_KEY;
  const accessToken = process.env.CYBALGO_SUPABASE_ACCESS_TOKEN ?? env.CYBALGO_SUPABASE_ACCESS_TOKEN;
  const businessId = process.env.CYBALGO_BUSINESS_ID ?? env.CYBALGO_BUSINESS_ID ?? getStoredCloudBusinessId();

  if (!businessId) return null;
  return { supabaseUrl, anonKey, accessToken, businessId };
};

const quickBooksFunctionFetch = async (action: "status" | "start" | "disconnect", init: RequestInit = {}) => {
  const config = await getQuickBooksCloudIdentity();
  if (!config) {
    return {
      configured: false,
      connected: false,
      status: "missing_business",
      message: "This installation is not linked to a cloud business yet."
    } satisfies QuickBooksStatus;
  }

  const endpoint = await getQuickBooksEndpoint();
  const url = new URL(`${endpoint.replace(/\/$/, "")}/${action}`);
  url.searchParams.set("business_id", config.businessId);
  url.searchParams.set("device_id", getCurrentDeviceId());

  const response = await fetch(url.toString(), {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(config.anonKey ? { apikey: config.anonKey } : {}),
      ...(config.accessToken ? { authorization: `Bearer ${config.accessToken}` } : {}),
      ...(init.headers ?? {})
    }
  });

  const body = (await response.json().catch(() => ({}))) as QuickBooksStatus & { url?: string };
  if (!response.ok) throw new Error(body.message ?? JSON.stringify(body));
  return body;
};

const getQuickBooksStatus = async () => quickBooksFunctionFetch("status", { method: "GET" });

const connectQuickBooks = async () => {
  const data = await quickBooksFunctionFetch("start", { method: "POST" });
  if (!("url" in data) || !data.url) return { ok: false, message: data.message ?? "QuickBooks authorization URL was not returned." };
  await shell.openExternal(data.url);
  return { ok: true };
};

const disconnectQuickBooks = async () => quickBooksFunctionFetch("disconnect", { method: "POST" });

const syncQuickBooksSale = async (sale: Sale): Promise<QuickBooksSaleSyncResult> => {
  const config = await getQuickBooksCloudIdentity();
  if (!config) return { ok: false, message: "This installation is not linked to a cloud business yet." };

  const endpoint = await getQuickBooksEndpoint();
  const url = new URL(`${endpoint.replace(/\/$/, "")}/sale`);
  const response = await fetch(url.toString(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(config.anonKey ? { apikey: config.anonKey } : {}),
      ...(config.accessToken ? { authorization: `Bearer ${config.accessToken}` } : {})
    },
    body: JSON.stringify({
      businessId: config.businessId,
      deviceId: getCurrentDeviceId(),
      sale
    })
  });

  const body = (await response.json().catch(() => ({}))) as QuickBooksSaleSyncResult;
  if (!response.ok) return { ok: false, message: body.message ?? JSON.stringify(body) };
  return body;
};

const createWindow = () => {
  const window = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1080,
    minHeight: 720,
    title: "Cybalgo POS",
    icon: path.join(app.getAppPath(), "build", "icon.png"),
    autoHideMenuBar: true,
    backgroundColor: "#f6f2ea",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (!app.isPackaged) {
    window.loadURL("http://127.0.0.1:5173");
  } else {
    window.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
};

app.whenReady().then(() => {
  ipcMain.handle("receipt:print", async () => {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    if (!focusedWindow) return { ok: false };
    focusedWindow.webContents.print({ silent: false, printBackground: true });
    return { ok: true };
  });

  ipcMain.handle("db:load", async () => readDatabase());
  ipcMain.handle("db:save", async (_event, data: DatabaseSnapshot) => writeDatabase(data));
  ipcMain.handle("business-profile:save", async (_event, profile: BusinessProfile) => saveBusinessProfile(profile));
  ipcMain.handle("db:path", async () => getDatabasePath());
  ipcMain.handle("sync:status", async () => getSyncStatus());
  ipcMain.handle("sync:push", async () => pushSyncQueue());
  ipcMain.handle("license:status", async () => getLicenseStatus());
  ipcMain.handle("license:issue-local", async (_event, payload: { plan: LocalLicense["plan"]; businessName: string; source: LocalLicense["source"]; sourceRef?: string | null }) =>
    issueLocalLicense(payload.plan, payload.businessName, payload.source, payload.sourceRef ?? null)
  );
  ipcMain.handle("devices:list", async () => readDevices());
  ipcMain.handle("devices:disable-current", async () => disableCurrentDevice());
  ipcMain.handle("devices:disable", async (_event, deviceId: string) => disableDevice(deviceId));
  ipcMain.handle("entitlements:pull", async () => pullCloudEntitlements());
  ipcMain.handle("billing:stripe-checkout", async (_event, payload: BillingCheckoutPayload) => createStripeCheckout(payload));
  ipcMain.handle("cloud:link", async (_event, payload: CloudLinkPayload) => linkCloudBusiness(payload));
  ipcMain.handle("email-verification:start", async (_event, payload: EmailVerificationPayload) =>
    emailVerificationRequest("start", payload)
  );
  ipcMain.handle("email-verification:verify", async (_event, payload: EmailVerificationPayload & { code: string }) =>
    emailVerificationRequest("verify", payload)
  );
  ipcMain.handle("user-pin:email", async (_event, payload: UserPinEmailPayload) => sendUserPinEmail(payload));
  ipcMain.handle("quickbooks:status", async () => getQuickBooksStatus());
  ipcMain.handle("quickbooks:connect", async () => connectQuickBooks());
  ipcMain.handle("quickbooks:disconnect", async () => disconnectQuickBooks());
  ipcMain.handle("quickbooks:sync-sale", async (_event, sale: Sale) => syncQuickBooksSale(sale));

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
