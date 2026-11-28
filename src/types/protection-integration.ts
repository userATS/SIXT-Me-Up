import { z } from "zod";

import {
  RentalContextSchema,
} from "@/types/rental";

import {
  ProtectionRequestSchema,
  ProtectionOptionsSchema,
} from "@/types/protection";

import {
  ProtectionMatchingResultSchema,
} from "@/types/protection-matching";

import {
  ProtectionConfigurationResultSchema,
} from "@/types/protection-configuration";

import {
  OfferPriceSchema,
} from "@/types/offer";

export const ProtectionIntegrationInputSchema =
  ProtectionRequestSchema.extend({
    context: RentalContextSchema,

    billableDays:
      z.number()
        .int()
        .positive()
        .nullable()
        .default(null),
  }).strict();

export const ProtectionIntegrationResultSchema =
  z.object({
    contextId: z.string().min(1),

    revision: z.number().int().nonnegative(),

    bookingId: z.string().min(1),

    status: z.enum([
      "configured",
      "already_selected",
      "needs_review",
      "no_match",
      "budget_exceeded",
    ]),

    matching:
      ProtectionMatchingResultSchema,

    configuration:
      ProtectionConfigurationResultSchema.nullable(),

    options:
      ProtectionOptionsSchema,

    actualTotal:
      OfferPriceSchema,

    budgetStatus: z.enum([
      "within_budget",
      "over_budget",
      "unknown",
      "not_specified",
    ]),

    nextStep:
      z.string().nullable(),

    canContinue:
      z.boolean(),

    message:
      z.string().min(1),

    evaluatedAt:
      z.iso.datetime(),
  });

export type ProtectionIntegrationInput =
  z.infer<
    typeof ProtectionIntegrationInputSchema
  >;

export type ProtectionIntegrationResult =
  z.infer<
    typeof ProtectionIntegrationResultSchema
  >;