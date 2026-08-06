# LAMPSI Production Hardening — 2026-08-05

## Highlights

- Fixed the broken customer signup presentation.
- Fixed category hero image failures.
- Unified free-delivery calculations from cart through final order creation.
- Added exact-variant cancellation restocking and one-time gift-card credit restoration.
- Added strict order/payment status transitions and status history.
- Replaced placeholder contact information with database-backed Admin Settings.
- Added gift-card checkout redemption and ledger history.
- Added consent-based WhatsApp campaigns and order updates.
- Completed exact-variant back-in-stock notifications with unsubscribe links.
- Migrated PostgreSQL money columns to exact `DECIMAL(12,2)` storage.
- Added atomic coupon usage claims and stronger product-variant constraints.
- Added customer cancellation/return requests and printable receipts.
- Added sitemap, robots, canonical metadata, product structured data, and canonical-host redirects.
- Added integration status reporting and production environment checks.
- Added 24 automated commerce and release-contract tests.

## Database migration

The new migration is:

```text
prisma/migrations/20260805000000_commerce_hardening/migration.sql
```

Create a Neon recovery point before deploying it.

## Payment safety

Online payment remains deliberately disabled:

```text
NEXT_PUBLIC_PAYSTACK_ENABLED=false
```

The store supports pay on delivery and gift-card credit in this release.
