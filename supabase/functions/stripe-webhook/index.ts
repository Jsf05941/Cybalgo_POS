import Stripe from "https://esm.sh/stripe@17.7.0?target=deno";

const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
const rawSupabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseUrl = rawSupabaseUrl.startsWith("http")
  ? rawSupabaseUrl
  : "https://efawjpdzpjvqsuhaqtwk.supabase.co";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const getStripe = () =>
  new Stripe(stripeSecretKey, {
    apiVersion: "2024-12-18.acacia"
  });

const supabaseRest = async (path: string, init: RequestInit = {}) => {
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

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const activateCheckoutSession = async (session: Stripe.Checkout.Session) => {
  const checkoutId = session.metadata?.checkout_id;
  if (!checkoutId || !session.subscription) return;

  const checkoutResponse = await supabaseRest(
    `stripe_checkout_sessions?id=eq.${checkoutId}&select=id,business_id,plan_id,plan_code,billing_interval,device_id,business_payload`
  );
  const checkoutRows = (await checkoutResponse.json()) as Array<{
    id: string;
    business_id: string | null;
    plan_id: string;
    plan_code: "starter" | "growth" | "pro";
    billing_interval: "monthly" | "yearly";
    device_id: string | null;
    business_payload: {
      businessName?: string;
      legalName?: string;
      ownerName?: string;
      email?: string;
      phone?: string;
      address?: string;
      city?: string;
      stateRegion?: string;
      country?: string;
    };
  }>;
  const checkout = checkoutRows[0];
  if (!checkout) return;

  let businessId = checkout.business_id;
  const payload = checkout.business_payload ?? {};
  if (!businessId) {
    const baseSlug = slugify(payload.businessName ?? payload.legalName ?? `cybalgo-${checkout.id}`);
    const businessesResponse = await supabaseRest("businesses?select=id", {
      method: "POST",
      headers: { prefer: "return=representation" },
      body: JSON.stringify({
        name: payload.businessName ?? payload.legalName ?? "Cybalgo Business",
        slug: `${baseSlug}-${checkout.id.slice(0, 8)}`,
        legal_name: payload.legalName ?? null,
        contact_email: payload.email ?? null,
        contact_phone: payload.phone ?? null,
        address_line1: payload.address ?? null,
        city: payload.city ?? null,
        state_region: payload.stateRegion ?? null,
        country: payload.country ?? "US",
        status: "active"
      })
    });
    const businesses = (await businessesResponse.json()) as Array<{ id: string }>;
    businessId = businesses[0]?.id ?? null;
  }
  if (!businessId) return;

  const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
  const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
  const periodEnd = subscription.current_period_end
    ? new Date(subscription.current_period_end * 1000)
    : addDays(new Date(), checkout.billing_interval === "yearly" ? 365 : 30);

  await supabaseRest(`businesses?id=eq.${businessId}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "active" })
  });

  await supabaseRest("business_subscriptions?on_conflict=business_id", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({
      business_id: businessId,
      plan_id: checkout.plan_id,
      status: subscription.status === "active" || subscription.status === "trialing" ? subscription.status : "past_due",
      billing_interval: checkout.billing_interval,
      provider: "stripe",
      provider_customer_id: customerId,
      provider_subscription_id: subscription.id,
      current_period_ends_at: periodEnd.toISOString(),
      updated_at: new Date().toISOString()
    })
  });

  if (checkout.device_id) {
    await supabaseRest("devices?on_conflict=id", {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        id: checkout.device_id,
        business_id: businessId,
        name: payload.ownerName ? `${payload.ownerName} computer` : "Primary computer",
        platform: "desktop",
        status: "active",
        last_seen_at: new Date().toISOString()
      })
    });

    await supabaseRest("local_licenses", {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        business_id: businessId,
        device_id: checkout.device_id,
        plan_id: checkout.plan_id,
        plan_code: checkout.plan_code,
        source: "stripe",
        source_ref: subscription.id,
        status: "active",
        valid_until: periodEnd.toISOString(),
        grace_until: addDays(periodEnd, 7).toISOString(),
        last_checked_at: new Date().toISOString()
      })
    });
  }

  await supabaseRest(`stripe_checkout_sessions?id=eq.${checkout.id}`, {
    method: "PATCH",
    body: JSON.stringify({
      business_id: businessId,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscription.id,
      status: "completed",
      completed_at: new Date().toISOString()
    })
  });
};

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!stripeSecretKey || !webhookSecret || !supabaseUrl || !serviceRoleKey) {
    return new Response("Webhook is not configured", { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(await request.text(), signature, webhookSecret);
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "Invalid signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    await activateCheckoutSession(event.data.object as Stripe.Checkout.Session);
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { "content-type": "application/json" }
  });
});
