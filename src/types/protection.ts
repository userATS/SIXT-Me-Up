import { z } from "zod";

import {
  OfferPriceSchema,
} from "@/types/offer";

export const ProtectionRequestSchema = z.object({
  bookingId: z.string().trim().min(1),

  currency: z.string()
    .regex(/^[A-Z]{3}$/)
    .optional(),

  language: z.string()
    .min(2)
    .max(20)
    .default("en"),
}).strict();

export const SixtRawProtectionPackageSchema =
  z.object({
    id: z.string().min(1),

    name: z.string().min(1),

    features: z.array(
      z.string()
    ).optional(),

    price: z.number()
      .finite()
      .nonnegative(),

    price_label: z.string().optional(),

    deductible_text: z.string().optional(),

    is_selected: z.boolean(),

    stars: z.number()
      .int()
      .nonnegative()
      .optional(),

    icon_id: z.string().optional(),

    icon_url: z.url().optional(),
  }).passthrough();

export const SixtRawProtectionResponseSchema =
  z.object({
    booking_id: z.string().min(1),

    total_price: z.string().min(1),

    currency: z.string().length(3),

    packages: z.array(
      SixtRawProtectionPackageSchema
    ),

    next_step: z.string().optional(),
  }).passthrough();

export const ProtectionCoverageSchema = z.enum([
  "collision_and_theft",

  "tire_and_glass",

  "interior_damage",

  "roadside_assistance",
]);

export const ProtectionDeductibleSchema =
  z.discriminatedUnion("type", [
    z.object({
      type: z.literal("none"),

      amount: OfferPriceSchema,
    }),

    z.object({
      type: z.literal("fixed"),

      amount: OfferPriceSchema,
    }),

    z.object({
      type: z.literal("full_vehicle_value"),

      amount: z.null(),
    }),

    z.object({
      type: z.literal("unknown"),

      amount: z.null(),
    }),
  ]);

export const ProtectionPackageSchema =
  z.object({
    id: z.string().min(1),

    name: z.string().min(1),

    features: z.array(z.string()),

    coverage: z.array(
      ProtectionCoverageSchema
    ),

    dailyPrice:
      OfferPriceSchema.nullable(),

    priceLabel: z.string().nullable(),

    deductible:
      ProtectionDeductibleSchema,

    deductibleText:
      z.string().nullable(),

    isSelected: z.boolean(),

    stars: z.number()
      .int()
      .nonnegative()
      .nullable(),

    iconId: z.string().nullable(),

    iconUrl: z.url().nullable(),
  });

export const ProtectionOptionsSchema =
  z.object({
    bookingId: z.string().min(1),

    currency: z.string().length(3),

    currentTotalPrice: OfferPriceSchema,

    packages: z.array(
      ProtectionPackageSchema
    ),

    selectedPackageId:
      z.string().nullable(),

    nextStep: z.string().nullable(),

    retrievedAt: z.iso.datetime(),
  });

export type ProtectionRequest = z.infer<
  typeof ProtectionRequestSchema
>;

export type SixtRawProtectionPackage = z.infer<
  typeof SixtRawProtectionPackageSchema
>;

export type SixtRawProtectionResponse = z.infer<
  typeof SixtRawProtectionResponseSchema
>;

export type ProtectionCoverage = z.infer<
  typeof ProtectionCoverageSchema
>;

export type ProtectionDeductible = z.infer<
  typeof ProtectionDeductibleSchema
>;

export type ProtectionPackage = z.infer<
  typeof ProtectionPackageSchema
>;

export type ProtectionOptions = z.infer<
  typeof ProtectionOptionsSchema
>;