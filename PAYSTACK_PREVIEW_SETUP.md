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

`PAYSTACK_SECRET_KEY` and `CRON_SECRET` are server-only. Do not create public variants of either variable. No Paystack public key is needed: the server initializes the transaction and the official InlineJS popup resumes it with the returned access code. The hosted authorization URL is retained only as a fallback for the same payment attempt.

## Paystack Test Mode dashboard

1. Keep the Paystack dashboard in Test Mode.
2. Enable Card and Ghana Mobile Money for the test integration.
3. Set the webhook URL to `https://<stable-preview-alias>/api/checkout/paystack/webhook`.
4. Do not configure a production hostname or live key in Preview.
5. Apply the local additive migration to the isolated Preview database only after reviewing the generated SQL.
6. Invoke `/api/internal/payments/maintenance` manually as described below. Vercel Cron Jobs run only on Production deployments; they do not run on Preview deployments.

## Maintenance scheduling and hosting-plan requirements

The project currently uses Vercel Hobby, so `vercel.json` intentionally does not register a Vercel Cron Job. Hobby permits cron only once per day, which is not adequate for 15-minute payment reservations. Do not add a once-daily fallback or change `PAYSTACK_RESERVATION_TTL_MINUTES=15`.

Before enabling Paystack in Production on Hobby, configure a trusted external scheduler to send an HTTPS `GET` request every five minutes to `https://<production-host>/api/internal/payments/maintenance`. Store the production `CRON_SECRET` in the scheduler's encrypted secret configuration and supply it only as `Authorization: Bearer <secret>`, never in the URL, repository, or logs. The endpoint remains deployed and retains the same bearer authentication and idempotent maintenance behavior.

If the project upgrades to Vercel Pro or Enterprise, the native Vercel Cron may be restored in `vercel.json` with path `/api/internal/payments/maintenance` and schedule `*/5 * * * *`. Vercel will then send the same `Authorization: Bearer <CRON_SECRET>` header expected by the endpoint.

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

- Successful Card and Ghana Mobile Money payments through the InlineJS popup, plus the hosted-URL fallback.
- Popup cancellation must retain the reservation and allow the same active attempt to be reopened.
- Abandoned, failed, pending, expired, reversed and refunded attempts.
- Duplicate initialize, callback and webhook deliveries.
- Forged webhook signature and mismatched amount/currency/reference/domain/channel.
- Final-unit, coupon and gift-card concurrency against PostgreSQL.
- Reservation expiry, late success with reacquisition, and late success requiring a refund.
- No online confirmation email before verified success; exactly one after success.
- Pay-on-Delivery remains unchanged.

## Production guard

Production must retain `NEXT_PUBLIC_PAYSTACK_ENABLED=false`. The production environment validator rejects an enabled Production deployment. Before a future Production enablement on Hobby, the external five-minute maintenance schedule must be configured and verified. Webhook, expiry and refund handlers should remain deployed during a rollback so already-created attempts can settle safely.
