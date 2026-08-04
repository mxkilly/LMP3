# Deploy LAMPSI to Vercel

Use the audited archive, extract it, and deploy the extracted directory that directly contains `package.json`.

## Important root-directory rule

The Vercel Root Directory is:

- blank or `.` when `package.json` is at the repository/import root; or
- the name of the containing folder, such as `LAMPSI`, when a repository contains the app inside that folder.

Do not set the Root Directory to `..`, `src`, or the ZIP file.

## Recommended services

Create or connect these before public launch:

1. Managed PostgreSQL, preferably Neon through the Vercel Marketplace.
2. Vercel Blob for product, banner, ad, and social images.
3. Upstash Redis for distributed API rate limiting.
4. Resend for order confirmations and password resets.
5. Paystack only after completing the online-payment stock-reservation work in `CODE_AUDIT.md`.

## Required Production variables

Set these in Vercel Project Settings → Environment Variables and scope them to Production:

- `DATABASE_URL`
- `AUTH_SECRET` — at least 48 random characters
- `ADMIN_SETUP_TOKEN` — at least 48 random characters and different from `AUTH_SECRET`
- `NEXT_PUBLIC_SITE_URL` — the final HTTPS origin only, for example `https://your-project.vercel.app`

Generate independent secrets from the project directory:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Strongly recommended variables

- `BLOB_READ_WRITE_TOKEN`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `RESEND_API_KEY`
- `FROM_EMAIL`, for example `LAMPSI <orders@yourdomain.com>`
- `ADMIN_EMAIL`
- `NEXT_PUBLIC_WHATSAPP_NUMBER`

Online card payments additionally require `PAYSTACK_SECRET_KEY` and `NEXT_PUBLIC_PAYSTACK_ENABLED=true`. Leave the flag unset or `false` until the inventory reservation risk in `CODE_AUDIT.md` is addressed. The uploaded code did not contain a working direct MTN MoMo, Telecel Cash, or AirtelTigo checkout integration; those methods are intentionally hidden and rejected in this audited build. Pay on delivery remains available.

## Dashboard deployment

1. Extract the audited ZIP.
2. Put the extracted folder in a GitHub repository.
3. In Vercel, select Add New → Project and import the repository.
4. Set Framework Preset to Next.js if it is not auto-detected.
5. Set Root Directory to blank/`.` when the displayed directory directly contains `package.json`.
6. Install Neon, Vercel Blob, and Upstash integrations or manually add their variables.
7. Add the four required Production variables.
8. Deploy.
9. Review the build log. The build must pass environment validation, Prisma migration deployment, ESLint, and `next build`.
10. Open the production URL and complete the verification checklist below.

## CLI deployment from Windows PowerShell

Open PowerShell in the extracted folder containing `package.json`:

```powershell
npm ci
npx vercel login
npx vercel link
```

Add the required Production values through the Vercel dashboard or with `npx vercel env add VARIABLE production`. Then deploy:

```powershell
npx vercel --prod
```

The CLI command must be run from the application root. Do not run it from the parent folder unless you pass the application folder path explicitly.

## Database behavior

The production build:

1. validates the required environment variables;
2. generates a PostgreSQL Prisma schema from the committed local SQLite schema;
3. runs `prisma migrate deploy` using the committed PostgreSQL migration;
4. runs ESLint; and
5. runs the Next.js production build.

Do not run `prisma/seed.js` against production. It is a legacy reset-style seed.

For Preview deployments, use a separate Preview-scoped PostgreSQL database or Neon branch. Do not expose the production `DATABASE_URL` to untrusted preview branches. Because the configured Vercel build command runs migrations, each deployment environment must point at the intended database.

## First administrator

After the first successful deployment:

1. Open `/admin/register` on the deployed site.
2. Enter the `ADMIN_SETUP_TOKEN` stored in Vercel.
3. Create the first administrator with a unique password of at least 12 characters.
4. Confirm `/admin/dashboard` loads.
5. Rotate `ADMIN_SETUP_TOKEN` after setup or replace it with another long random value. Existing administrators remain valid.

## Production verification checklist

Verify all of the following before taking orders:

- Storefront and product pages load.
- `/api/products?limit=1` returns HTTP 200.
- Registration, login, logout, and account order pages work.
- Password-reset email is delivered and a token works only once.
- Admin login and protected admin APIs reject signed-out requests.
- Image upload returns a Vercel Blob URL and the image displays.
- Order-number-only tracking shows status but not customer PII.
- A secure tracking link from an order email shows full order details.
- Checkout recalculates prices and rejects insufficient stock.
- CSV exports open without formula execution warnings from user-entered values.
- Maintenance mode redirects correctly.
- Resend sending domain is verified.
- Upstash requests appear in the connected Redis database.
- Pay on delivery creates a pending order and labels the amount as due on delivery.
- With online payments still disabled, direct requests for the unsupported mobile-money method IDs are rejected.
- After the reservation redesign, Paystack webhook signature verification and amount/reference matching pass in test mode before enabling the public flag.

## Domain cutover

After attaching the final custom domain:

1. Change `NEXT_PUBLIC_SITE_URL` to the exact custom HTTPS origin.
2. Update the verified Resend sending domain and `FROM_EMAIL`.
3. Update Paystack callback/webhook settings as needed.
4. Redeploy Production.
5. Repeat checkout, email, tracking, and authentication smoke tests.
