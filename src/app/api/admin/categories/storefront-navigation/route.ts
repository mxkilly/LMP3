import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { planStorefrontNavigationCategories } from "@/lib/storefrontNavigation";

export async function POST() {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const categories = await tx.category.findMany({
      select: { id: true, name: true, slug: true, parentId: true },
    });
    const plan = planStorefrontNavigationCategories(categories);
    const categoryIdByKey = new Map(
      plan.flatMap((node) => node.existingId ? [[node.key, node.existingId] as const] : []),
    );
    const created: Array<{ id: string; name: string; slug: string; parentId: string | null }> = [];

    for (const node of plan) {
      if (node.existingId) continue;
      const parentId = node.parentKey ? categoryIdByKey.get(node.parentKey) : null;
      if (node.parentKey && !parentId) throw new Error(`Unable to resolve parent ${node.parentKey}`);
      const category = await tx.category.create({
        data: {
          name: node.name,
          slug: node.slug,
          parentId: parentId ?? null,
          sortOrder: node.sortOrder,
        },
        select: { id: true, name: true, slug: true, parentId: true },
      });
      categoryIdByKey.set(node.key, category.id);
      created.push(category);
    }

    return { created, existingCount: plan.length - created.length, total: plan.length };
  });

  return NextResponse.json(result);
}
