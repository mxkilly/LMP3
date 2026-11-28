# Product Discovery and Product Page Release Design

## Intent

Extend the existing LAMPSI storefront before Preview with a reversible Hero display switch, reliable native/fallback sharing, safe current-image saving, neutral loading states, deterministic first-party demand intelligence, supplementary AI model imagery, a truthful measurement-backed size finder, and a more polished product page. Existing storefront, Admin, commerce, inventory, WhatsApp, and privacy safeguards remain authoritative.

## Constraints

- Stay on `feature/storefront-whatsapp-hardening`; do not commit, push, deploy, or apply migrations.
- Do not alter checkout, payment, order processing, WhatsApp behavior, or existing variant/stock/price validation.
- Reuse SiteSetting, Vercel Blob, OpenAI, rate limiting, product variants, catalog metadata, and Admin analytics rather than creating parallel systems.
- New configuration is appended at the absolute bottom of `.env.example`; OpenAI remains server-only.
- AI visualization is disabled by default and never replaces catalog images.
- No raw IP address is persisted. Anonymous discovery identity is a server-HMAC of a random first-party browser identifier.
- Product URLs and QR codes are canonical and contain no customer data.

## Approaches considered

1. **Client-only enhancement.** Cheapest for share and visual polish, but cannot provide trustworthy demand aggregation, protected image generation, or garment measurements. Rejected.
2. **Separate analytics/recommendation/AI services.** Scalable in isolation, but duplicates the current catalog, analytics, settings, Blob, and OpenAI architecture. Rejected.
3. **Additive extension of current architecture.** Selected. SiteSetting controls reversible display flags, one additive migration stores deduplicated interaction aggregates, garment measurements, and generated-image cache metadata, while pure deterministic helpers own scoring and sizing.

## Storefront presentation

`storefront_hero_enabled` defaults to `true`. The home page reads it server-side and omits the Hero component entirely when false, leaving CategoryGrid as the first body content with no spacer. Banner rows and images are never modified. The Admin Banners page owns the toggle.

The product page keeps every existing feature and exact-variant safeguard. Its desktop media/details split gets stronger spacing and a sticky details column; mobile remains one column. Title, price, stock, color, size, Add to Bag, wishlist, share, reviews, product information, delivery/returns, recommendations, and mobile sticky cart remain present.

The storefront logo increases from 36px to 40px high while preserving the 64px header and auto width. Product/gallery/recommendation skeleton media use neutral grey `3:4` blocks with no brand wordmark. Existing reduced-motion CSS disables shimmer motion.

## Share and image save

The Share control is a 44px, non-shrinking, no-wrap horizontal button. A direct click first calls `navigator.share` with title, short LAMPSI text, and canonical URL. `AbortError` is silent. Missing Web Share or a non-cancellation failure opens the LAMPSI Radix fallback with Copy Link, locally generated QR, WhatsApp, email, Facebook, and X.

Gallery image saving uses only a product ID and current image ID. The server looks up that exact active product/image relation and fetches only existing approved image hosts or same-origin paths, with redirects disabled, a timeout, image MIME validation, and a byte cap. The client builds a File and uses native file sharing when `navigator.canShare({files})` succeeds; otherwise it downloads that verified route with a product-derived filename. The UI accurately describes this as invoking available device actions, not forcing Photos/Gallery storage.

## Interaction intelligence and recommendations

`ProductInteraction` stores one row per product, pseudonymous identity, event type, and UTC day. Duplicate refreshes update recency but do not add demand. Authenticated rows may also reference the owning user and cascade on account deletion. Anonymous rows expire after 90 days; authenticated rows after 365 days. Opportunistic cleanup removes expired rows. Raw IP is used only by the existing rate limiter and is never written.

New browser identifiers and behavioral events are created only after `lampsi_analytics_consent` is `granted`. Declining or not yet choosing leaves the visitor on the non-personalized current-product/fallback ranking. The consent UI remains useful even when Google Analytics is not configured, and its copy covers first-party product-interest analytics as well as optional third-party measurement.

Signals and weights are: product view 1, meaningful product click 2, size finder 4, share 4, wishlist add 6, quick add 7, add to bag 8, notify-me 9. Purchases come from authoritative OrderItem rows and receive weight 12 in aggregate scoring; checkout is not changed.

Admin stock opportunities combine deduplicated interaction counts, current wishlist count, notify-me requests, non-cancelled/non-refunded placed-order units (including pay-on-delivery), and live active-variant stock. Demand score is the weighted sum. Opportunity score is `demandScore / max(1, stock)` with an out-of-stock multiplier of 1.5 and low-stock multiplier of 1.25. High means zero stock with demand at least 10, or stock at most 5 with demand at least 25. Medium means demand at least 15, or at least 8 recent points and a 25%+ increase over the previous equal window, or at least 10 views and 10% placed-order conversion. Everything else is Watch. This is advisory only; conversion is labeled as placed-order conversion rather than paid conversion.

Recommendations query only active products with an active in-stock variant, exclude the current product, and use a 60-day behavior lookback. Scoring is deterministic: same current category +40; shared current tags +6 each capped at 24; shared current colors +4 each capped at 12; price proximity up to +12 across a 50% relative-price band; recent-interest category/tag/color contributions capped at 24/18/12; and an authenticated prior-purchase penalty of 25. Existing featured/trending/new flags provide only small fallback tie-breakers. Existing category/featured/new fallback remains when consent/history is absent.

## Size finder

`ProductSizeMeasurement` stores full-circumference centimetre garment measurements by product and variant size label: chest, bust, underbust, waist, hips, garment length, and inseam. The Admin product editor states that values are garment circumferences, not laid-flat widths. No customer body profile is persisted in this release; every guest or signed-in calculation is ephemeral.

The modal asks only for measurements relevant to available product data and a fitted/regular/relaxed preference. At least one comparable body girth is required. Target ease is 2cm fitted, 6cm regular, and 10cm relaxed, applied only to chest/bust/waist/hips—not garment length or inseam. A size is eligible only when every supplied comparable girth is at least body measurement plus target ease. Eligible sizes are scored by total absolute difference from target ease; usual size only breaks a measured tie. Bras/lingerie do not use this generic positive-ease calculation and remain on the existing size guide until a category-specific band/cup model exists. If no comparable data or eligible size exists, the system does not guess and directs the customer to the size guide. A next larger eligible row may be offered for a more relaxed fit.

## AI model visualization

`ai_product_visualization_enabled` defaults to false and cannot be enabled unless `OPENAI_API_KEY` and `BLOB_READ_WRITE_TOKEN` are configured. The model is server-only `OPENAI_PRODUCT_VISUAL_MODEL`, defaulting to `gpt-image-2.5-sunburst`.

The generation route accepts product ID, source image ID, and `female` or `male`; it never accepts a source URL. Category/tag metadata narrows choices only when clear. It validates the stored source through the same approved-image policy, uses OpenAI image editing with high input fidelity, stores the output in Vercel Blob, and labels it as supplementary AI visualization. A unique cache key covers product, exact source-image version, presentation, and model. One pending cache row prevents concurrent duplicate generation. Each principal receives at most 3 generation attempts per 60 minutes, the provider call times out after 90 seconds with no automatic image retry, and a pending row older than 2 minutes becomes retryable. Successful output is retained until its source/model changes or Admin clears it; failure detail is bounded and customer-safe. Admin may clear cached visualizations for a product.

## Data changes

One new additive PostgreSQL migration, `20261121000000_product_discovery_fit`, creates `ProductInteraction`, `ProductSizeMeasurement`, and `ProductVisualization` plus their indexes, unique constraints, and cascading catalog/account relations. It does not edit `20261119000000_whatsapp_delivery_status` and is not applied.

## Testing

Pure behavior tests cover hero defaults, Web Share decisions/cancellation, verified image ownership/host policy, deterministic fit matching/no-guess behavior, interaction dedupe/retention/weights, opportunity scoring, personalized recommendation filtering/fallback, visualization availability/cache keys/gender selection, and environment secrecy. Source-level integration contracts are limited to wiring that cannot be rendered with the repository's current Node-only test stack. Full Prisma generation, unit tests, lint, typecheck, build, and diff checks run at the end.
