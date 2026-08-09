# LAMPSI Production Deployment and Update Guide

Release: 2026-08-05 production hardening

## 1. Before deploying this update

This release contains a PostgreSQL migration that converts money columns to exact `DECIMAL(12,2)`, adds exact variant references to order items, adds cancellation/restock tracking, customer service requests, WhatsApp consent fields, gift-card transactions, and database constraints.

1. Create a Neon snapshot or another tested recovery point for the production branch.
2. Keep `NEXT_PUBLIC_PAYSTACK_ENABLED=false` in Production. The reservation/payment lifecycle is available for isolated Preview Test Mode validation; see `PAYSTACK_PREVIEW_SETUP.md`.
3. Do not point a Vercel Preview deployment at the production database. The Vercel build runs `prisma migrate deploy`.
4. Commit the full migration directory with the source update.

## 2. Required Vercel Production variables

```text
DATABASE_URL
AUTH_SECRET
ADMIN_SETUP_TOKEN
NEXT_PUBLIC_SITE_URL
NEXT_PUBLIC_PAYSTACK_ENABLED=false
```

`NEXT_PUBLIC_SITE_URL` must be the exact canonical HTTPS origin with no trailing slash, for example `https://shop.example.com`.

Generate independent secrets:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Run the command twice and use different outputs for `AUTH_SECRET` and `ADMIN_SETUP_TOKEN`.

## 3. Contact details

The preferred location for business information is:

```text
Admin → Settings → Business Contact & Legal
```

Configure the real:

- support email
- support phone
- WhatsApp number
- business/pickup address
- support hours
- returns address
- return window and refund wording
- legal review date

These values are stored in PostgreSQL and update the storefront without a code deployment.

`NEXT_PUBLIC_WHATSAPP_NUMBER` is only a fallback for the public WhatsApp support link. Set it in Vercel as digits only, including the country code, with no plus sign, spaces, or punctuation:

```text
NEXT_PUBLIC_WHATSAPP_NUMBER=233XXXXXXXXX
```

Because it begins with `NEXT_PUBLIC_`, this value is public and must never contain a secret. A value saved in Admin Settings takes precedence.

## 4. Optional production services

### Vercel Blob — administrator image uploads

Create and connect a public Vercel Blob store to the project. Confirm that Vercel added:

```text
BLOB_READ_WRITE_TOKEN
```

Without Blob, existing committed images still work, but new administrator uploads are unavailable.

### Resend — transactional email

Verify a domain or sending subdomain in Resend, create a restricted sending API key, and add:

```text
RESEND_API_KEY
FROM_EMAIL=Store Name <orders@verified-domain.example>
ADMIN_EMAIL=owner@example.com
```

This enables password resets, order confirmations, status notifications, customer-request decisions, administrator alerts, and back-in-stock messages.

### Upstash Redis — shared rate limiting

Create or connect an Upstash Redis database and add both:

```text
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
```

Without Redis, the application uses a bounded per-instance memory fallback. That fallback is not shared across Vercel instances.

### WhatsApp Cloud API — automated approved-template messages

The support link does not require the Cloud API. Automated opt-in confirmations, order updates, and drop campaigns do.

Add:

```text
WHATSAPP_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_GRAPH_API_VERSION
WHATSAPP_TEMPLATE_LANGUAGE=en_US
WHATSAPP_OPT_IN_TEMPLATE_NAME
WHATSAPP_ORDER_STATUS_TEMPLATE_NAME
WHATSAPP_DROP_TEMPLATE_NAME
```

Expected approved template bodies:

- opt-in confirmation: no body variables
- order status: three body variables — order number, status, and tracking URL/number
- drop alert: two body variables — headline and destination URL

After Meta approves the templates and all variables are present, enable WhatsApp marketing under Admin Settings. The server prevents enabling it while the integration is incomplete. Customers must explicitly consent and can opt out at `/unsubscribe/whatsapp`.

### Tawk.to — optional live chat

Add both:

```text
NEXT_PUBLIC_TAWK_PROPERTY_ID
NEXT_PUBLIC_TAWK_WIDGET_ID
```

Then enable Tawk.to under Admin Settings. Both IDs are public configuration, not secrets.

### remove.bg — optional product-image background removal

```text
REMOVE_BG_API_KEY
NEXT_PUBLIC_REMOVE_BG_ENABLED=true
```

Keep the feature disabled when the API key is absent.

## 5. Safe Git update workflow

Do not upload the entire project through the GitHub browser again.

Extract the update over the local Git repository that already contains `.git`, review the changed files, then run:

```powershell
git status
npm ci
npm run test:unit
npm run lint
npm run build
git add .
git commit -m "Deploy LAMPSI production hardening"
git push origin main
```

A push to the connected production branch triggers a Vercel Production deployment. For future larger changes, use a branch and pull request only after Preview has a separate Neon database and separate Preview variables.

## 6. What the Vercel build does

```text
environment validation
PostgreSQL Prisma schema generation
prisma migrate deploy
ESLint
Next.js production build
```

Do not interrupt the deployment while the database migration is running. If migration or build fails, do not repeatedly edit the production database manually; inspect the Vercel logs and restore from the recovery point only when necessary.

## 7. Post-deployment verification

1. Open `/admin/system` and confirm required services are ready. This page checks variable presence, not successful external delivery.
2. Open `/auth/register` in a private browser and confirm the two-panel registration form is complete and usable on desktop and mobile.
3. Create a test customer and test pay-on-delivery checkout.
4. Confirm cart, checkout, and stored order use the same free-delivery calculation.
5. Test a coupon and gift card.
6. Cancel a test order and verify the exact variant stock is restored once.
7. Confirm invalid order/payment status transitions are rejected.
8. Submit a customer cancellation request and a return request.
9. Restock a sold-out exact variant and verify one back-in-stock email is sent when Resend is configured.
10. Confirm `/sitemap.xml` and `/robots.txt` use the custom domain and the `vercel.app` hostname redirects to it in Production.
11. Review the Contact, Shipping, Returns, Privacy, and Terms pages using the real business information.

## 8. Deliberate limitations

- Paystack remains disabled in Production until the Preview Test Mode plan, concurrency tests, webhook delivery, expiry worker and refund workflow are signed off.
- The current Vercel Hobby deployment intentionally has no native payment-maintenance cron. Before enabling Paystack in Production, configure a trusted external scheduler to call `/api/internal/payments/maintenance` every five minutes with the bearer `CRON_SECRET`; once-daily scheduling is inadequate for 15-minute reservations. A future Vercel Pro or Enterprise upgrade can restore the native `*/5 * * * *` cron. See `PAYSTACK_PREVIEW_SETUP.md`.
- Gift cards are issued by an administrator and redeemable at checkout; a public gift-card purchase flow is not included.
- Return completion records the administrator's resolution. Automatic payment refunds and item-level return restocking are not included.
- WhatsApp campaigns use approved templates in batches of up to 50; this is not a full campaign analytics or inbound-message system.
- Legal pages are operational templates and require review for the actual business and applicable law.
- Included tests cover commerce rules and release contracts; they are not a substitute for full browser end-to-end testing.
