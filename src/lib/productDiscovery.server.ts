import { createHmac } from "node:crypto";

type DiscoveryIdentity = { userId: string; sessionId?: never } | { sessionId: string; userId?: never };

type ProductInteractionRetentionRepository = {
  deleteMany: (args: { where: { expiresAt: { lt: Date } } }) => Promise<{ count: number }>;
};

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidDiscoverySessionId(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_V4.test(value);
}

export function discoveryIdentityHash(identity: DiscoveryIdentity, secret: string): string {
  if (!secret) throw new Error("A discovery identity secret is required");
  const principal = identity.userId ? `user:${identity.userId}` : `session:${identity.sessionId}`;
  return createHmac("sha256", secret).update(principal).digest("hex");
}

export async function cleanupExpiredProductInteractions(
  repository: ProductInteractionRetentionRepository,
  now = new Date(),
): Promise<{ deleted: number }> {
  const result = await repository.deleteMany({ where: { expiresAt: { lt: now } } });
  return { deleted: result.count };
}
