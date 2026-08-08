import { randomUUID } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { normalizeVariantOptionKey, roundMoney } from "@/lib/commerceRules";
import { slugify } from "@/lib/utils";
import { sendVariantBackInStockNotifications } from "@/lib/stockNotifications";
import { MAX_PRODUCT_IMAGES } from "@/lib/productImages";

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"') {
      if (inQuotes && line[index + 1] === '"') { current += '"'; index += 1; }
      else inQuotes = !inQuotes;
    } else if (character === "," && !inQuotes) { fields.push(current); current = ""; }
    else current += character;
  }
  fields.push(current);
  return fields;
}

function parseBoolean(value: string, fallback: boolean): boolean {
  if (!value) return fallback;
  return ["true", "1", "yes", "y"].includes(value.trim().toLowerCase());
}

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let csv: string;
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const file = (await req.formData()).get("file") as File | null;
    if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "File too large (max 5 MB)" }, { status: 400 });
    csv = await file.text();
  } else csv = await req.text();

  const lines = csv.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return NextResponse.json({ error: "CSV must contain a header and data row" }, { status: 400 });
  if (lines.length > 1001) return NextResponse.json({ error: "Import a maximum of 1,000 products at a time" }, { status: 400 });
  const headers = parseCsvLine(lines[0]).map((header) => header.trim().toLowerCase().replace(/\s+/g, "_"));
  const col = (row: string[], name: string) => { const index = headers.indexOf(name); return index >= 0 ? (row[index] ?? "").trim() : ""; };
  const categories = await prisma.category.findMany({ select: { id: true, slug: true, name: true } });
  const categoryBySlug = new Map(categories.map((category) => [category.slug.toLowerCase(), category]));
  const categoryByName = new Map(categories.map((category) => [category.name.toLowerCase(), category]));
  const results = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };
  const restockedVariantIds = new Set<string>();

  for (let index = 1; index < lines.length; index += 1) {
    const row = parseCsvLine(lines[index]);
    const lineNumber = index + 1;
    try {
      const name = col(row, "name");
      if (!name || name.length > 200) throw new Error("name is required and must be at most 200 characters");
      const price = Number(col(row, "price"));
      if (!Number.isFinite(price) || price <= 0) throw new Error("price must be greater than zero");
      const compareRaw = col(row, "compare_price") || col(row, "compare_at_price");
      const comparePrice = compareRaw ? Number(compareRaw) : null;
      if (comparePrice !== null && (!Number.isFinite(comparePrice) || comparePrice <= 0)) throw new Error("compare price must be greater than zero");

      const categoryKey = col(row, "category_slug") || col(row, "category");
      const categoryName = col(row, "category_name") || col(row, "category");
      const category = categoryBySlug.get(categoryKey.toLowerCase()) || categoryByName.get(categoryName.toLowerCase());
      if (!category) throw new Error(`category not found: ${categoryKey || categoryName}`);

      const variantsRaw = col(row, "variants");
      const incomingVariants = (variantsRaw ? variantsRaw.split("|") : ["::" + (col(row, "stock") || "0") + ":"]).map((entry) => {
        const [sizeRaw = "", colorRaw = "", stockRaw = "0", skuRaw = "", variantPriceRaw = ""] = entry.split(":");
        const size = sizeRaw.trim() || null;
        const color = colorRaw.trim() || null;
        const stock = Number(stockRaw);
        if (!Number.isInteger(stock) || stock < 0) throw new Error(`invalid variant stock: ${stockRaw}`);
        const variantPrice = variantPriceRaw.trim() ? Number(variantPriceRaw) : null;
        if (variantPrice !== null && (!Number.isFinite(variantPrice) || variantPrice <= 0)) throw new Error(`variant price must be greater than zero: ${variantPriceRaw}`);
        return {
          size, color, stock, sku: skuRaw.trim().toUpperCase() || null,
          price: variantPrice === null ? null : roundMoney(variantPrice),
          optionKey: normalizeVariantOptionKey(size, color), isActive: true,
        };
      });
      if (incomingVariants.length === 0) throw new Error("at least one variant is required");
      if (new Set(incomingVariants.map((variant) => variant.optionKey)).size !== incomingVariants.length) throw new Error("duplicate size/colour combinations in variants");
      const skus = incomingVariants.map((variant) => variant.sku).filter(Boolean) as string[];
      if (new Set(skus).size !== skus.length) throw new Error("duplicate SKUs in variants");

      const images = Array.from({ length: MAX_PRODUCT_IMAGES }, (_, imageIndex) =>
        imageIndex === 0
          ? col(row, "image_1") || col(row, "image")
          : col(row, `image_${imageIndex + 1}`),
      ).filter(Boolean);
      const existingId = col(row, "id");
      const existing = existingId ? await prisma.product.findUnique({ where: { id: existingId }, include: { variants: true } }) : null;
      const baseSlug = slugify(col(row, "slug") || name) || `product-${Date.now()}`;
      const productData = {
        name, price: roundMoney(price), comparePrice: comparePrice === null ? null : roundMoney(comparePrice), categoryId: category.id,
        description: col(row, "description") || null, tags: col(row, "tags") || "", fabric: col(row, "fabric") || null,
        careGuide: col(row, "care_guide") || col(row, "careguide") || null,
        isActive: parseBoolean(col(row, "active") || col(row, "is_active"), true),
        isFeatured: parseBoolean(col(row, "featured") || col(row, "is_featured"), false),
        isNew: parseBoolean(col(row, "new") || col(row, "is_new"), true),
        isTrending: parseBoolean(col(row, "trending") || col(row, "is_trending"), false),
      };

      const rowRestockedIds = await prisma.$transaction(async (tx) => {
        const changedFromZero: string[] = [];
        if (existing) {
          await tx.product.update({ where: { id: existing.id }, data: {
            ...productData,
            ...(images.length > 0 && { images: { deleteMany: {}, create: images.map((url, position) => ({ url, alt: name, position })) } }),
          } });
          const incomingKeys = new Set(incomingVariants.map((variant) => variant.optionKey));
          for (const variant of incomingVariants) {
            const current = existing.variants.find((candidate) => candidate.optionKey === variant.optionKey);
            if (current) {
              await tx.productVariant.update({ where: { id: current.id }, data: variant });
              if (current.stock === 0 && variant.stock > 0) changedFromZero.push(current.id);
            } else {
              await tx.productVariant.create({ data: { productId: existing.id, ...variant } });
            }
          }

          for (const removed of existing.variants.filter((variant) => !incomingKeys.has(variant.optionKey))) {
            const hasHistory = (await tx.orderItem.count({ where: { variantId: removed.id } })) > 0;
            if (hasHistory) {
              await tx.productVariant.update({
                where: { id: removed.id },
                data: { isActive: false, stock: 0, optionKey: `${removed.optionKey}#archived-${removed.id}`, sku: null },
              });
            } else {
              await tx.productVariant.delete({ where: { id: removed.id } });
            }
          }
        } else {
          const slug = `${baseSlug}-${randomUUID().slice(0, 6)}`;
          await tx.product.create({ data: {
            ...productData, slug,
            images: { create: images.map((url, position) => ({ url, alt: name, position })) },
            variants: { create: incomingVariants },
          } });
        }
        return changedFromZero;
      });
      rowRestockedIds.forEach((variantId) => restockedVariantIds.add(variantId));
      if (existing) results.updated += 1; else results.created += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      results.errors.push(`Line ${lineNumber}: ${message.slice(0, 180)}`);
      results.skipped += 1;
    }
  }
  if (restockedVariantIds.size > 0) {
    after(async () => {
      await Promise.allSettled([...restockedVariantIds].map((variantId) => sendVariantBackInStockNotifications(variantId)));
    });
  }
  return NextResponse.json({ ok: true, summary: `${results.created} created, ${results.updated} updated, ${results.skipped} skipped`, ...results });
}
