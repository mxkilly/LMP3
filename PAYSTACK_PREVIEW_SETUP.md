# Paystack Preview / Test Mode

This integration must be exercised against an isolated Preview PostgreSQL database and Paystack Test Mode before any production rollout.

## Preview environment variables

Configure these for the Vercel Preview environment only:

```text
NEXT_PUBLIC_PAYSTACK_ENABLED=true
PAYSTACK_ENVIRONMENT=test
PAYSTACK_SECRET_KEY=sk_test_<from-Paystack-Test-Mode>
PAYSTACK_RESERVATION_TTL_MINUTES=15
CRON_SECRET=<independent-random-secret-at-least-48-characters>
NEXT_PUBLIC_SITE_URL=https://<stable-preview-alias>
DATABASE_URL=postgresql://<isolated-preview-database>
```

`PAYSTACK_SECRET_KEY` and `CRON_SECRET` are server-only. Do not create public variants of either variable. No Paystack public key is needed because customers use Paystack-hosted checkout.

## Paystack Test Mode dashboard

1. Keep the Paystack dashboard in Test Mode.
2. Enable Card and Ghana Mobile Money for the test integration.
3. Set the webhook URL to `https://<stable-preview-alias>/api/checkout/paystack/webhook`.
4. Do not configure a production hostname or live key in Preview.
5. Apply the local additive migration to the isolated Preview database only after reviewing the generated SQL.
6. Invoke `/api/internal/payments/maintenance` manually as described below. Vercel Cron Jobs run only on Production deployments; they do not run on Preview deployments.

## Cron behavior and hosting-plan requirements

The checked-in `vercel.json` schedule is `*/5 * * * *`: once every five minutes (12 times per hour, 288 times per day). On a Production deployment, Vercel invokes the maintenance endpoint with `Authorization: Bearer <CRON_SECRET>`, which is the authentication format the endpoint accepts.

This schedule requires Vercel Pro or Enterprise. Vercel Hobby supports cron only once per day, so the checked-in five-minute schedule is not Hobby-compatible and can cause deployment validation to fail. Do not change the payment reservation lifetime or replace this schedule with a daily job: daily maintenance would not provide timely release of short-lived inventory, coupon, and gift-card claims.

For a Production deployment on Hobby, configure a trusted external scheduler to send an HTTPS `GET` request every five minutes to `https://<production-host>/api/internal/payments/maintenance`, with the production `CRON_SECRET` supplied only in the `Authorization: Bearer <secret>` header. Store the secret in the scheduler's encrypted secret configuration, never in the URL or repository. After the external schedule is configured and verified, omit the Vercel `crons` declaration from the Hobby deployment configuration; keep the endpoint authentication and reservation lifetime unchanged.

## Manual Preview maintenance

Preview deployments never execute the Vercel cron automatically. Invoke maintenance manually using the Preview environment's `CRON_SECRET`. Prompt for it securely so it is not embedded in the command, shell history, URL, logs, or documentation:

```powershell
$previewOrigin = "https://<stable-preview-alias>"
$previewCronSecret = Read-Host "Preview CRON_SECRET" -AsSecureString
$previewCredential = [System.Net.NetworkCredential]::new("", $previewCronSecret)

try {
  Invoke-RestMethod `
    -Method Get `
    -Uri "$previewOrigin/api/internal/payments/maintenance" `
    -Headers @{ Authorization = "Bearer $($previewCredential.Password)" }
} finally {
  $previewCronSecret.Dispose()
  Remove-Variable previewCredential, previewCronSecret
}
```

Use only the Preview secret with the Preview URL. For expiry testing, create the reservation, wait until its configured expiry, invoke maintenance manually, and verify the released-resource counts and application state. Invoke it a second time to confirm the same reservation and claims are not released twice. The same manual invocation can drain eligible Preview confirmation-outbox and refund work during testing.

## Required Preview checks

- Successful Card and Ghana Mobile Money hosted payments.
- Abandoned, failed, pending, expired, reversed and refunded attempts.
- Duplicate initialize, callback and webhook deliveries.
- Forged webhook signature and mismatched amount/currency/reference/domain/channel.
- Final-unit, coupon and gift-card concurrency against PostgreSQL.
- Reservation expiry, late success with reacquisition, and late success requiring a refund.
- No online confirmation email before verified success; exactly one after success.
- Pay-on-Delivery remains unchanged.

## Production guard

Production must retain `NEXT_PUBLIC_PAYSTACK_ENABLED=false`. The production environment validator rejects an enabled Production deployment. Webhook, expiry and refund handlers should remain deployed during a rollback so already-created attempts can settle safely.
