# Product Discovery and Product Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the pre-Preview LAMPSI product-discovery and product-page release without regressing commerce or the completed WhatsApp hardening.

**Architecture:** Extend SiteSetting for reversible feature flags, add one additive Prisma migration for deduplicated discovery events, garment measurements, and generated-image cache metadata, and keep ranking/sizing/share/security decisions in small pure helpers. Storefront components consume those helpers and existing APIs; all external AI and image storage access stays server-side.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Prisma/PostgreSQL, Radix Dialog, Tailwind CSS, OpenAI SDK, Vercel Blob, Upstash-backed rate limiting, Node test runner.

**Spec:** `docs/superpowers/specs/2026-11-21-product-discovery-product-page-design.md`

## Global Constraints

- Work only on `feature/storefront-whatsapp-hardening`.
- Do not commit, push, deploy, or apply any migration; user instruction overrides commit steps normally required by the execution skill.
- Preserve checkout, payment, orders, inventory, variants, pricing, cart, WhatsApp, opt-in, and the existing `20261119000000_whatsapp_delivery_status` migration.
- Append every new `.env.example` entry at the absolute bottom.
- AI visualization remains disabled by default and all OpenAI credentials remain server-only.
- Tests must be written and observed failing before production implementation.

## Review Focus

- A malformed or stale browser discovery identifier must be replaced/ignored without persisting raw input or an IP address; Task 3 tests this.
- A stored image URL that redirects or resolves outside approved providers must not become an SSRF path; Task 2 tests the policy and route boundary.
- Concurrent visualization requests for the same source/model/presentation must reuse or report the pending cache rather than double-generate; Task 5 tests this.
- A size row with partial measurements must never be treated as matching a body field it does not contain; Task 4 tests this.
- Products with active records but no active in-stock variant must never enter personalized recommendations; Task 3 tests this.

---

### Task 1: Reversible Hero, logo, skeletons, and product layout foundation

**Files:**
- Modify: `src/lib/publicSettings.ts`
- Modify: `src/lib/adminSettings.ts`
- Modify: `src/app/(store)/page.tsx`
- Modify: `src/app/admin/banners/page.tsx`
- Modify: `src/app/api/admin/banners/route.ts`
- Modify: `src/components/layout/Header.tsx`
- Modify: `src/components/ui/Skeleton.tsx`
- Modify: `src/app/(store)/product/[slug]/page.tsx`
- Test: `tests/productDiscoveryPresentation.test.ts`

**Interfaces:**
- Produces: `storefront_hero_enabled` public setting with default `true`; Admin banner payload `heroEnabled: boolean`.

- [ ] Write tests for default/on/off Hero decisions, non-destructive banner persistence, 40px responsive logo contract, brand-free `3:4` product skeletons, and reduced-motion shimmer.
- [ ] Run `node --experimental-strip-types --test tests/productDiscoveryPresentation.test.ts`; expect failures for missing setting and old skeleton/logo markup.
- [ ] Implement the setting, Admin toggle, server-side Home gate, logo sizing, neutral skeletons, and initial sticky/spacing product layout polish.
- [ ] Re-run the focused test; expect pass.

### Task 2: Native share, local QR, and verified product-image save

**Files:**
- Modify: `package.json`, `package-lock.json`
- Modify: `src/lib/productShare.ts`
- Create: `src/lib/productImageDelivery.ts`
- Modify: `src/components/products/ProductShare.tsx`
- Modify: `src/components/products/ProductGallery.tsx`
- Create: `src/app/api/products/[productId]/images/[imageId]/route.ts`
- Test: `tests/productSharingAndImageSave.test.ts`

**Interfaces:**
- Produces: `buildNativeProductShareData`, `isShareCancellation`, `productShareLinks`, `isApprovedProductImageUrl`, `productImageFilename`.
- Consumes: canonical product URL and exact Product/ProductImage ownership.

- [ ] Install `qrcode` and its TypeScript declarations for client-local QR generation.
- [ ] Write behavior tests for canonical share data, cancellation, fallback links, approved/same-origin image policy, arbitrary/redirect URL rejection, and clean filenames.
- [ ] Run the focused test; expect missing-helper failures.
- [ ] Implement direct native Web Share, accessible fallback/QR dialogs, a 44px no-wrap Share control, exact-image verified delivery, native File sharing, and download fallback.
- [ ] Re-run the focused test; expect pass.

### Task 3: Deduplicated demand intelligence and recommendations

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261121000000_product_discovery_fit/migration.sql`
- Create: `src/lib/productDiscovery.ts`
- Create: `src/lib/productDiscovery.server.ts`
- Create: `src/lib/productDiscovery.client.ts`
- Create: `src/app/api/analytics/product-interaction/route.ts`
- Modify: `src/app/api/products/[slug]/route.ts`
- Modify: `src/components/products/ProductCard.tsx`
- Modify: `src/app/(store)/product/[slug]/page.tsx`
- Modify: `src/app/api/admin/analytics/route.ts`
- Modify: `src/app/admin/analytics/page.tsx`
- Test: `tests/productDiscoveryIntelligence.test.ts`

**Interfaces:**
- Produces: weighted event vocabulary, identity validation/HMAC, expiry, opportunity scoring, personalized ranking, event route, Admin `stockOpportunities` payload.
- Consumes: current catalog/category/tags/colors/prices, active in-stock variants, wishlist/notify/order aggregates.

- [ ] Write tests for event weights, one-per-day dedupe contract, anonymous/authenticated retention, no raw-IP fields, inactive/out-of-stock exclusion, purchased-item penalty, fallback ranking, and exact stock-opportunity scoring.
- [ ] Run the focused test; expect missing models/helpers failures.
- [ ] Add the additive schema/migration and pure scoring/identity helpers.
- [ ] Implement the event route, nonblocking client events, personalized related-product query, and Admin opportunity aggregation/card.
- [ ] Re-run the focused test; expect pass.

### Task 4: Structured measurements and truthful size finder

**Files:**
- Modify: `src/types/index.ts`
- Create: `src/lib/sizeFinder.ts`
- Create: `src/components/products/SizeFinder.tsx`
- Modify: `src/components/admin/ProductForm.tsx`
- Modify: `src/app/api/admin/products/route.ts`
- Modify: `src/app/api/admin/products/[id]/route.ts`
- Modify: `src/app/api/products/[slug]/route.ts`
- Modify: `src/app/(store)/product/[slug]/page.tsx`
- Test: `tests/productSizeFinder.test.ts`

**Interfaces:**
- Produces: `ProductSizeMeasurement`, `recommendProductSize(input)`, product API `sizeMeasurements`, Admin product measurement payload.
- Consumes: active variant size labels and centimetre garment measurements.

- [ ] Write tests for validation, comparable-field requirements, deterministic fitted/regular/relaxed ease, tie-breaking, partial-row safety, adjacent alternative, and insufficient-data no-guess behavior.
- [ ] Run the focused test; expect missing helper/model failures.
- [ ] Implement pure sizing logic and Admin product measurement editing/storage.
- [ ] Implement the accessible responsive size-finder dialog with ephemeral guest inputs and existing Size Guide fallback.
- [ ] Re-run the focused test; expect pass.

### Task 5: Disabled-by-default cached AI model visualization

**Files:**
- Modify: `src/lib/publicSettings.ts`
- Modify: `src/lib/adminSettings.ts`
- Modify: `src/app/admin/settings/page.tsx`
- Create: `src/lib/productVisualization.ts`
- Create: `src/lib/productVisualization.server.ts`
- Create: `src/app/api/products/[productId]/visualizations/route.ts`
- Create: `src/app/api/admin/products/[id]/visualizations/route.ts`
- Create: `src/components/products/ProductVisualization.tsx`
- Modify: `src/components/admin/ProductForm.tsx`
- Modify: `src/app/(store)/product/[slug]/page.tsx`
- Modify: `src/lib/rateLimit.ts`
- Modify: `.env.example`
- Test: `tests/productVisualization.test.ts`

**Interfaces:**
- Produces: feature readiness, presentation choices, source-version/cache key, generation service, cached result route, Admin clear route.
- Consumes: exact catalog image delivery policy, OpenAI client, Vercel Blob, SiteSetting, ProductVisualization schema.

- [ ] Write tests for default-off behavior, missing-key/Blob safety, server-only model configuration, source requirement, gender/category choices, stable cache identity, pending reuse, timeout/failure states, and supplementary AI label.
- [ ] Run the focused test; expect missing helper/model failures.
- [ ] Implement setting validation/UI and append `OPENAI_PRODUCT_VISUAL_MODEL=gpt-image-2.5-sunburst` at the absolute bottom of `.env.example`.
- [ ] Implement server generation/cache/Blob storage and Admin clear action without accepting arbitrary source URLs.
- [ ] Implement the product dialog and ensure it never mutates/replaces catalog images.
- [ ] Re-run the focused test; expect pass.

### Task 6: Integrated product-page regression pass

**Files:**
- Modify: `src/app/(store)/product/[slug]/page.tsx`
- Modify: `src/components/products/ProductGallery.tsx`
- Modify: `src/components/products/ProductShare.tsx`
- Modify: `src/components/products/ProductReviews.tsx` only if needed for layout compatibility
- Test: `tests/productPageUpgrade.test.ts`

**Interfaces:**
- Consumes: Tasks 1–5 UI/actions and the existing exact-variant cart contract.
- Produces: complete responsive product-page composition.

- [ ] Write wiring/regression tests proving variant/cart guards, wishlist/share/reviews/stock/promotion retention, accessible dialogs/actions, sticky desktop details, full-width Add to Bag, and recommendation placement.
- [ ] Run the focused test; expect failures for incomplete composition.
- [ ] Finish responsive hierarchy, controls, accordions, and mobile spacing using existing LAMPSI tokens.
- [ ] Re-run all six focused files; expect pass.

### Task 7: Full verification and review

**Files:**
- Modify: `prisma/schema.production.prisma` via the existing generator only
- Record: `.superpowers/sdd/2026-11-21-product-discovery-product-page/progress.md`

- [ ] Run `npm run prisma:generate:postgres`; expect successful generated production schema/client and no migration application.
- [ ] Run `npm run test:unit`; expect all tests pass.
- [ ] Run `npm run lint`; expect no errors.
- [ ] Run `npx tsc --noEmit`; expect no diagnostics.
- [ ] Run `npm run build`; expect successful production build.
- [ ] Run `git diff --check`; expect no whitespace errors.
- [ ] Run React Doctor on changed React files, triage findings, and use systematic debugging plus RED→GREEN tests for any functional defect.
- [ ] Package the branch diff for one final fresh-context code review; fix Critical/Important findings in one TDD pass, ledger rulings/minors, and do not commit or push.
