import { z } from "zod";

import {
  ProtectionRequestSchema,
  ProtectionPackageSchema,
  ProtectionOptionsSchema,
} from "@/types/protection";

import {
  OfferPriceSchema,
} from "@/types/offer";

export const ProtectionConfigurationInputSchema =
  ProtectionRequestSchema.extend({
    packageId: z.string().trim().min(1),

    expectedTotal:
      OfferPriceSchema.optional(),
  }).strict();

export const ProtectionConfigurationResultSchema =
  z.object({
    bookingId: z.string().min(1),

    status: z.enum([
      "configured",
      "already_selected",
    ]),

    previousPackageId:
      z.string().nullable(),

    selectedPackage:
      ProtectionPackageSchema,

    previousTotal:
      OfferPriceSchema,

    actualTotal:
      OfferPriceSchema,

    expectedTotal:
      OfferPriceSchema.nullable(),

    priceDifference:
      z.number().finite(),

    estimateDifference:
      z.number().finite().nullable(),

    priceChangedFromEstimate:
      z.boolean(),

    options:
      ProtectionOptionsSchema,

    nextStep:
      z.string().nullable(),

    configuredAt:
      z.iso.datetime(),
  });

export type ProtectionConfigurationInput =
  z.infer<
    typeof ProtectionConfigurationInputSchema
  >;

export type ProtectionConfigurationResult =
  z.infer<
    typeof ProtectionConfigurationResultSchema
  >;