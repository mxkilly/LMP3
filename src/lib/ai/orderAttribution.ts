import type {
  AiCartAttributionSource,
  ValidatedAiAttribution,
} from "@/lib/ai/commerceAttribution";

export type CompletedAiOrderAttributionRepository = {
  markOrder(input: {
    orderId: string;
    completedAt: Date;
    source: AiCartAttributionSource;
  }): Promise<boolean>;
  createOrderEvent(input: {
    orderId: string;
    conversationId: string;
    principalHash: string;
    completedAt: Date;
  }): Promise<boolean>;
};

export type CompletedAiOrderAttributionResult = {
  markerRecorded: boolean;
  eventsRecorded: number;
};

/**
 * Persist post-commit attribution through a deliberately analytics-only port.
 * Every write settles independently and no failure is allowed to escape into
 * the already-completed commerce request.
 */
export async function persistCompletedAiOrderAttribution(input: {
  orderId: string;
  principalHash: string | null;
  attributions: ValidatedAiAttribution[];
  completedAt?: Date;
}, repository: CompletedAiOrderAttributionRepository): Promise<CompletedAiOrderAttributionResult> {
  if (!input.principalHash || !input.attributions.length) {
    return { markerRecorded: false, eventsRecorded: 0 };
  }

  const completedAt = input.completedAt ?? new Date();
  const primary = input.attributions.find((entry) => entry.source === "AI_DIRECT_ADD")
    ?? input.attributions[0];
  const [marker, ...events] = await Promise.allSettled([
    repository.markOrder({
      orderId: input.orderId,
      completedAt,
      source: primary.source,
    }),
    ...input.attributions.map((attribution) => repository.createOrderEvent({
      orderId: input.orderId,
      conversationId: attribution.conversationId,
      principalHash: input.principalHash!,
      completedAt,
    })),
  ]);

  return {
    markerRecorded: marker.status === "fulfilled" && marker.value,
    eventsRecorded: events.filter((result) => result.status === "fulfilled" && result.value).length,
  };
}
