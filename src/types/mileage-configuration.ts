import { z } from "zod";

import {
  MileageRequestSchema,
  MileageOptionsSchema,
  MileagePlanSchema,
} from "@/types/mileage";

import {
  OfferPriceSchema,
} from "@/types/offer";

export const MileageConfigurationInputSchema =
  MileageRequestSchema.extend({
    planId: z.string().trim().min(1),

    expectedTotal:
      OfferPriceSchema.optional(),
  }).strict();

export const MileageConfigurationResultSchema =
  z.object({
    bookingId: z.string().min(1),

    status: z.enum([
      "configured",
      "already_selected",
    ]),

    previousPlanId: z.string().nullable(),

    selectedPlan: MileagePlanSchema,

    previousTotal: OfferPriceSchema,

    actualTotal: OfferPriceSchema,

    expectedTotal:
      OfferPriceSchema.nullable(),

    priceDifference: z.number(),

    estimateDifference: z.number().nullable(),

    priceChangedFromEstimate: z.boolean(),

    options: MileageOptionsSchema,

    nextStep: z.string().nullable(),

    configuredAt: z.iso.datetime(),
  });

export type MileageConfigurationInput = z.infer<
  typeof MileageConfigurationInputSchema
>;

export type MileageConfigurationResult = z.infer<
  typeof MileageConfigurationResultSchema
>;