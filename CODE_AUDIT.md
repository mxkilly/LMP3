# LAMPSI code and Vercel readiness audit

Audit date: 2026-08-04

## Executive result

The uploaded archive was not safe to deploy unchanged.

Four deployment/security blockers were found in the supplied package:

1. Every nested ZIP entry used a Windows backslash as the path separator. Standard Linux ZIP extraction created flat files with names such as `src\app\layout.tsx` instead of directories. Vercel's Linux build environment could not reliably use that archive.
2. The unauthenticated order endpoint returned the complete order record, including customer contact and delivery information, to anyone who knew an order number. The Paystack initialization endpoint also accepted an order number without proof that the caller owned that order.
3. MTN MoMo, Telecel Cash, and AirtelTigo Money were advertised as instant checkout methods, but no route initialized or verified those payments. Those selections created unpaid orders and immediately showed a success screen.
4. Transactional email templates interpolated customer-controlled text directly into HTML without escaping it.

This audited copy normalizes the archive paths and patches those blockers. It is suitable for a Vercel preview deployment after the required services and environment variables are configured. Do not enable live card payments until the stock-reservation issue described below is resolved and the full build is rerun in an environment that can reach the npm registry.

## Scope reviewed

- 278 project files
- 167 TypeScript/TSX files
- 65 API route handlers
- 48 application pages
- 23 Prisma models
- PostgreSQL migration and generated production schema
- Vercel, Next.js, ESLint, TypeScript, Prisma, environment, authentication, checkout, Paystack, email, upload, export, and public-data paths

## Patches applied

### Critical privacy and payment access

- Added signed order access tokens in `src/lib/orderAccess.ts`.
- Changed `GET /api/orders/[orderNumber]` so an order-number-only request returns status and tracking metadata, not customer PII, items, totals, or address information.
- Full order details now require a valid signed access link or the authenticated owner account.
- Paystack initialization now requires the signed order access token.
- Checkout, success, Paystack callback, tracking links, and order-confirmation email now preserve the signed access token.
- Order numbers now use cryptographically secure random bytes instead of `Math.random()`.
- Direct mobile-money options that had no payment integration are hidden and rejected server-side.
- Pay on delivery is the only enabled method by default; online card checkout remains behind `NEXT_PUBLIC_PAYSTACK_ENABLED=true`.
- A failed Paystack initialization no longer falls through to a misleading order-success screen.
- Checkout success wording now distinguishes paid, pay-on-delivery, and unverified-payment states.

### Account and cart integrity

- Authenticated checkout orders now save `userId`, allowing account order-detail pages to find the purchase.
- Order snapshots now take size and color from the server-loaded variant rather than client-submitted labels.
- Public product lookup by product ID now also requires `isActive: true`.
- Product list pagination and price parameters are clamped and validated.

### Password reset and authentication

- Password-reset requests and submissions are rate-limited.
- Reset tokens are stored as SHA-256 hashes rather than plaintext.
- Production no longer logs usable password-reset URLs when Resend is missing.
- `FROM_EMAIL` is passed in the documented full sender format instead of being wrapped twice.
- Customer and catalog text is HTML-escaped before use in transactional emails.
- Password and token lengths are bounded.
- Administrator login password input is bounded.

### Export and platform hardening

- CSV exports neutralize spreadsheet formula prefixes in user-controlled cells.
- Remote image optimization is restricted to HTTPS Vercel Blob hosts instead of every HTTP/HTTPS host.
- Added HSTS to the global response headers.
- Production environment validation rejects reused core secrets, malformed site origins, and warns when Blob, Upstash, Resend, or Paystack are missing.
- Corrected the remove-background feature flag so the string `false` is not treated as enabled.
- Repackaged the project with standards-compliant forward-slash ZIP paths.

## Validation completed in this audit

Passed:

- ZIP traversal/path-safety inspection
- Standards-compliant normalized directory layout
- `package.json` and lockfile root dependency consistency
- Lockfile version 3 parsing
- All 614 lockfile package URLs resolve to the public `registry.npmjs.org` host
- JSON parsing for project JSON files
- JavaScript syntax checks for deployment scripts
- TypeScript/TSX syntax transpilation check across application sources
- PostgreSQL production-schema generation
- Prisma model/table and scalar-column comparison against the committed migration
- Static import-to-dependency scan
- Archive secret-pattern scan; no deployed credentials were found

Not independently completed here:

- `npm ci`
- ESLint
- semantic TypeScript type checking
- `next build`
- `npm audit`
- browser/runtime smoke tests

The review environment forces npm through an internal package mirror that returned a 404 for a public dependency tarball. The committed lockfile itself points to the public npm registry, so this is not evidence of a Vercel problem. Run the commands in the deployment guide on a normal network or let Vercel perform the clean install/build before promoting the deployment.

## Remaining launch risks

### 1. Card orders reserve stock before payment — high priority

Checkout decrements variant stock as soon as an order is created. A card customer who abandons Paystack, loses connectivity, or encounters an initialization failure leaves inventory reduced indefinitely. `OrderItem` does not preserve `variantId`, which makes exact automated restocking difficult.

Recommended redesign before enabling live card payments:

- Add `variantId` to `OrderItem` and migrate the database.
- Add reservation state and `reservedUntil` to orders or inventory reservations.
- Reserve stock atomically for a short period.
- Confirm the reservation when Paystack verifies payment.
- Release expired, failed, or cancelled reservations with a scheduled job.

Until then, keep `NEXT_PUBLIC_PAYSTACK_ENABLED=false` and use pay on delivery only. Direct mobile-money checkout is not implemented in this codebase and must not be advertised as an instant online payment method.

### 2. Currency is stored as floating point — medium priority

Prices, totals, discounts, coupons, and gift-card values use Prisma `Float`. For reliable commerce accounting, migrate to integer pesewas or PostgreSQL `Decimal` with explicit rounding rules.

### 3. Coupon usage limit has a concurrency edge — medium priority

The code reads `usedCount`, creates the order, then increments the coupon. Concurrent final uses can exceed `maxUses`. Replace the read/check/increment sequence with a conditional atomic update or a database constraint/locking strategy.

### 4. Distributed rate limiting is optional — medium priority

Without Upstash, the fallback is an in-memory map local to one Vercel function instance. Configure both Upstash variables before public launch. The fallback also has no explicit cleanup cap for large numbers of unique keys.

### 5. Preview and production database isolation — medium priority

The Vercel build command runs Prisma migrations. Never point Preview deployments at the production database. Use environment-scoped variables and preferably a separate Neon branch/database for Preview.

### 6. External image URLs — operational note

The patched image allowlist accepts local files and Vercel Blob hosts. Existing products or banners that reference other remote domains must be re-uploaded to Vercel Blob or deliberately added as exact HTTPS hosts in `next.config.ts`.

## Deployment decision

- Vercel framework compatibility: pass
- Node runtime compatibility: pass
- Project root/layout after repackaging: pass
- PostgreSQL migration structure: pass by static comparison
- Core secret handling: pass after patch
- Public order privacy: pass after patch
- Pay-on-delivery workflow: approved for preview and production smoke testing
- Online card/inventory workflow: disabled by default and not approved without the reservation fix
- Direct mobile-money workflow: not implemented; hidden and rejected in the audited copy
- Final production build: requires clean npm install/build verification outside this restricted review environment
