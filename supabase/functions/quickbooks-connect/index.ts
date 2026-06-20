type JsonRecord = Record<string, unknown>;
type PosSale = {
  id: string;
  createdAt: string;
  method: "Cash" | "Card";
  total: number;
  status?: "completed" | "edited" | "voided";
  items: Array<{
    id: string;
    name: string;
    itemType?: "product" | "service";
    sku?: string;
    price: number;
    quantity: number;
  }>;
  customer?: {
    name: string;
    phone?: string;
    email?: string;
  };
};

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS"
};

const rawSupabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseUrl = rawSupabaseUrl.startsWith("http")
  ? rawSupabaseUrl
  : "https://efawjpdzpjvqsuhaqtwk.supabase.co";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const clientId = Deno.env.get("QUICKBOOKS_CLIENT_ID") ?? "";
const clientSecret = Deno.env.get("QUICKBOOKS_CLIENT_SECRET") ?? "";
const redirectUri =
  Deno.env.get("QUICKBOOKS_REDIRECT_URI") ??
  "https://efawjpdzpjvqsuhaqtwk.supabase.co/functions/v1/quickbooks-connect/callback";
const quickbooksEnvironment = (Deno.env.get("QUICKBOOKS_ENVIRONMENT") ?? "production").toLowerCase() === "sandbox"
  ? "sandbox"
  : "production";

const accountingScope = "com.intuit.quickbooks.accounting";
const authorizeUrl = "https://appcenter.intuit.com/connect/oauth2";
const tokenUrl = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" }
  });

const html = (title: string, message: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font-family:Inter,Arial,sans-serif;background:#f6f2ea;color:#10202b;display:grid;place-items:center;min-height:100vh;margin:0}.card{background:white;border:1px solid #ddd4c5;border-radius:16px;box-shadow:0 20px 60px rgba(31,45,38,.14);max-width:560px;padding:32px}h1{margin:0 0 12px;color:#1e473c}p{line-height:1.5}.muted{color:#5d6b6d}</style></head><body><main class="card"><h1>${title}</h1><p>${message}</p><p class="muted">Vous pouvez fermer cette page et revenir dans Cybalgo POS.</p></main></body></html>`,
    { status, headers: { ...corsHeaders, "content-type": "text/html; charset=utf-8" } }
  );

const requireBackendConfig = () => {
  if (!supabaseUrl || !serviceRoleKey) throw new Error("Supabase service role is not configured.");
};

const quickbooksConfigured = () => Boolean(clientId && clientSecret && redirectUri);

const supabaseRest = async (path: string, init: RequestInit = {}) => {
  requireBackendConfig();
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

const parseBusinessRequest = async (request: Request, url: URL) => {
  if (request.method === "GET") {
    return {
      businessId: url.searchParams.get("business_id") ?? "",
      deviceId: url.searchParams.get("device_id") ?? ""
    };
  }

  const payload = (await request.json().catch(() => ({}))) as { businessId?: string; business_id?: string; deviceId?: string; device_id?: string };
  return {
    businessId: payload.businessId ?? payload.business_id ?? url.searchParams.get("business_id") ?? "",
    deviceId: payload.deviceId ?? payload.device_id ?? url.searchParams.get("device_id") ?? ""
  };
};

const getConnection = async (businessId: string) => {
  const response = await supabaseRest(
    `quickbooks_connections?business_id=eq.${encodeURIComponent(businessId)}&select=realm_id,environment,status,connected_at,disconnected_at,last_error&limit=1`
  );
  const rows = (await response.json()) as Array<{
    realm_id: string | null;
    environment: string;
    status: string;
    connected_at: string | null;
    disconnected_at: string | null;
    last_error: string | null;
  }>;
  return rows[0] ?? null;
};

const statusResponse = async (businessId: string) => {
  if (!businessId) return json({ configured: quickbooksConfigured(), connected: false, status: "missing_business" }, 400);
  if (!quickbooksConfigured()) {
    return json({
      configured: false,
      connected: false,
      status: "not_configured",
      message: "QuickBooks OAuth secrets are not configured."
    });
  }

  const connection = await getConnection(businessId);
  return json({
    configured: true,
    connected: connection?.status === "connected",
    status: connection?.status ?? "disconnected",
    realmId: connection?.realm_id ?? null,
    environment: connection?.environment ?? quickbooksEnvironment,
    connectedAt: connection?.connected_at ?? null,
    disconnectedAt: connection?.disconnected_at ?? null,
    lastError: connection?.last_error ?? null
  });
};

const startOAuth = async (businessId: string, deviceId: string) => {
  if (!businessId) return json({ message: "Missing business_id." }, 400);
  if (!quickbooksConfigured()) return json({ message: "QuickBooks OAuth secrets are not configured." }, 500);

  const state = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await supabaseRest("quickbooks_oauth_states", {
    method: "POST",
    headers: { prefer: "return=minimal" },
    body: JSON.stringify({
      state,
      business_id: businessId,
      device_id: deviceId || null,
      expires_at: expiresAt
    })
  });

  const url = new URL(authorizeUrl);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", accountingScope);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);

  return json({ url: url.toString(), expiresAt });
};

const exchangeCode = async (code: string) => {
  const credentials = btoa(`${clientId}:${clientSecret}`);
  const body = new URLSearchParams();
  body.set("grant_type", "authorization_code");
  body.set("code", code);
  body.set("redirect_uri", redirectUri);

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      accept: "application/json",
      authorization: `Basic ${credentials}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body
  });

  const payload = (await response.json().catch(() => ({}))) as JsonRecord;
  if (!response.ok) throw new Error(String(payload.error_description ?? payload.error ?? "QuickBooks token exchange failed."));
  return payload;
};

const callback = async (url: URL) => {
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const realmId = url.searchParams.get("realmId") ?? "";
  const oauthError = url.searchParams.get("error_description") ?? url.searchParams.get("error");

  if (oauthError) return html("Connexion QuickBooks refusee", oauthError, 400);
  if (!state || !code || !realmId) return html("Connexion QuickBooks incomplete", "Le retour OAuth ne contient pas toutes les informations requises.", 400);

  const stateResponse = await supabaseRest(
    `quickbooks_oauth_states?state=eq.${encodeURIComponent(state)}&select=state,business_id,expires_at,used_at&limit=1`
  );
  const states = (await stateResponse.json()) as Array<{ state: string; business_id: string; expires_at: string; used_at: string | null }>;
  const stateRow = states[0];
  if (!stateRow) return html("Connexion QuickBooks expiree", "La session de connexion est introuvable.", 400);
  if (stateRow.used_at) return html("Connexion QuickBooks deja utilisee", "Cette session de connexion a deja ete traitee.", 400);
  if (new Date(stateRow.expires_at).getTime() < Date.now()) return html("Connexion QuickBooks expiree", "Veuillez recommencer depuis Cybalgo POS.", 400);

  const token = await exchangeCode(code);
  const now = Date.now();
  const accessExpiresIn = Number(token.expires_in ?? 3600);
  const refreshExpiresIn = Number(token.x_refresh_token_expires_in ?? 8726400);

  await supabaseRest(`quickbooks_oauth_states?state=eq.${encodeURIComponent(state)}`, {
    method: "PATCH",
    body: JSON.stringify({ used_at: new Date().toISOString() })
  });

  await supabaseRest("quickbooks_connections?on_conflict=business_id", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      business_id: stateRow.business_id,
      realm_id: realmId,
      environment: quickbooksEnvironment,
      status: "connected",
      access_token: token.access_token ?? null,
      refresh_token: token.refresh_token ?? null,
      access_token_expires_at: new Date(now + accessExpiresIn * 1000).toISOString(),
      refresh_token_expires_at: new Date(now + refreshExpiresIn * 1000).toISOString(),
      connected_at: new Date().toISOString(),
      disconnected_at: null,
      last_error: null,
      updated_at: new Date().toISOString()
    })
  });

  return html("QuickBooks connecte", "Votre compte QuickBooks est maintenant connecte a Cybalgo POS.");
};

const disconnect = async (businessId: string) => {
  if (!businessId) return json({ message: "Missing business_id." }, 400);
  await supabaseRest(`quickbooks_connections?business_id=eq.${encodeURIComponent(businessId)}`, {
    method: "PATCH",
    body: JSON.stringify({
      status: "disconnected",
      access_token: null,
      refresh_token: null,
      disconnected_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
  });
  return statusResponse(businessId);
};

const quickBooksBaseUrl = () =>
  quickbooksEnvironment === "sandbox"
    ? "https://sandbox-quickbooks.api.intuit.com"
    : "https://quickbooks.api.intuit.com";

const escapeQuickBooksQuery = (value: string) => value.replace(/'/g, "\\'");

const refreshConnectionToken = async (connection: { business_id: string; refresh_token: string | null }) => {
  if (!connection.refresh_token) throw new Error("QuickBooks refresh token is missing.");
  const credentials = btoa(`${clientId}:${clientSecret}`);
  const body = new URLSearchParams();
  body.set("grant_type", "refresh_token");
  body.set("refresh_token", connection.refresh_token);

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      accept: "application/json",
      authorization: `Basic ${credentials}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body
  });
  const token = (await response.json().catch(() => ({}))) as JsonRecord;
  if (!response.ok) throw new Error(String(token.error_description ?? token.error ?? "QuickBooks token refresh failed."));

  const now = Date.now();
  const accessExpiresIn = Number(token.expires_in ?? 3600);
  const refreshExpiresIn = Number(token.x_refresh_token_expires_in ?? 8726400);
  await supabaseRest(`quickbooks_connections?business_id=eq.${encodeURIComponent(connection.business_id)}`, {
    method: "PATCH",
    body: JSON.stringify({
      access_token: token.access_token ?? null,
      refresh_token: token.refresh_token ?? connection.refresh_token,
      access_token_expires_at: new Date(now + accessExpiresIn * 1000).toISOString(),
      refresh_token_expires_at: new Date(now + refreshExpiresIn * 1000).toISOString(),
      updated_at: new Date().toISOString()
    })
  });

  return String(token.access_token ?? "");
};

const getQuickBooksConnectionForSync = async (businessId: string) => {
  const response = await supabaseRest(
    `quickbooks_connections?business_id=eq.${encodeURIComponent(businessId)}&status=eq.connected&select=business_id,realm_id,access_token,refresh_token,access_token_expires_at&limit=1`
  );
  const rows = (await response.json()) as Array<{
    business_id: string;
    realm_id: string | null;
    access_token: string | null;
    refresh_token: string | null;
    access_token_expires_at: string | null;
  }>;
  const connection = rows[0];
  if (!connection?.realm_id) throw new Error("QuickBooks is not connected.");

  const expiresAt = connection.access_token_expires_at ? new Date(connection.access_token_expires_at).getTime() : 0;
  const shouldRefresh = !connection.access_token || expiresAt < Date.now() + 2 * 60 * 1000;
  const accessToken = shouldRefresh ? await refreshConnectionToken(connection) : connection.access_token;
  if (!accessToken) throw new Error("QuickBooks access token is missing.");
  return { realmId: connection.realm_id, accessToken };
};

const quickBooksRequest = async (realmId: string, accessToken: string, path: string, init: RequestInit = {}) => {
  const response = await fetch(`${quickBooksBaseUrl()}/v3/company/${realmId}${path}`, {
    ...init,
    headers: {
      accept: "application/json",
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
      ...(init.headers ?? {})
    }
  });
  const payload = (await response.json().catch(() => ({}))) as JsonRecord;
  if (!response.ok) throw new Error(JSON.stringify(payload));
  return payload;
};

const quickBooksQuery = async (realmId: string, accessToken: string, query: string) => {
  const path = `/query?query=${encodeURIComponent(query)}&minorversion=75`;
  return quickBooksRequest(realmId, accessToken, path);
};

const getIncomeAccountRef = async (realmId: string, accessToken: string) => {
  const payload = await quickBooksQuery(realmId, accessToken, "select * from Account where AccountType = 'Income' startposition 1 maxresults 1");
  const accounts = ((payload.QueryResponse as JsonRecord | undefined)?.Account ?? []) as Array<{ Id: string; Name: string }>;
  const account = accounts[0];
  if (!account) throw new Error("No QuickBooks income account found.");
  return { value: account.Id, name: account.Name };
};

const getOrCreateItem = async (
  realmId: string,
  accessToken: string,
  incomeAccountRef: { value: string; name: string },
  item: { name: string; itemType?: "product" | "service"; sku?: string }
) => {
  const name = (item.sku || item.name).slice(0, 100);
  const queryPayload = await quickBooksQuery(
    realmId,
    accessToken,
    `select * from Item where Name = '${escapeQuickBooksQuery(name)}' startposition 1 maxresults 1`
  );
  const existing = (((queryPayload.QueryResponse as JsonRecord | undefined)?.Item ?? []) as Array<{ Id: string; Name: string }>)[0];
  if (existing) return { value: existing.Id, name: existing.Name };

  const createPayload = await quickBooksRequest(realmId, accessToken, "/item?minorversion=75", {
    method: "POST",
    body: JSON.stringify({
      Name: name,
      Type: item.itemType === "product" ? "NonInventory" : "Service",
      IncomeAccountRef: incomeAccountRef
    })
  });
  const created = createPayload.Item as { Id: string; Name: string };
  return { value: created.Id, name: created.Name };
};

const getOrCreateCustomer = async (realmId: string, accessToken: string, customer?: PosSale["customer"]) => {
  const displayName = customer?.name?.trim();
  if (!displayName) return null;

  const queryPayload = await quickBooksQuery(
    realmId,
    accessToken,
    `select * from Customer where DisplayName = '${escapeQuickBooksQuery(displayName)}' startposition 1 maxresults 1`
  );
  const existing = (((queryPayload.QueryResponse as JsonRecord | undefined)?.Customer ?? []) as Array<{ Id: string; DisplayName: string }>)[0];
  if (existing) return { value: existing.Id, name: existing.DisplayName };

  const createPayload = await quickBooksRequest(realmId, accessToken, "/customer?minorversion=75", {
    method: "POST",
    body: JSON.stringify({
      DisplayName: displayName,
      PrimaryEmailAddr: customer?.email ? { Address: customer.email } : undefined,
      PrimaryPhone: customer?.phone ? { FreeFormNumber: customer.phone } : undefined
    })
  });
  const created = createPayload.Customer as { Id: string; DisplayName: string };
  return { value: created.Id, name: created.DisplayName };
};

const syncSaleToQuickBooks = async (businessId: string, sale: PosSale) => {
  if (!businessId) return json({ ok: false, message: "Missing business_id." }, 400);
  if (!sale?.id || !Array.isArray(sale.items)) return json({ ok: false, message: "Missing sale payload." }, 400);
  if (sale.status === "voided") return json({ ok: false, message: "Voided sales are not synced to QuickBooks." }, 400);

  const previousResponse = await supabaseRest(
    `quickbooks_sale_sync?business_id=eq.${encodeURIComponent(businessId)}&sale_id=eq.${encodeURIComponent(sale.id)}&select=status,quickbooks_sales_receipt_id&limit=1`
  );
  const previousRows = (await previousResponse.json()) as Array<{ status: string; quickbooks_sales_receipt_id: string | null }>;
  const previous = previousRows[0];
  if (previous?.status === "synced" && previous.quickbooks_sales_receipt_id) {
    return json({ ok: true, quickBooksId: previous.quickbooks_sales_receipt_id, syncedAt: new Date().toISOString() });
  }

  await supabaseRest("quickbooks_sale_sync?on_conflict=business_id,sale_id", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      business_id: businessId,
      sale_id: sale.id,
      status: "pending",
      payload: sale,
      updated_at: new Date().toISOString()
    })
  });

  try {
    const { realmId, accessToken } = await getQuickBooksConnectionForSync(businessId);
    const incomeAccountRef = await getIncomeAccountRef(realmId, accessToken);
    const customerRef = await getOrCreateCustomer(realmId, accessToken, sale.customer);
    const lineItems: JsonRecord[] = [];
    let lineTotal = 0;

    for (const item of sale.items) {
      const quantity = Number(item.quantity || 1);
      const amount = Math.round(Number(item.price || 0) * quantity * 100) / 100;
      const itemRef = await getOrCreateItem(realmId, accessToken, incomeAccountRef, item);
      lineTotal += amount;
      lineItems.push({
        DetailType: "SalesItemLineDetail",
        Amount: amount,
        Description: item.name,
        SalesItemLineDetail: {
          ItemRef: itemRef,
          Qty: quantity,
          UnitPrice: Number(item.price || 0)
        }
      });
    }

    const adjustment = Math.round((Number(sale.total || 0) - lineTotal) * 100) / 100;
    if (Math.abs(adjustment) >= 0.01) {
      const adjustmentRef = await getOrCreateItem(realmId, accessToken, incomeAccountRef, {
        name: "Cybalgo POS Tax/Adjustment",
        itemType: "service"
      });
      lineItems.push({
        DetailType: "SalesItemLineDetail",
        Amount: adjustment,
        Description: "Cybalgo POS tax, discount, or rounding adjustment",
        SalesItemLineDetail: {
          ItemRef: adjustmentRef,
          Qty: 1,
          UnitPrice: adjustment
        }
      });
    }

    const salesReceiptPayload: JsonRecord = {
      DocNumber: sale.id,
      TxnDate: new Date(sale.createdAt).toISOString().slice(0, 10),
      PrivateNote: `Cybalgo POS ${sale.id} - ${sale.method}`,
      Line: lineItems
    };
    if (customerRef) salesReceiptPayload.CustomerRef = customerRef;

    const qboResponse = await quickBooksRequest(realmId, accessToken, "/salesreceipt?minorversion=75", {
      method: "POST",
      body: JSON.stringify(salesReceiptPayload)
    });
    const quickBooksId = String((qboResponse.SalesReceipt as JsonRecord | undefined)?.Id ?? "");
    const syncedAt = new Date().toISOString();

    await supabaseRest(`quickbooks_sale_sync?business_id=eq.${encodeURIComponent(businessId)}&sale_id=eq.${encodeURIComponent(sale.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "synced",
        quickbooks_sales_receipt_id: quickBooksId,
        error_message: null,
        synced_at: syncedAt,
        updated_at: syncedAt
      })
    });

    return json({ ok: true, quickBooksId, syncedAt });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await supabaseRest(`quickbooks_sale_sync?business_id=eq.${encodeURIComponent(businessId)}&sale_id=eq.${encodeURIComponent(sale.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "failed",
        error_message: message,
        updated_at: new Date().toISOString()
      })
    });
    return json({ ok: false, message }, 500);
  }
};

Deno.serve(async (request) => {
  try {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

    const url = new URL(request.url);
    const action = url.pathname.split("/").filter(Boolean).pop() ?? "status";
    if (request.method === "POST" && action === "sale") {
      const payload = (await request.json().catch(() => ({}))) as { businessId?: string; business_id?: string; sale?: PosSale };
      return syncSaleToQuickBooks(payload.businessId ?? payload.business_id ?? "", payload.sale as PosSale);
    }

    const { businessId, deviceId } = await parseBusinessRequest(request, url);

    if (request.method === "GET" && action === "callback") return callback(url);
    if (request.method === "GET" && action === "status") return statusResponse(businessId);
    if (request.method === "POST" && action === "start") return startOAuth(businessId, deviceId);
    if (request.method === "POST" && action === "disconnect") return disconnect(businessId);

    return json({ message: "Not found." }, 404);
  } catch (error) {
    console.error(error);
    return json({ message: error instanceof Error ? error.message : String(error) }, 500);
  }
});
