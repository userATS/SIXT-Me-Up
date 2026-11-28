import type {
  RentalContext,
} from "@/types/rental";

import {
  RecommendationResultSchema,
  type RecommendationResult,
} from "@/types/recommendation";

export async function requestRentalRecommendation(
  context: RentalContext,
  signal?: AbortSignal
): Promise<RecommendationResult> {
  const response = await fetch(
    "/api/rental/recommend",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        context,
      }),

      signal,
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.error ??
        "Could not prepare your personalized ride."
    );
  }

  return RecommendationResultSchema.parse(
    data.recommendation
  );
}