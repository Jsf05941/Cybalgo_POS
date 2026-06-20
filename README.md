# Cybalgo POS

Cybalgo POS is a Windows and macOS desktop point-of-sale starter built with Electron, React, and TypeScript.

## Current MVP

- Product catalog with categories and SKU search
- Cart with quantity controls
- Discount, tax, subtotal, and total calculation
- Cash and card checkout buttons
- Last receipt preview with print support
- Same-day sale history
- Admin console for adding products
- Stock adjustment and low-stock indicators
- Admin, manager, and cashier account management
- Login screen with role-based access
- Transaction history with totals and item details
- Customer creation and optional customer assignment to sales
- Admin dashboard with sidebar navigation
- Offline-first SQLite database for products, users, customers, sales, and pending sync events
- Supabase business onboarding with plans and subscription status
- Stripe-ready plan checkout with product/coupon code bypass
- Landing page for business signup and existing-account login
- French, English, and Spanish UI language switcher
- Country, state/region, and city dropdowns powered by `country-state-city`
- Electron packaging targets for Windows and macOS

## Demo Login

- Admin: `owner@alez.local` / `0000`
- Cashier: `cashier@alez.local` / `1234`

Cashier accounts can use the register. Admin and Manager accounts can access the admin console.

## Local Database

Cybalgo POS stores its local database in Electron's app data folder as `cybalgo-pos.db`. The exact path appears in the Admin dashboard Overview screen.

If an older `alez-pos-db.json` file exists, the app imports it automatically into SQLite the first time the new database is created.

The database currently persists:

- Products and stock
- Admin, manager, and cashier accounts
- Customers
- Sales transactions
- Pending Supabase sync events
- Device identity and local license validity/grace period

## Devices and Licenses

Each installation receives a local device id. A plan activation creates a signed-style local license record with:

- `validUntil`: normal access window
- `graceUntil`: short offline grace period
- device status: active or disabled

Admins can view devices in `Admin > Devices` and deactivate the current device. Cloud-managed device replacement will use the Supabase `devices` and `local_licenses` tables.

## Supabase SaaS Model

The project includes a multi-tenant Supabase schema in:

```text
supabase/migrations/001_multi_tenant_pos.sql
```

See `SUPABASE.md` for the business separation model, roles, RLS rules, and Realtime transaction approach.

## Plan Payment

Normal plan payment should be handled by Stripe Checkout from a trusted backend or Edge Function. The desktop app must never store a Stripe secret key.

Businesses can also enter a prevalidated offline product/coupon code during onboarding. A valid code activates the selected plan without sending the user to Stripe or requiring internet. The activation is stored locally and queued for Supabase sync later.

- `CYBALGO-FOUNDERS`
- `CYBALGO-PARTNER`
- `POS-DEMO`

## Run Locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Package

```bash
npm run package:win
npm run package:mac
```

macOS packages usually need to be built on macOS. Windows packages can be built from Windows.

## Next Steps

1. Connect first-login Supabase Auth to store the business session locally.
2. Add receipt templates for 58mm and 80mm thermal printers.
3. Add inventory adjustment reasons and audit trail.
4. Add background sync scheduling and conflict resolution screens.
