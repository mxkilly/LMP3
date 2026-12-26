#!/usr/bin/env node
/**
 * Splits products whose sizes are stored as ONE comma-joined string
 * (e.g. "S, M, L, XL, 2XL, 3XL") into one ProductVariant per size, so the
 * storefront can render selectable sizes and track stock per size.
 *
 * WHY THIS EXISTS
 * ---------------
 * Every product in the catalog currently has exactly one ProductVariant whose
 * `size` column holds a comma-joined list. The PDP therefore has nothing to
 * select: it renders the raw string as static text and cannot compute
 * per-size stock or availability.
 *
 * SAFETY MODEL
 * ------------
 * 1. DRY RUN BY DEFAULT. Nothing is written unless you pass --apply.
 * 2. The lumped variant is ARCHIVED, never deleted:
 *      isActive: false, stock: 0, optionKey: "<old>#archived-<id>", sku: null
 *    This mirrors the existing convention in src/app/api/admin/import/products
 *    and src/app/api/admin/products/[id]. Because the row survives, any
 *    OrderItem.variantId pointer stays valid. Order history is never touched —
 *    OrderItem also denormalises name/price/size/color, so past orders keep
 *    their size information regardless.
 * 3. RANGE STRINGS ("36-42", "28-36") are reported for MANUAL REVIEW and
 *    never auto-expanded. Guessing waist-size increments would invent stock
 *    that does not exist.
 * 4. A product is only transformed when it has exactly ONE active variant and
 *    that variant's size is comma-joined. Anything else is reported.
 * 5. The whole change for one product runs in a single transaction.
 *
 * USAGE
 * -----
 *   node scripts/split-product-sizes.mjs                     # dry run, everything
 *   node scripts/split-product-sizes.mjs --product=classy-denim-dress
 *   node scripts/split-product-sizes.mjs --apply             # write
 *   node scripts/split-product-sizes.mjs --apply --product=luxury-piece
 *
 * RECOMMENDED: run against a Neon branch first, not production.
 *   DATABASE_URL="postgresql://...branch..." node scripts/split-product-sizes.mjs
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const argv = process.argv.slice(2);
const APPLY = argv.includes("--apply");
const ONLY_SLUG = (argv.find((a) => a.startsWith("--product=")) || "").split("=")[1] || null;
const LIMIT = Number((argv.find((a) => a.startsWith("--limit=")) || "").split("=")[1] || 0);

/** Split "S, M, L" -> ["S","M","L"]. Trims, drops empties, de-dupes, preserves order. */
function splitSizes(raw) {
  const out = [];
  for (const part of String(raw).split(",")) {
    const value = part.trim();
    if (value && !out.includes(value)) out.push(value);
  }
  return out;
}

/** True for "36-42" / "28-36" — a range, not a list. Never auto-expand these. */
function isRange(raw) {
  return /^\s*\d+\s*[-–]\s*\d+\s*$/.test(String(raw));
}

/** Match the app's own key format so admin routes keep working unchanged. */
function optionKeyFor(size, color) {
  const s = size?.trim().toLowerCase() || "_";
  const c = color?.trim().toLowerCase() || "_";
  return `${s}|${c}`;
}

/** Spread `total` units across n sizes; earlier sizes absorb the remainder. */
function distribute(total, n) {
  const safeTotal = Math.max(0, Math.floor(total));
  const base = Math.floor(safeTotal / n);
  const remainder = safeTotal % n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set. Point it at a Neon branch before running.");
    process.exit(1);
  }

  console.log(APPLY ? "\n=== APPLY MODE — WRITING CHANGES ===\n" : "\n=== DRY RUN — nothing will be written ===\n");
  if (ONLY_SLUG) console.log(`Filtered to product: ${ONLY_SLUG}\n`);

  const where = ONLY_SLUG ? { slug: ONLY_SLUG } : {};
  const products = await prisma.product.findMany({
    where,
    orderBy: { name: "asc" },
    include: { variants: { orderBy: { createdAt: "asc" } } },
    ...(LIMIT > 0 ? { take: LIMIT } : {}),
  });

  const plan = [];
  const skipped = [];
  const manual = [];

  for (const product of products) {
    const active = product.variants.filter((v) => v.isActive);

    if (active.length === 0) {
      skipped.push({ product: product.slug, reason: "no active variants" });
      continue;
    }

    if (active.length > 1) {
      skipped.push({
        product: product.slug,
        reason: `${active.length} active variants — already modelled per size/colour, left alone`,
      });
      continue;
    }

    const only = active[0];
    const sizeText = (only.size || "").trim();

    if (!sizeText) {
      skipped.push({ product: product.slug, reason: "empty size field (one-size or non-apparel?)" });
      continue;
    }

    if (isRange(sizeText)) {
      manual.push({ product: product.slug, size: sizeText, stock: only.stock });
      continue;
    }

    const sizes = splitSizes(sizeText);
    if (sizes.length < 2) {
      skipped.push({ product: product.slug, reason: `single size "${sizeText}" — nothing to split` });
      continue;
    }

    const stockPer = distribute(only.stock, sizes.length);
    plan.push({
      productId: product.id,
      product: product.slug,
      productName: product.name,
      originalVariantId: only.id,
      originalOptionKey: only.optionKey,
      originalSize: sizeText,
      originalStock: only.stock,
      sizes,
      stockPer,
      color: only.color,
      price: only.price,
    });
  }

  // ---------- report ----------
  console.log(`Scanned ${products.length} product(s).\n`);

  if (plan.length === 0) {
    console.log("Nothing to split.");
  } else {
    console.log(`WOULD SPLIT ${plan.length} product(s):\n`);
    for (const item of plan) {
      console.log(`  ${item.product}`);
      console.log(`    "${item.originalSize}"  (stock ${item.originalStock})`);
      console.log(`      -> ${item.sizes.length} variants:`);
      item.sizes.forEach((size, i) => {
        console.log(`         ${size.padEnd(6)} stock ${String(item.stockPer[i]).padStart(3)}   optionKey "${optionKeyFor(size, item.color)}"`);
      });
      console.log(`    archive original ${item.originalVariantId} (isActive:false, stock:0, optionKey "${item.originalOptionKey}#archived-${item.originalVariantId}")`);
      console.log("");
    }
  }

  if (manual.length > 0) {
    console.log(`\nNEEDS MANUAL REVIEW — range strings, not auto-split (${manual.length}):`);
    for (const item of manual) {
      console.log(`  ${item.product}  size "${item.size}"  stock ${item.stock}`);
      console.log(`    -> decide the real size steps, then set them in admin`);
    }
  }

  if (skipped.length > 0) {
    console.log(`\nSkipped (${skipped.length}):`);
    for (const item of skipped) console.log(`  ${item.product} — ${item.reason}`);
  }

  // ---------- apply ----------
  if (!APPLY) {
    console.log("\nDry run complete. Re-run with --apply to write, or --product=<slug> to test one.");
    await prisma.$disconnect();
    return;
  }

  console.log("\n=== APPLYING ===");
  let done = 0;
  for (const item of plan) {
    try {
      await prisma.$transaction(async (tx) => {
        // Archive first so the (productId, optionKey) unique constraint frees up.
        await tx.productVariant.update({
          where: { id: item.originalVariantId },
          data: {
            isActive: false,
            stock: 0,
            sku: null,
            optionKey: `${item.originalOptionKey}#archived-${item.originalVariantId}`,
          },
        });

        for (let i = 0; i < item.sizes.length; i += 1) {
          await tx.productVariant.create({
            data: {
              productId: item.productId,
              size: item.sizes[i],
              color: item.color ?? null,
              optionKey: optionKeyFor(item.sizes[i], item.color),
              isActive: true,
              stock: item.stockPer[i],
              sku: null,
              price: item.price ?? null,
            },
          });
        }
      });
      done += 1;
      console.log(`  split ${item.product} -> ${item.sizes.length} variants`);
    } catch (error) {
      console.error(`  FAILED ${item.product}: ${error.message}`);
    }
  }

  console.log(`\nDone. ${done}/${plan.length} product(s) updated.`);
  console.log("Original variants were archived, not deleted — order history is intact.");
  await prisma.$disconnect();
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
