import { z } from "zod";

import {
  AddOnCategorySchema,
  RentalAddOnSchema,
  AddOnRequestSchema,
  AddOnOptionsSchema,
} from "@/types/addon";

import { OfferPriceSchema } from "@/types/offer";

import {
  RentalContextSchema,
  PreferenceStrengthSchema,
} from "@/types/rental";

export const AddOnPreferenceSchema = z.object({
  category: AddOnCategorySchema,

  quantity: z.number().int().nonnegative(),

  strength: PreferenceStrengthSchema,

  reason: z.string().min(1),
});

export const AddOnChangeSchema = z.object({
  addOnId: z.string().min(1),

  quantity: z.number().int().nonnegative(),
});

export const AddOnCandidateSchema = z.object({
  addOn: RentalAddOnSchema,

  quantity: z.number().int().nonnegative(),

  strength: PreferenceStrengthSchema,

  estimatedCost: OfferPriceSchema.nullable(),

  reason: z.string().min(1),
});

export const AddOnMatchingResultSchema = z.object({
  bookingId: z.string().min(1),

  status: z.enum([
    "recommended",
    "needs_review",
    "no_match",
  ]),

  recommended: z.array(AddOnCandidateSchema),

  changes: z.array(AddOnChangeSchema),

  warnings: z.array(z.string()),

  estimatedTotal: OfferPriceSchema.nullable(),
});

export const AddOnConfigurationInputSchema =
  AddOnRequestSchema.extend({
    changes: z.array(AddOnChangeSchema),
  }).strict();

export const AddOnConfigurationResultSchema =
  z.object({
    bookingId: z.string().min(1),

    status: z.enum([
      "configured",
      "already_selected",
    ]),

    previousTotal: OfferPriceSchema,

    actualTotal: OfferPriceSchema,

    priceDifference: z.number().finite(),

    options: AddOnOptionsSchema,

    nextStep: z.string().nullable(),
  });

export const AddOnIntegrationInputSchema =
  AddOnRequestSchema.extend({
    context: RentalContextSchema,

    preferences: z.array(AddOnPreferenceSchema),

    billableDays: z.number()
      .int()
      .positive()
      .nullable()
      .default(null),
  }).strict();

export const AddOnIntegrationResultSchema =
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

    matching: AddOnMatchingResultSchema,

    configuration:
      AddOnConfigurationResultSchema.nullable(),

    actualTotal: OfferPriceSchema,

    nextStep: z.string().nullable(),

    canContinue: z.boolean(),

    message: z.string().min(1),
  });

export type AddOnPreference =
  z.infer<typeof AddOnPreferenceSchema>;

export type AddOnChange =
  z.infer<typeof AddOnChangeSchema>;

export type AddOnCandidate =
  z.infer<typeof AddOnCandidateSchema>;

export type AddOnMatchingResult =
  z.infer<typeof AddOnMatchingResultSchema>;

export type AddOnConfigurationInput =
  z.infer<typeof AddOnConfigurationInputSchema>;

export type AddOnConfigurationResult =
  z.infer<typeof AddOnConfigurationResultSchema>;

export type AddOnIntegrationInput =
  z.input<typeof AddOnIntegrationInputSchema>;

export type AddOnIntegrationResult =
  z.infer<typeof AddOnIntegrationResultSchema>;