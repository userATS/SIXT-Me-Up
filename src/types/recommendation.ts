import { z } from "zod";

import {
  SixtStationSchema,
} from "@/types/sixt";

import {
  RentalOfferSearchResultSchema,
} from "@/types/offer";

import {
  OfferMatchingResultSchema,
} from "@/types/matching";

const RecommendationBaseSchema = z.object({
  contextId: z.string().min(1),
  revision: z.number().int().nonnegative(),
});

export const RecommendationResultSchema =
  z.discriminatedUnion("status", [
    RecommendationBaseSchema.extend({
      status: z.literal("location_required"),

      field: z.enum([
        "pickupLocation",
        "returnLocation",
      ]),

      query: z.string(),

      stations: z.array(SixtStationSchema),

      message: z.string(),
    }),

    RecommendationBaseSchema.extend({
      status: z.literal("information_required"),

      message: z.string(),
    }),

    RecommendationBaseSchema.extend({
      status: z.literal("ready"),

      search: RentalOfferSearchResultSchema,

      matching: OfferMatchingResultSchema,
    }),

    RecommendationBaseSchema.extend({
      status: z.literal("no_match"),

      search: RentalOfferSearchResultSchema,

      matching: OfferMatchingResultSchema,

      message: z.string(),
    }),
  ]);

export type RecommendationResult = z.infer<
  typeof RecommendationResultSchema
>;