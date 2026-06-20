type SyncEventPayload = {
  local_event_id: number;
  entity: string;
  entity_id: string;
  operation: string;
  payload: unknown;
  created_at: string;
};

type DesktopSyncPayload = {
  action?: "push" | "entitlements" | "disable_device";
  businessId?: string;
  deviceId?: string;
  targetDeviceId?: string;
  events?: SyncEventPayload[];
};

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS"
};

const rawSupabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseUrl = rawSupabaseUrl.startsWith("http")
  ? rawSupabaseUrl
  : "https://efawjpdzpjvqsuhaqtwk.supabase.co";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" }
  });

const supabaseRest = async (path: string, init: RequestInit = {}) => {
  if (!supabaseUrl || !serviceRoleKey) throw new Error("Supabase backend is not configured.");
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      "content-type": "application/json",
      ...(init.headers ?? {})
    }
  });

  if (!response.ok) throw new Error(await response.text());
  return response;
};

const requireLinkedActiveDevice = async (businessId: string, deviceId: string) => {
  const response = await supabaseRest(
    `devices?id=eq.${encodeURIComponent(deviceId)}&business_id=eq.${encodeURIComponent(businessId)}&select=id,status&limit=1`
  );
  const rows = (await response.json()) as Array<{ id: string; status: "active" | "disabled" }>;
  const device = rows[0];
  if (!device) throw new Error("This desktop installation is not linked to the cloud business.");
  if (device.status !== "active") throw new Error("This device is disabled.");
  return device;
};

const touchDevice = async (businessId: string, deviceId: string) => {
  await supabaseRest(`devices?id=eq.${encodeURIComponent(deviceId)}&business_id=eq.${encodeURIComponent(businessId)}`, {
    method: "PATCH",
    body: JSON.stringify({ last_seen_at: new Date().toISOString() })
  });
};

const pushEvents = async (payload: DesktopSyncPayload) => {
  const businessId = payload.businessId?.trim() ?? "";
  const deviceId = payload.deviceId?.trim() ?? "";
  if (!businessId || !deviceId) return json({ ok: false, message: "businessId and deviceId are required." }, 400);

  await requireLinkedActiveDevice(businessId, deviceId);
  await touchDevice(businessId, deviceId);

  const events = (payload.events ?? []).slice(0, 100);
  if (events.length === 0) return json({ ok: true, pushed: 0, failed: [] });

  const rows = events.map((event) => ({
    local_event_id: event.local_event_id,
    business_id: businessId,
    device_id: deviceId,
    entity: event.entity,
    entity_id: event.entity_id,
    operation: event.operation,
    payload: event.payload ?? {},
    created_at: event.created_at
  }));

  await supabaseRest("sync_events?on_conflict=business_id,device_id,local_event_id", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows)
  });

  return json({ ok: true, pushed: rows.length, failed: [] });
};

const entitlements = async (payload: DesktopSyncPayload) => {
  const businessId = payload.businessId?.trim() ?? "";
  const deviceId = payload.deviceId?.trim() ?? "";
  if (!businessId || !deviceId) return json({ ok: false, message: "businessId and deviceId are required." }, 400);

  await requireLinkedActiveDevice(businessId, deviceId);
  await touchDevice(businessId, deviceId);

  const devicesResponse = await supabaseRest(
    `devices?business_id=eq.${encodeURIComponent(businessId)}&select=id,name,platform,status,activated_at,last_seen_at,deactivated_at&order=last_seen_at.desc`
  );
  const licensesResponse = await supabaseRest(
    `local_licenses?business_id=eq.${encodeURIComponent(businessId)}&select=device_id,plan_code,source,source_ref,status,valid_until,grace_until,last_checked_at,issued_at&order=issued_at.desc`
  );

  return json({
    ok: true,
    devices: await devicesResponse.json(),
    licenses: await licensesResponse.json()
  });
};

const disableDevice = async (payload: DesktopSyncPayload) => {
  const businessId = payload.businessId?.trim() ?? "";
  const deviceId = payload.deviceId?.trim() ?? "";
  const targetDeviceId = payload.targetDeviceId?.trim() ?? "";
  if (!businessId || !deviceId || !targetDeviceId) {
    return json({ ok: false, message: "businessId, deviceId, and targetDeviceId are required." }, 400);
  }

  await requireLinkedActiveDevice(businessId, deviceId);
  const now = new Date().toISOString();
  await supabaseRest(`devices?id=eq.${encodeURIComponent(targetDeviceId)}&business_id=eq.${encodeURIComponent(businessId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "disabled", deactivated_at: now, last_seen_at: now })
  });

  return json({ ok: true });
};

Deno.serve(async (request) => {
  try {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (request.method !== "POST") return json({ ok: false, message: "Method not allowed." }, 405);

    const payload = (await request.json().catch(() => ({}))) as DesktopSyncPayload;
    if (payload.action === "push") return await pushEvents(payload);
    if (payload.action === "entitlements") return await entitlements(payload);
    if (payload.action === "disable_device") return await disableDevice(payload);

    return json({ ok: false, message: "Unknown desktop sync action." }, 400);
  } catch (error) {
    console.error(error);
    return json({ ok: false, message: error instanceof Error ? error.message : String(error) }, 500);
  }
});
