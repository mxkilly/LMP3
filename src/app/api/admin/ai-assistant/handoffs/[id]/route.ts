import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const actionSchema = z.object({
  action: z.enum(["ASSIGN_TO_ME", "RESOLVE", "REOPEN"]),
});

class ActiveHandoffConflict extends Error {}

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok || !auth.userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid handoff action." }, { status: 400 });

  const { id } = await params;
  const existing = await prisma.aiHandoff.findUnique({
    where: { id },
    select: { id: true, status: true, conversationId: true },
  });
  if (!existing) return NextResponse.json({ error: "Handoff not found." }, { status: 404 });

  const { action } = parsed.data;
  if (action === "REOPEN" && existing.status !== "RESOLVED") {
    return NextResponse.json({ error: "Only a resolved handoff can be reopened." }, { status: 409 });
  }
  if ((action === "ASSIGN_TO_ME" || action === "RESOLVE") && existing.status === "RESOLVED") {
    return NextResponse.json({ error: "Reopen this handoff before changing it." }, { status: 409 });
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const now = new Date();
      if (action === "ASSIGN_TO_ME") {
        const handoff = await tx.aiHandoff.update({
          where: { id },
          data: {
            status: "ASSIGNED",
            assignedToId: auth.userId,
            assignedAt: now,
            resolvedAt: null,
          },
          select: { id: true, status: true, assignedToId: true, assignedAt: true, resolvedAt: true },
        });
        await tx.aiConversation.update({
          where: { id: existing.conversationId },
          data: { status: "HANDOFF", closedAt: null, lastActivityAt: now },
        });
        return handoff;
      }

      if (action === "REOPEN") {
        const activeHandoff = await tx.aiHandoff.findFirst({
          where: {
            conversationId: existing.conversationId,
            id: { not: id },
            status: { in: ["OPEN", "ASSIGNED"] },
          },
          select: { id: true },
        });
        if (activeHandoff) throw new ActiveHandoffConflict();

        const handoff = await tx.aiHandoff.update({
          where: { id },
          data: {
            status: "OPEN",
            assignedToId: null,
            assignedAt: null,
            resolvedAt: null,
          },
          select: { id: true, status: true, assignedToId: true, assignedAt: true, resolvedAt: true },
        });
        await tx.aiConversation.update({
          where: { id: existing.conversationId },
          data: { status: "HANDOFF", closedAt: null, lastActivityAt: now },
        });
        return handoff;
      }

      const [handoff, remaining] = await Promise.all([
        tx.aiHandoff.update({
          where: { id },
          data: { status: "RESOLVED", resolvedAt: now },
          select: { id: true, status: true, assignedToId: true, assignedAt: true, resolvedAt: true },
        }),
        tx.aiHandoff.count({
          where: {
            conversationId: existing.conversationId,
            id: { not: id },
            status: { in: ["OPEN", "ASSIGNED"] },
          },
        }),
      ]);
      if (remaining === 0) {
        await tx.aiConversation.update({
          where: { id: existing.conversationId },
          data: { status: "CLOSED", closedAt: now, lastActivityAt: now },
        });
      }
      return handoff;
    });

    return NextResponse.json({ handoff: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (
      action === "REOPEN" &&
      (error instanceof ActiveHandoffConflict || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"))
    ) {
      return NextResponse.json(
        { error: "Another active handoff already exists for this conversation." },
        { status: 409 }
      );
    }
    throw error;
  }
}
