import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

export async function POST(req: NextRequest) {
  const ok = await getAdminSession();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let csv: string;
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "File too large (max 5 MB)" }, { status: 400 });
    csv = await file.text();
  } else {
    csv = await req.text();
  }

  const lines = csv.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return NextResponse.json({ error: "CSV must have a header row and at least one data row" }, { status: 400 });

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));

  const col = (row: string[], name: string): string => {
    const idx = headers.indexOf(name);
    return idx >= 0 ? (row[idx] ?? "").trim() : "";
  };

  const results = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };

  // Pre-fetch all categories for slug matching
  const categories = await prisma.category.findMany({ select: { id: true, slug: true, name: true } });
  const categoryBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const categoryByName = Object.fromEntries(categories.map((c) => [c.name.toLowerCase(), c]));

  for (let i = 1; i < lines.length; i++) {
    const row = parseCsvLine(lines[i]);
    const lineNum = i + 1;

    try {
      const name = col(row, "name");
      if (!name) { results.errors.push(`Line ${lineNum}: missing name`); results.skipped++; continue; }

      const priceStr = col(row, "price");
      const price = parseFloat(priceStr);
      if (isNaN(price) || price < 0) { results.errors.push(`Line ${lineNum}: invalid price "${priceStr}"`); results.skipped++; continue; }

      // Resolve category
      const catSlug = col(row, "category_slug") || col(row, "category");
      const catName = col(row, "category_name") || col(row, "category");
      const category = categoryBySlug[catSlug] ?? categoryByName[catName.toLowerCase()];
      if (!category) { results.errors.push(`Line ${lineNum}: category not found: "${catSlug || catName}"`); results.skipped++; continue; }

      // Build product data
      const comparePrice = parseFloat(col(row, "compare_price") || col(row, "compare_at_price"));
      const slug = (col(row, "slug") || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))
        + (Math.random().toString(36).slice(2, 5));

      const productData = {
        name,
        slug,
        price,
        comparePrice: isNaN(comparePrice) ? null : comparePrice,
        categoryId: category.id,
        description: col(row, "description") || null,
        tags: col(row, "tags") || "",
        fabric: col(row, "fabric") || null,
        careGuide: col(row, "care_guide") || col(row, "careguide") || null,
        isActive:   (col(row, "active")   || col(row, "is_active") || "true") !== "false",
        isFeatured: (col(row, "featured") || col(row, "is_featured") || "false") === "true",
        isNew:      (col(row, "new")      || col(row, "is_new")     || "true") !== "false",
        isTrending: (col(row, "trending") || col(row, "is_trending") || "false") === "true",
      };

      // Images: image_1, image_2, image_3 or image columns
      const imageUrls = [
        col(row, "image_1") || col(row, "image"),
        col(row, "image_2"),
        col(row, "image_3"),
      ].filter(Boolean);

      // Variants: size:color:stock:sku|size:color:stock:sku
      const variantsStr = col(row, "variants");
      const variantData = variantsStr
        ? variantsStr.split("|").map((v) => {
            const [size, color, stock, sku] = v.split(":");
            return {
              size:  size  || null,
              color: color || null,
              stock: parseInt(stock || "0") || 0,
              sku:   sku   || null,
            };
          })
        : [{ size: null, color: null, stock: parseInt(col(row, "stock") || "0") || 0, sku: null }];

      // Check if product exists by ID or slug
      const existingId = col(row, "id");
      const existing = existingId
        ? await prisma.product.findUnique({ where: { id: existingId } })
        : null;

      if (existing) {
        await prisma.product.update({
          where: { id: existing.id },
          data: {
            ...productData,
            slug: existing.slug,
            ...(imageUrls.length > 0 && {
              images: {
                deleteMany: {},
                create: imageUrls.map((url, pos) => ({ url, alt: name, position: pos })),
              },
            }),
            variants: {
              deleteMany: {},
              create: variantData,
            },
          },
        });
        results.updated++;
      } else {
        await prisma.product.create({
          data: {
            ...productData,
            images: { create: imageUrls.map((url, pos) => ({ url, alt: name, position: pos })) },
            variants: { create: variantData },
          },
        });
        results.created++;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      results.errors.push(`Line ${lineNum}: ${msg.slice(0, 120)}`);
      results.skipped++;
    }
  }

  return NextResponse.json({
    ok: true,
    summary: `${results.created} created, ${results.updated} updated, ${results.skipped} skipped`,
    ...results,
  });
}
