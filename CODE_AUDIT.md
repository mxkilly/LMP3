# LAMPSI Production Hardening Audit

Release date: 2026-08-05

## Status

The release addresses the requested storefront, commerce, administration, integration, SEO, and self-service issues. It is designed for a controlled production update after a Neon recovery point is created and the documented checks are completed.

## Completed fixes

### Storefront and account UI

- Replaced the broken clipped signup overlay with a responsive two-panel login/registration page.
- Made `/auth/register` open the shared registration mode.
- Replaced unreliable remote category hero backgrounds with committed local assets and a gradient fallback.
- Prevented stale category requests from replacing results after category or sort changes.

### Pricing and checkout

- Centralized delivery, discount, rounding, order-status, payment-status, and variant-normalization rules.
- Uses the same free-standard-delivery threshold on cart, checkout preview, and server order creation.
- The server remains authoritative for product price, variant price, stock, coupons, gift cards, delivery fees, and final total.
- Checkout supports pay on delivery only in this release.
- Gift cards can be validated and partially or fully redeemed, with an auditable transaction ledger.
- Coupon usage limits use an atomic conditional claim inside the checkout transaction.
- PostgreSQL money columns migrate from binary floating point to exact `DECIMAL(12,2)` storage; application calculations are rounded to two decimals at commerce boundaries.

### Inventory and variants

- Order items retain the exact `variantId`.
- Cancelling an eligible order atomically claims one-time stock restoration and restores each exact variant.
- Gift-card credit used on a cancelled order is restored once.
- Variant SKUs are globally unique when present.
- Size/colour combinations are normalized and unique per product.
- Variants with order history are archived instead of deleted.
- Product forms and imports validate positive prices, non-negative stock, duplicate variants, and duplicate SKUs.

### Order administration and customer self-service

- Order and payment values are restricted to known states with allowed transition rules.
- Administrators must provide a cancellation reason.
- Status history is recorded.
- Signed-in customers can submit eligible cancellation and return requests from Account → Orders.
- Administrators can approve or reject requests and record completion of approved returns.
- Customers can print an order receipt and view order history and status events.
- Additional administrators can be created only by an authenticated administrator after first-time setup.

### Contact, settings, legal, and support

- Removed hard-coded placeholder business contact details from customer-facing pages.
- Contact, social, delivery, support, homepage, legal, branding, and policy fields are centralized in Admin Settings and exposed through a typed public-settings API.
- WhatsApp support uses the database setting first and `NEXT_PUBLIC_WHATSAPP_NUMBER` only as a fallback.
- Contact, Shipping, Returns, Privacy, and Terms pages render the configured business information.
- Legal pages display a stable administrator-controlled review date and explicitly identify themselves as templates requiring qualified review.

### Messaging and notifications

- WhatsApp marketing requires explicit consent, records consent and opt-out state, and supports approved-template campaigns through Meta's Cloud API.
- Order WhatsApp updates require a separate checkout opt-in.
- A public WhatsApp opt-out page is included.
- Back-in-stock subscriptions require an exact variant, send only on a zero-to-positive stock transition, use an atomic delivery claim, and include a signed unsubscribe link.
- Email HTML escapes customer-controlled values.

### Services, SEO, and security

- `/admin/system` reports required and optional integration-variable presence without exposing values.
- Environment validation rejects malformed core variables, partial integrations, reused secrets, and any attempt to enable the disabled payment flow.
- Added dynamic `sitemap.ts`, `robots.ts`, product/category canonical metadata, structured product data, no-index metadata for private/transactional pages, and a Production canonical-host redirect from noncanonical `vercel.app` URLs.
- Added security headers and tightened remote image hosts.
- Public order details remain protected by signed access tokens or authenticated ownership.
- Password-reset tokens are hashed and sensitive write routes are rate-limited.

## Automated validation included

`npm run test:unit` currently covers:

- free-delivery thresholds
- discounts and monetary rounding
- valid order/payment transitions
- customer request eligibility
- variant option-key normalization
- Ghana WhatsApp normalization
- exact-money/variant migration contracts
- atomic coupon/gift-card claims
- online payment route blocking
- cancellation/restock contracts
- stock-notification delivery claims
- category request cancellation and local hero assets
- settings/contact placeholder removal
- signup layout regression
- integration guardrails
- bounded local rate-limit fallback
- SEO route and canonical-host contracts

These tests are deterministic rule and source-contract tests. Full browser, email-provider, WhatsApp-provider, Vercel Blob, Redis, and production-database behavior must still be verified after deployment.

## Known deliberate limitations

- Online payment remains disabled in Production. The `feature/paystack-payments` implementation adds expiring exact-variant reservations, payment attempts and automatic release for isolated Preview Test Mode validation.
- Public purchase of gift cards is not implemented.
- Approved return completion does not automatically call a payment-refund API or restock selected returned line items.
- The system does not receive inbound WhatsApp replies or delivery webhooks.
- `/admin/system` verifies variables exist but cannot prove that external credentials, DNS, templates, or provider quotas are valid.
- Legal text must be adapted and reviewed for the actual business.
