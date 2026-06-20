type LinkPayload = {
  email?: string;
  businessName?: string;
  legalName?: string;
  ownerName?: string;
  phone?: string;
  address?: string;
  city?: string;
  stateRegion?: string;
  country?: string;
  productCode?: string;
  deviceId?: string;
  allowCreate?: boolean;
};

type LinkedBusiness = {
  businessId: string;
  businessName: string | null;
  email: string | null;
  status: string | null;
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

const normalize = (value = "") => value.trim().toLowerCase();

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42) || "cybalgo-business";

const businessBody = (payload: LinkPayload, email: string, businessName: string, status?: "trialing" | "active") => ({
  name: businessName || payload.legalName || "Cybalgo Business",
  legal_name: payload.legalName || null,
  contact_email: email || null,
  contact_phone: payload.phone || null,
  address_line1: payload.address || null,
  city: payload.city || null,
  state_region: payload.stateRegion || null,
  country: payload.country || "US",
  ...(status ? { status } : {})
});

const toLinkedBusiness = (row: { id: string; name: string; contact_email: string | null; status: string }): LinkedBusiness => ({
  businessId: row.id,
  businessName: row.name,
  email: row.contact_email,
  status: row.status
});

const findByDevice = async (deviceId: string) => {
  if (!deviceId) return null;
  const response = await supabaseRest(
    `devices?id=eq.${encodeURIComponent(deviceId)}&select=business_id,businesses(id,name,contact_email,status)&limit=1`
  );
  const rows = (await response.json()) as Array<{
    business_id: string;
    businesses?: { id: string; name: string; contact_email: string | null; status: string } | null;
  }>;
  const row = rows[0];
  if (!row) return null;
  return {
    businessId: row.business_id,
    businessName: row.businesses?.name ?? null,
    email: row.businesses?.contact_email ?? null,
    status: row.businesses?.status ?? null
  };
};

const findBusinessByEmail = async (email: string) => {
  if (!email) return null;
  const response = await supabaseRest(
    `businesses?contact_email=eq.${encodeURIComponent(email)}&select=id,name,contact_email,status&limit=1`
  );
  const rows = (await response.json()) as Array<{ id: string; name: string; contact_email: string | null; status: string }>;
  const row = rows[0];
  return row ? toLinkedBusiness(row) : null;
};

const findBusinessByName = async (businessName: string) => {
  if (!businessName) return null;
  const response = await supabaseRest(
    `businesses?name=ilike.${encodeURIComponent(businessName)}&select=id,name,contact_email,status&limit=1`
  );
  const rows = (await response.json()) as Array<{ id: string; name: string; contact_email: string | null; status: string }>;
  const row = rows[0];
  return row ? toLinkedBusiness(row) : null;
};

const updateBusinessProfile = async (businessId: string, payload: LinkPayload, email: string, businessName: string) => {
  await supabaseRest(`businesses?id=eq.${encodeURIComponent(businessId)}`, {
    method: "PATCH",
    body: JSON.stringify(businessBody(payload, email, businessName))
  });
};

const createBusiness = async (payload: LinkPayload, email: string, businessName: string) => {
  const response = await supabaseRest("businesses?select=id,name,contact_email,status", {
    method: "POST",
    headers: { prefer: "return=representation" },
    body: JSON.stringify({
      ...businessBody(payload, email, businessName, "trialing"),
      slug: `${slugify(businessName || payload.legalName || email)}-${crypto.randomUUID().slice(0, 8)}`
    })
  });
  const rows = (await response.json()) as Array<{ id: string; name: string; contact_email: string | null; status: string }>;
  const row = rows[0];
  if (!row) throw new Error("Could not create cloud business.");
  return toLinkedBusiness(row);
};

const attachDevice = async (businessId: string, deviceId: string, ownerName?: string) => {
  if (!deviceId) return;
  await supabaseRest("devices?on_conflict=id", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      id: deviceId,
      business_id: businessId,
      name: ownerName ? `${ownerName} computer` : "Cybalgo POS desktop",
      platform: "desktop",
      status: "active",
      last_seen_at: new Date().toISOString(),
      deactivated_at: null
    })
  });
};

const ensureBusiness = async (payload: LinkPayload, email: string, businessName: string, allowCreate: boolean) => {
  const deviceId = payload.deviceId?.trim() ?? "";
  const business =
    (await findByDevice(deviceId)) ??
    (await findBusinessByEmail(email)) ??
    (await findBusinessByName(businessName)) ??
    (allowCreate ? await createBusiness(payload, email, businessName) : null);

  if (!business?.businessId) return null;
  await updateBusinessProfile(business.businessId, payload, email, businessName);
  if (deviceId) await attachDevice(business.businessId, deviceId, payload.ownerName);
  return business;
};

const activateWithProductCode = async (payload: LinkPayload, business: LinkedBusiness) => {
  const productCode = payload.productCode?.trim().toUpperCase();
  if (!productCode) return null;

  const codeResponse = await supabaseRest(
    `plan_activation_codes?code=eq.${encodeURIComponent(productCode)}&status=eq.active&select=id,plan_id,redeemed_count,max_redemptions,expires_at&limit=1`
  );
  const codes = (await codeResponse.json()) as Array<{
    id: string;
    plan_id: string;
    redeemed_count: number;
    max_redemptions: number | null;
    expires_at: string | null;
  }>;
  const code = codes[0];
  if (!code) throw new Error("Invalid product code.");
  if (code.expires_at && new Date(code.expires_at).getTime() < Date.now()) throw new Error("This product code has expired.");

  const redemptionResponse = await supabaseRest(
    `plan_activation_code_redemptions?code_id=eq.${encodeURIComponent(code.id)}&business_id=eq.${encodeURIComponent(business.businessId)}&select=id&limit=1`
  );
  const existingRedemptions = (await redemptionResponse.json()) as Array<{ id: string }>;
  const alreadyRedeemedByBusiness = Boolean(existingRedemptions[0]);
  if (!alreadyRedeemedByBusiness && code.max_redemptions !== null && code.redeemed_count >= code.max_redemptions) {
    throw new Error("This product code has reached its activation limit.");
  }

  const planResponse = await supabaseRest(`plans?id=eq.${code.plan_id}&select=id,code&limit=1`);
  const plans = (await planResponse.json()) as Array<{ id: string; code: "starter" | "growth" | "pro" }>;
  const plan = plans[0];
  if (!plan) throw new Error("The product code plan is not configured.");

  const validUntil = addDays(new Date(), 365);
  const graceUntil = addDays(validUntil, 7);
  await supabaseRest("business_subscriptions?on_conflict=business_id", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      business_id: business.businessId,
      plan_id: plan.id,
      status: "active",
      billing_interval: "yearly",
      provider: "offline_code",
      provider_subscription_id: productCode,
      current_period_ends_at: validUntil.toISOString(),
      updated_at: new Date().toISOString()
    })
  });

  await supabaseRest(`businesses?id=eq.${encodeURIComponent(business.businessId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "active" })
  });

  if (!alreadyRedeemedByBusiness) {
    await supabaseRest("plan_activation_code_redemptions", {
      method: "POST",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({
        code_id: code.id,
        business_id: business.businessId
      })
    });

    await supabaseRest(`plan_activation_codes?id=eq.${encodeURIComponent(code.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ redeemed_count: code.redeemed_count + 1 })
    });
  }

  if (payload.deviceId) {
    await attachDevice(business.businessId, payload.deviceId, payload.ownerName);
    const licenseResponse = await supabaseRest(
      `local_licenses?business_id=eq.${encodeURIComponent(business.businessId)}&device_id=eq.${encodeURIComponent(payload.deviceId)}&source=eq.offline_code&source_ref=eq.${encodeURIComponent(productCode)}&select=id&limit=1`
    );
    const existingLicenses = (await licenseResponse.json()) as Array<{ id: string }>;
    const licenseBody = {
      business_id: business.businessId,
      device_id: payload.deviceId,
      plan_id: plan.id,
      plan_code: plan.code,
      source: "offline_code",
      source_ref: productCode,
      status: "active",
      valid_until: validUntil.toISOString(),
      grace_until: graceUntil.toISOString(),
      last_checked_at: new Date().toISOString()
    };

    if (existingLicenses[0]) {
      await supabaseRest(`local_licenses?id=eq.${encodeURIComponent(existingLicenses[0].id)}`, {
        method: "PATCH",
        body: JSON.stringify(licenseBody)
      });
    } else {
      await supabaseRest("local_licenses", {
        method: "POST",
        headers: { prefer: "return=minimal" },
        body: JSON.stringify(licenseBody)
      });
    }
  }

  return {
    ...business,
    status: "active",
    planCode: plan.code,
    validUntil: validUntil.toISOString(),
    graceUntil: graceUntil.toISOString()
  };
};

Deno.serve(async (request) => {
  try {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (request.method !== "POST") return json({ ok: false, message: "Method not allowed." }, 405);

    const payload = (await request.json().catch(() => ({}))) as LinkPayload;
    const email = normalize(payload.email);
    const businessName = payload.businessName?.trim() ?? "";
    const hasProductCode = Boolean(payload.productCode?.trim());

    if (!email || !businessName) {
      return json({ ok: false, message: "Business name and email are required for cloud registration." }, 400);
    }

    const business = await ensureBusiness(payload, email, businessName, Boolean(payload.allowCreate || hasProductCode));
    if (!business?.businessId) {
      return json({
        ok: false,
        message: "No cloud business was found for this device or business email. Register the business online first."
      }, 404);
    }

    if (hasProductCode) {
      const activated = await activateWithProductCode(payload, business);
      return json({ ok: true, ...activated });
    }

    return json({ ok: true, ...business });
  } catch (error) {
    console.error(error);
    return json({ ok: false, message: error instanceof Error ? error.message : String(error) }, 500);
  }
});
