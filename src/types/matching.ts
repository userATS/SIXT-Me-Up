import { z } from "zod";

import {
  RentalOfferSchema,
} from "@/types/offer";

export const MatchReasonSchema = z.object({
  code: z.string(),
  message: z.string(),

  type: z.enum([
    "match",
    "tradeoff",
    "requirement",
  ]),
});

export const MatchScoreSchema = z.object({
  transmission: z.number().nonnegative(),
  vehicleCategory: z.number().nonnegative(),
  budget: z.number().nonnegative(),

  luggageSuitability: z.number().nonnegative(),
  spaceSuitability: z.number().nonnegative(),
  comfortSuitability: z.number().nonnegative(),

  price: z.number().nonnegative(),
  total: z.number().nonnegative(),
});

export const MatchedOfferSchema = z.object({
  offer: RentalOfferSchema,

  eligible: z.boolean(),

  score: MatchScoreSchema,

  reasons: z.array(MatchReasonSchema),

  budgetStatus: z.enum([
    "within_budget",
    "over_budget",
    "unknown",
  ]),
});

export const OfferMatchingResultSchema = z.object({
  contextId: z.string().min(1),

  revision: z.number().int().nonnegative(),

  recommended: MatchedOfferSchema.nullable(),

  alternatives: z.array(MatchedOfferSchema),

  rejected: z.array(MatchedOfferSchema),

  evaluatedCount: z.number().int().nonnegative(),

  eligibleCount: z.number().int().nonnegative(),
});

export type MatchReason = z.infer<
  typeof MatchReasonSchema
>;

export type MatchScore = z.infer<
  typeof MatchScoreSchema
>;

export type MatchedOffer = z.infer<
  typeof MatchedOfferSchema
>;

export type OfferMatchingResult = z.infer<
  typeof OfferMatchingResultSchema
>;