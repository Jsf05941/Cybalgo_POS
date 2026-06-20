import Stripe from "https://esm.sh/stripe@17.7.0?target=deno";

type CheckoutPayload = {
  plan: "starter" | "growth" | "pro";
  interval?: "monthly" | "yearly";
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
  businessId?: string;
};

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS"
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" }
  });

const rawSupabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseUrl = rawSupabaseUrl.startsWith("http")
  ? rawSupabaseUrl
  : "https://efawjpdzpjvqsuhaqtwk.supabase.co";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const normalizeUrl = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return trimmed.startsWith("http://") || trimmed.startsWith("https://") ? trimmed : `https://${trimmed}`;
};
const successUrl = normalizeUrl(Deno.env.get("CYBALGO_CHECKOUT_SUCCESS_URL") ?? "https://cybalgo-pay.vercel.app/billing/success");
const cancelUrl = normalizeUrl(Deno.env.get("CYBALGO_CHECKOUT_CANCEL_URL") ?? "https://cybalgo-pay.vercel.app/billing/cancel");
const TRIAL_PERIOD_DAYS = 7;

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

Deno.serve(async (request) => {
  try {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (request.method !== "POST") return json({ message: "Method not allowed" }, 405);
    if (!supabaseUrl || !serviceRoleKey || !stripeSecretKey) return json({ message: "Billing backend is not configured." }, 500);

    const payload = (await request.json()) as CheckoutPayload;
    if (!payload.plan || !payload.email || !payload.businessName) return json({ message: "Missing checkout information." }, 400);

    const interval = payload.interval ?? "monthly";
    const plansResponse = await supabaseRest(
      `plans?code=eq.${encodeURIComponent(payload.plan)}&active=eq.true&select=id,code,name,stripe_monthly_price_id,stripe_yearly_price_id`
    );
    const plans = (await plansResponse.json()) as Array<{
      id: string;
      code: string;
      name: string;
      stripe_monthly_price_id: string | null;
      stripe_yearly_price_id: string | null;
    }>;
    const plan = plans[0];
    if (!plan) return json({ message: "Unknown plan." }, 404);

    const priceId = interval === "yearly" ? plan.stripe_yearly_price_id : plan.stripe_monthly_price_id;
    if (!priceId) return json({ message: `Stripe price is not configured for ${plan.code}/${interval}.` }, 400);

    const checkoutResponse = await supabaseRest("stripe_checkout_sessions?select=id", {
      method: "POST",
      headers: { prefer: "return=representation" },
      body: JSON.stringify({
        business_id: payload.businessId ?? null,
        plan_id: plan.id,
        plan_code: plan.code,
        billing_interval: interval,
        device_id: payload.deviceId ?? null,
        business_payload: payload,
        status: "pending"
      })
    });
    const checkoutRows = (await checkoutResponse.json()) as Array<{ id: string }>;
    const checkoutId = checkoutRows[0]?.id;
    if (!checkoutId) return json({ message: "Could not create checkout record." }, 500);

    const session = await getStripe().checkout.sessions.create({
      mode: "subscription",
      customer_email: payload.email,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${successUrl}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl,
      metadata: {
        checkout_id: checkoutId,
        business_id: payload.businessId ?? "",
        plan_code: plan.code,
        billing_interval: interval,
        device_id: payload.deviceId ?? ""
      },
      subscription_data: {
        trial_period_days: TRIAL_PERIOD_DAYS,
        metadata: {
          checkout_id: checkoutId,
          business_id: payload.businessId ?? "",
          plan_code: plan.code,
          device_id: payload.deviceId ?? ""
        }
      }
    });

    await supabaseRest(`stripe_checkout_sessions?id=eq.${checkoutId}`, {
      method: "PATCH",
      body: JSON.stringify({ stripe_session_id: session.id })
    });

    return json({ url: session.url });
  } catch (error) {
    console.error(error);
    return json({ message: error instanceof Error ? error.message : String(error) }, 500);
  }
});
