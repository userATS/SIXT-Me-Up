import { z } from "zod";

import { RentalContextSchema } from "@/types/rental";

import {
  RentalOfferSchema,
  OfferPriceSchema,
} from "@/types/offer";

import { BookingDraftSchema } from "@/types/booking";

import {
  MileageMatchingResultSchema,
} from "@/types/mileage-matching";

import {
  MileageConfigurationResultSchema,
} from "@/types/mileage-configuration";

import {
  ProtectionIntegrationResultSchema,
} from "@/types/protection-integration";

import {
  AddOnPreferenceSchema,
  AddOnIntegrationResultSchema,
} from "@/types/addon-matching";

export const RentalConfigurationInputSchema =
  z.object({
    context: RentalContextSchema,

    offer: RentalOfferSchema,

    existingDraft:
      BookingDraftSchema.optional(),

    addOnPreferences:
      z.array(AddOnPreferenceSchema).default([]),

    billableDays:
      z.number()
        .int()
        .positive()
        .nullable()
        .default(null),

    language:
      z.string().min(2).max(20).default("en"),
  }).strict();

export const RentalConfigurationStageSchema =
  z.enum([
    "booking",
    "mileage",
    "protection",
    "addons",
    "complete",
  ]);

export const RentalConfigurationResultSchema =
  z.object({
    contextId: z.string().min(1),

    revision: z.number().int().nonnegative(),

    status: z.enum([
      "ready",
      "needs_review",
      "no_match",
      "budget_exceeded",
      "provider_error",
    ]),

    stage: RentalConfigurationStageSchema,

    offer: RentalOfferSchema,

    draft: BookingDraftSchema.nullable(),

    mileageMatching:
      MileageMatchingResultSchema.nullable(),

    mileageConfiguration:
      MileageConfigurationResultSchema.nullable(),

    protection:
      ProtectionIntegrationResultSchema.nullable(),

    addOns:
      AddOnIntegrationResultSchema.nullable(),

    baseTotal: OfferPriceSchema,

    actualTotal: OfferPriceSchema.nullable(),

    budgetStatus: z.enum([
      "within_budget",
      "over_budget",
      "unknown",
      "not_specified",
    ]),

    warnings: z.array(z.string()),

    nextStep: z.string().nullable(),

    canContinue: z.boolean(),

    message: z.string().min(1),

    configuredAt: z.iso.datetime(),
  });

export type RentalConfigurationInput =
  z.input<typeof RentalConfigurationInputSchema>;

export type RentalConfigurationResult =
  z.infer<typeof RentalConfigurationResultSchema>;

export type RentalConfigurationStage =
  z.infer<typeof RentalConfigurationStageSchema>;