# Supabase Multi-Tenant Model

Cybalgo POS is designed to become a SaaS POS where one Supabase project can serve many businesses.

The desktop app is offline-first. Core POS work is stored locally in SQLite and written to `sync_events` when internet and an authenticated business session are available. This keeps checkout, stock, customers, and local history usable without internet.

Plan activation has two supported paths:

- Stripe Checkout for normal paid subscriptions.
- Product/coupon activation codes for businesses that should receive access without Stripe payment.
- Prevalidated offline product/coupon codes embedded in the desktop app for first launch without internet.

Stripe secret keys and webhook verification must stay on the backend or in Supabase Edge Functions, never in the desktop renderer.

Offline activations are saved locally first and later pushed to `sync_events` with entity `offline_activations`.

Device access is represented with:

- `devices`: one row per authorized installation.
- `local_licenses`: current local entitlement per device, including `valid_until` and `grace_until`.

If a business replaces a computer, the admin disables the old device and activates the new one. A disabled offline device remains usable only until its local license/grace expires.

## Project

- Project name: `Cybalgo POS`
- Project ref: `efawjpdzpjvqsuhaqtwk`
- URL: `https://efawjpdzpjvqsuhaqtwk.supabase.co`

## Tenant Separation

Every business has one row in `businesses`.

Business-owned tables include a `business_id` column:

- `business_members`
- `products`
- `customers`
- `sales`
- `sale_items`
- `stock_movements`

Supabase Row Level Security checks that the authenticated user is an active member of the same `business_id`.

## Roles

- `owner`: full business access
- `admin`: manage business, users, products, inventory
- `manager`: manage products, inventory, customers, sales
- `cashier`: create sales and customers, read business data

## Business Signup Flow

The app should onboard a company in this order:

1. Create the owner account with Supabase Auth.
2. Insert a row in `businesses` with `owner_id = auth.uid()` and the company coordinates.
3. Insert the first `business_members` row with role `owner`.
4. Let the owner pick a row from `plans`.
5. Insert `business_subscriptions` for the selected plan.
6. When payment is connected, update `business_subscriptions.status` and `businesses.status`.

Company coordinates are stored on `businesses`:

- `legal_name`
- `contact_email`
- `contact_phone`
- `address_line1`
- `address_line2`
- `city`
- `state_region`
- `postal_code`
- `country`

## Plans

Seed plans are:

- `starter`: $29/month, 1 register, 3 users
- `growth`: $79/month, 3 registers, 10 users
- `pro`: $149/month, 10 registers, 30 users

For real payments, use a server-side Stripe or payment-provider flow. The desktop app should never write trusted payment success directly without server verification.

## Stripe Billing

The desktop app starts paid activation by calling a backend endpoint, not Stripe directly.

Desktop billing endpoint:

```text
https://efawjpdzpjvqsuhaqtwk.supabase.co/functions/v1/stripe-checkout
```

This URL is embedded as the default desktop checkout endpoint. `CYBALGO_BILLING_API_URL` is only needed if the billing backend changes later.

Supabase Edge Function secrets:

```text
STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...
CYBALGO_CHECKOUT_SUCCESS_URL=https://pay.cybalgo.com/billing/success
CYBALGO_CHECKOUT_CANCEL_URL=https://pay.cybalgo.com/billing/cancel
```

Store Stripe price IDs on `plans`:

```sql
update plans
set stripe_monthly_price_id = 'price_...',
    stripe_yearly_price_id = 'price_...'
where code = 'starter';
```

Repeat for `growth` and `pro`.

The `stripe-checkout` function creates a Stripe subscription Checkout Session. The `stripe-webhook` function verifies Stripe signatures and activates:

- `businesses`
- `business_subscriptions`
- `devices`
- `local_licenses`

The desktop app can keep operating offline with the local license after the entitlement is pulled from the cloud.

## Realtime

To show transactions live on another computer, subscribe to `sales` and `sale_items` filtered by the current `business_id`.

Example channel shape:

```ts
supabase
  .channel(`business:${businessId}:sales`)
  .on(
    "postgres_changes",
    {
      event: "INSERT",
      schema: "public",
      table: "sales",
      filter: `business_id=eq.${businessId}`
    },
    (payload) => {
      console.log("New sale", payload.new);
    }
  )
  .subscribe();
```

## Migration

Apply the schema in:

```text
supabase/migrations/001_multi_tenant_pos.sql
```

The current desktop app still uses a local JSON database. The next implementation step is to replace local reads/writes with Supabase queries and Realtime subscriptions.
