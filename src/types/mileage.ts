import { z } from "zod";

import {
  OfferPriceSchema,
} from "@/types/offer";

export const MileageRequestSchema = z.object({
  bookingId: z.string().trim().min(1),

  currency: z.string()
    .regex(/^[A-Z]{3}$/)
    .optional(),

  language: z.string()
    .min(2)
    .max(20)
    .default("en"),
}).strict();

export const SixtRawMileagePlanSchema =
  z.object({
    plan_number: z.string().min(1),

    title: z.string().min(1),

    description: z.string().optional(),

    extra_mileage_cost: z.string().optional(),

    price_label: z.string().optional(),

    is_selected: z.boolean(),
  }).passthrough();

export const SixtRawMileageResponseSchema =
  z.object({
    booking_id: z.string().min(1),

    total_price: z.string().min(1),

    currency: z.string().length(3),

    mileage_plans: z.array(
      SixtRawMileagePlanSchema
    ),

    auto_selected: z.boolean().optional(),

    next_step: z.string().optional(),
  }).passthrough();

export const MileagePlanSchema = z.object({
  id: z.string().min(1),

  title: z.string().min(1),

  description: z.string(),

  includedKilometers: z.number()
    .int()
    .nonnegative()
    .nullable(),

  unlimited: z.boolean(),

  extraKilometerPrice:
    OfferPriceSchema.nullable(),

  packagePrice:
    OfferPriceSchema.nullable(),

  priceLabel: z.string().nullable(),

  isSelected: z.boolean(),
});

export const MileageOptionsSchema = z.object({
  bookingId: z.string().min(1),

  currency: z.string().length(3),

  currentTotalPrice: OfferPriceSchema,

  plans: z.array(MileagePlanSchema),

  selectedPlanId: z.string().nullable(),

  autoSelected: z.boolean(),

  nextStep: z.string().nullable(),

  retrievedAt: z.iso.datetime(),
});

export type MileageRequest = z.infer<
  typeof MileageRequestSchema
>;

export type SixtRawMileagePlan = z.infer<
  typeof SixtRawMileagePlanSchema
>;

export type SixtRawMileageResponse = z.infer<
  typeof SixtRawMileageResponseSchema
>;

export type MileagePlan = z.infer<
  typeof MileagePlanSchema
>;

export type MileageOptions = z.infer<
  typeof MileageOptionsSchema
>;