# Storefront Polish and Readiness Implementation Plan

**Goal:** Finish the approved LAMPSI storefront polish, size-finder onboarding, Admin readiness reporting, and AI presentation labeling while preserving commerce, inventory, AI, and WhatsApp safeguards.

**Architecture:** Keep the existing product-card, public-settings, size-finder, system-status, and visualization flows. Add only one bounded public setting for header logo scale, enrich the existing non-secret system-status response, and keep generated visualization cache identity unchanged. UI-only refinements remain isolated from commerce behavior.

**Tech stack:** Next.js App Router, React, TypeScript, Tailwind CSS, Radix Dialog, Prisma, Node test runner.

---

## Task 1: Lock storefront polish contracts with tests

**Files:**
- Modify: `tests/storefrontInteractionRelease.test.ts`
- Modify: `tests/productDiscoveryPresentation.test.ts`
- Modify: `tests/adminSettingsSocialGallery.test.ts`

1. Add failing contracts for the compact 44px hit target/36px visible Quick Add control, mobile-visible copyright, branded reduced-motion skeleton, and bounded header logo scale setting.
2. Run the focused tests and confirm they fail for the intended missing behavior.
3. Implement the ProductCard, Header, Footer, skeleton, public setting, and Admin setting changes.
4. Re-run the focused tests.

## Task 2: Refine sharing and size finder onboarding

**Files:**
- Modify: `tests/productSharingAndImageSave.test.ts`
- Modify: `tests/productSizeFinder.test.ts`
- Modify: `src/components/products/ProductShare.tsx`
- Modify: `src/components/products/SizeFinder.tsx`
- Modify: `src/app/globals.css`

1. Add failing contracts for the complete share fallback actions and two-step size-finder flow.
2. Preserve native-share-first and silent cancellation behavior.
3. Add an honest intro/how-it-works step and a polished insufficient-measurements path without changing the deterministic sizing algorithm or storing customer measurements.
4. Re-run the focused tests.

## Task 3: Remove malformed display text

**Files:**
- Add: `tests/textEncoding.test.ts`
- Modify affected source files under `src/`

1. Add a focused source-encoding regression test for known mojibake markers.
2. Confirm the test identifies existing malformed literals.
3. Replace malformed punctuation and separators with valid UTF-8 text.
4. Re-run the test and relevant UI contracts.

## Task 4: Extend Admin system readiness

**Files:**
- Add: `src/lib/systemReadiness.ts`
- Add: `tests/systemReadiness.test.ts`
- Modify: `src/app/api/admin/system-status/route.ts`
- Modify: `src/app/admin/system/page.tsx`
- Modify: `tests/whatsappProductionConfig.test.ts`

1. Add failing behavior tests for AI visualization and WhatsApp readiness state derivation.
2. Implement pure readiness-state helpers (`READY`, `CONFIGURED_DISABLED`, `PARTIAL`, `MISSING`, `ERROR`, `DISABLED` as applicable).
3. Extend the authenticated Admin API with booleans and names only—never secret values.
4. Render detailed AI and WhatsApp checks and all dedicated template mappings in Admin/System.
5. Re-run focused readiness tests.

## Task 5: Finish visualization presentation labels

**Files:**
- Modify: `tests/productVisualization.test.ts`
- Modify: `src/components/products/ProductVisualization.tsx`

1. Add failing expectations for “On Female Model” and “On Male Model”.
2. Update user-facing labels while retaining the existing support checks, original images, and cache identity.
3. Re-run visualization tests.

## Task 6: Full verification

1. Run `npm run test:unit`.
2. Run `npm run lint`.
3. Run `npx tsc --noEmit`.
4. Run `npm run build`.
5. Run `git diff --check`.
6. Inspect the final diff for scope, secrets, migrations, and environment changes. Do not commit or push.
