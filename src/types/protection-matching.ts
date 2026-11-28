import { z } from "zod";

import {
  ProtectionPackageSchema,
} from "@/types/protection";

import {
  OfferPriceSchema,
} from "@/types/offer";

export const ProtectionMatchReasonSchema = z.object({
  code: z.string().min(1),

  message: z.string().min(1),

  type: z.enum([
    "match",
    "tradeoff",
    "requirement",
    "warning",
  ]),
});

export const ProtectionCandidateSchema = z.object({
  package: ProtectionPackageSchema,

  eligible: z.boolean(),

  score: z.number().finite(),

  estimatedBookingTotal:
    OfferPriceSchema.nullable(),

  budgetStatus: z.enum([
    "within_budget",
    "over_budget",
    "unknown",
    "not_specified",
  ]),

  requiresReview: z.boolean(),

  reasons: z.array(
    ProtectionMatchReasonSchema
  ),
});

export const ProtectionMatchingResultSchema = z.object({
  contextId: z.string().min(1),

  revision: z.number().int().nonnegative(),

  bookingId: z.string().min(1),

  status: z.enum([
    "recommended",
    "no_match",
    "needs_review",
  ]),

  recommended:
    ProtectionCandidateSchema.nullable(),

  alternatives: z.array(
    ProtectionCandidateSchema
  ),

  rejected: z.array(
    ProtectionCandidateSchema
  ),

  message: z.string().min(1),
});

export type ProtectionMatchReason = z.infer<
  typeof ProtectionMatchReasonSchema
>;

export type ProtectionCandidate = z.infer<
  typeof ProtectionCandidateSchema
>;

export type ProtectionMatchingResult = z.infer<
  typeof ProtectionMatchingResultSchema
>;