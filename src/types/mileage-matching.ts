import { z } from "zod";

import { MileagePlanSchema } from "@/types/mileage";
import { OfferPriceSchema } from "@/types/offer";

export const MileageCandidateSchema = z.object({
  plan: MileagePlanSchema,

  eligible: z.boolean(),

  estimatedBookingTotal:
    OfferPriceSchema.nullable(),

  estimatedOverageCost:
    OfferPriceSchema.nullable(),

  estimatedDrivingTotal:
    OfferPriceSchema.nullable(),

  budgetStatus: z.enum([
    "within_budget",
    "over_budget",
    "unknown",
    "not_specified",
  ]),

  preferenceMatched: z.boolean(),

  reasons: z.array(z.string()),

  warnings: z.array(z.string()),
});

export const MileageMatchingResultSchema = z.object({
  contextId: z.string().min(1),

  revision: z.number().int().nonnegative(),

  bookingId: z.string().min(1),

  estimatedDrivingDistance:
    z.number().nonnegative().nullable(),

  status: z.enum([
    "recommended",
    "no_match",
    "needs_review",
  ]),

  recommended:
    MileageCandidateSchema.nullable(),

  alternatives:
    z.array(MileageCandidateSchema),

  rejected:
    z.array(MileageCandidateSchema),

  message: z.string(),
});

export type MileageCandidate = z.infer<
  typeof MileageCandidateSchema
>;

export type MileageMatchingResult = z.infer<
  typeof MileageMatchingResultSchema
>;