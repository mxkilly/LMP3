# Final Release Audit Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Determine whether the current uncommitted storefront, product-discovery, sizing, AI-visualization, Admin, and WhatsApp release is safe to commit, applying only proven release-blocking fixes.

**Architecture:** Audit the dependency graph, server trust boundaries, consent/retention lifecycle, deterministic commerce algorithms, and additive migrations in isolated checkpoints. Preserve the current branch and validate the complete working tree after any minimal fix.

**Tech Stack:** Next.js 16, React 19, TypeScript, Prisma/PostgreSQL, Node test runner, npm audit, OpenAI Images API, Vercel Blob, Meta WhatsApp Cloud API.

**Spec:** `C:/Users/gitgg/.codex/attachments/a9469d11-b5e5-4f26-a5e6-736eabd218b2/pasted-text.txt`

## Global Constraints

- Stay on `feature/storefront-whatsapp-hardening`.
- Do not commit, push, deploy, apply migrations, call live OpenAI, or send live WhatsApp messages.
- Do not redesign; modify only confirmed release blockers, regressions, or security defects.
- Never run `npm audit fix`, `prisma migrate dev`, or `prisma db push`.
- Preserve checkout, payment, order, opt-in, inventory, pricing, variant, and cart behavior.

## Review Focus

- Transitive runtime vulnerabilities: prove reachability from deployed server/client bundles before changing dependencies.
- Retention lifecycle: prove expiry is enforced independently of new interaction traffic and account deletion has intentional behavior.
- Server-side races: prove visualization cache creation and active-generation claims cannot produce duplicate paid work.
- URL/image boundaries: prove share and image routes accept only canonical or database-owned approved sources.
- Commerce truth: prove sizing and demand signals cannot recommend nonexistent products/sizes or misstate cancelled/refunded demand.

---

### Task 1: Dependency and vulnerability audit

**Files:**
- Inspect: `package.json`, `package-lock.json`
- Modify only if proven safe: `package.json`, `package-lock.json`

- [ ] Run `npm audit --json` and inventory every moderate/high/critical advisory, dependency chain, runtime reachability, and available non-breaking remediation.
- [ ] Reproduce the critical advisory against the installed graph and determine Production exploitability.
- [ ] If a safe semver-compatible fix exists, update only the minimum package and rerun the focused dependency check.

### Task 2: Privacy, retention, and personalization audit

**Files:**
- Inspect: `src/lib/productDiscovery*.ts`, interaction/recommendation routes, consent UI, auth/account deletion, cron/maintenance routes, Prisma schema/migration, Privacy Policy.
- Test: `tests/productDiscoveryIntelligence.test.ts` and any focused regression test required by a confirmed defect.

- [ ] Trace consent, pseudonymous identity, ownership, retention, cleanup, account deletion, Admin aggregation, and recommendation isolation end to end.
- [ ] If cleanup depends only on incoming events, add a bounded existing-architecture scheduled cleanup path with a failing regression test first.
- [ ] Record exact Privacy Policy disclosures required before Production enablement.

### Task 3: Storefront trust-boundary audit

**Files:**
- Inspect: Hero settings, product sharing, QR, image delivery, gallery save, and focused tests.

- [ ] Verify Hero default/read/write behavior and zero-gap rendering.
- [ ] Verify native/fallback share destinations and remove only a demonstrably invalid destination.
- [ ] Verify product-image ownership, allowlisting, redirect/MIME/extension/CORS/native-share/download behavior.

### Task 4: AI visualization and Size Finder audit

**Files:**
- Inspect: visualization client/server/routes/settings/cache schema; Size Finder algorithm/UI/Admin validation/product API.
- Test: visualization, size-finder, and product-page focused suites.

- [ ] Prove feature gating, SSRF defenses, cache/rate/concurrency behavior, timeout/failure isolation, Admin authorization, and children exclusion.
- [ ] Prove measurement validation, real variant availability, deterministic adjacent-size boundaries, no-guess behavior, and ephemeral guest inputs.
- [ ] Add a failing regression test before any confirmed fix.

### Task 5: Demand, migration, WhatsApp, and Admin-auth audit

**Files:**
- Inspect: demand/recommendation code, both unapplied migrations, WhatsApp protocols/webhook/checkout hooks, Admin layout and new Admin routes.

- [ ] Verify dedupe, centralized weights, successful-order semantics, cancellation/refund handling, catalog eligibility, advisory-only Admin behavior, and fallback recommendations.
- [ ] Validate both migrations as additive/race-safe and run Prisma validation without applying them.
- [ ] Confirm WhatsApp and Admin-auth regression contracts, including every new Admin surface.

### Task 6: Full release verification and report

**Files:**
- Report exact files changed during this audit using Git status/diff.

- [ ] Run all focused release tests.
- [ ] Run `npm run prisma:generate:postgres`, `npm run test:unit`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, and `git diff --check`.
- [ ] Re-read every audit requirement, determine `SAFE TO COMMIT: YES/NO`, and list remaining Preview blockers without committing or pushing.
