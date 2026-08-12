# Catalog, Reviews, and WhatsApp Release Follow-ups

These items are deliberately outside the current `feature/catalog-reviews-whatsapp` release. Do not fold either one into this release through `prisma db push`, an automatically generated drift migration, or live WhatsApp testing.

## Release order

1. Current release: catalog, reviews, image quality, color swatches, Share cleanup, and WhatsApp foundation.
2. Preview QA.
3. Next technical release A: WhatsApp retry/maintenance worker and delivery-status handling.
4. Next technical release B: Prisma/PostgreSQL schema-history reconciliation.

The database reconciliation may move ahead of the worker if operational priorities require it, but each needs its own feature branch and release review.

## Technical release A: WhatsApp delivery operations

Before WhatsApp is enabled broadly for customers, add a maintenance worker that periodically and atomically claims eligible `WhatsAppDispatch` rows. It must process `PENDING` and retryable failures, respect `nextRetryAt`, use expiring processing leases, prevent concurrent claims, cap attempts, apply sensible backoff, and distinguish permanent Meta failures from transient failures. Preserve the deterministic dedupe key and keep all delivery work outside checkout and order-status transactions.

Record provider message IDs and delivery state where available, consider a safe Admin manual-retry action, and expose queue/retry health in Admin/System Status without secrets. Evaluate official Meta webhook status updates so the system can distinguish queued, sent, delivered, read, and failed states.

The existing residual limitation remains: if Meta accepts a message and the process fails before `SENT` is recorded, external exactly-once delivery cannot be guaranteed.

## Technical release B: Prisma/PostgreSQL reconciliation

Do not change the current Prisma schema or migrations for this issue in the current release. On a separate branch, explicitly compare:

- committed migration history;
- the then-current Prisma schema;
- the actual Production PostgreSQL schema using an approved read-only process;
- application expectations for `Decimal` versus `Float` money values;
- the intended `OrderItem_orderId_fkey` delete behavior;
- missing or extra indexes, including `StockNotification_variantId_delivery_idx`.

Known older differences are historical `NUMERIC(12,2)` money columns versus Prisma `Float`/PostgreSQL `DOUBLE PRECISION`, historical `OrderItem_orderId_fkey` `RESTRICT` behavior versus the current schema's `Cascade`, and the historical stock-notification delivery index not represented in the current Prisma schema. Reconcile these intentionally; do not infer the desired Production change from an automatic drift migration.
