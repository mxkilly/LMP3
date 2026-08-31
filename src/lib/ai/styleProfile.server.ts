import "server-only";

import { prisma } from "@/lib/prisma";
import {
  createAiStyleProfileService,
  type AiStyleProfileRepository,
  type AiStyleProfileStoredValues,
} from "@/lib/ai/styleProfile";

function repositoryFor(client: typeof prisma): AiStyleProfileRepository {
  return {
    findByUserId(userId) {
      return client.aiStyleProfile.findUnique({ where: { userId } });
    },
    upsertForUser(userId, values: AiStyleProfileStoredValues) {
      return client.aiStyleProfile.upsert({
        where: { userId },
        update: values,
        create: { userId, ...values },
      });
    },
    async deleteForUser(userId) {
      await client.aiStyleProfile.deleteMany({ where: { userId } });
    },
  };
}

const styleProfileService = createAiStyleProfileService(repositoryFor(prisma));

export function getAiStyleProfileForUser(userId: string) {
  return styleProfileService.getForUser(userId);
}

export function patchAiStyleProfileForUser(userId: string, input: unknown) {
  return styleProfileService.patchForUser(userId, input);
}

export function deleteAiStyleProfileForUser(userId: string) {
  return styleProfileService.deleteForUser(userId);
}
