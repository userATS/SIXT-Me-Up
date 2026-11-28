import { z } from "zod";

import { OfferPriceSchema } from "@/types/offer";

import {
  RentalContextSchema,
} from "@/types/rental";

import {
  RentalConfigurationResultSchema,
} from "@/types/rental-configuration";

export const BookingSummaryRequestSchema =
  z.object({
    bookingId: z.string().trim().min(1),

    currency: z.string()
      .regex(/^[A-Z]{3}$/)
      .optional(),

    language: z.string()
      .min(2)
      .max(20)
      .default("en"),
  }).strict();

export const BookingConsentSchema = z.object({
  id: z.string().min(1),

  type: z.string().min(1),

  title: z.string().nullable(),

  description: z.string().nullable(),

  confirmation: z.unknown(),
});

export const BookingSummarySchema = z.object({
  bookingId: z.string().min(1),

  currency: z.string().regex(/^[A-Z]{3}$/),

  totalPrice: OfferPriceSchema,

  agreedTotalPrice: z.string().min(1),

  missingDriverFields: z.array(z.string()),

  driverFieldsVerified: z.boolean(),

  consents: z.array(BookingConsentSchema),

  consentsVerified: z.boolean(),

  nextStep: z.string().nullable(),

  providerDetails:
    z.record(z.string(), z.unknown()),

  retrievedAt: z.iso.datetime(),
});

export const RentalSummaryInputSchema = z.object({
  context: RentalContextSchema,

  configuration:
    RentalConfigurationResultSchema,

  language: z.string()
    .min(2)
    .max(20)
    .default("en"),
}).strict();

export const RentalSummarySchema = z.object({
  contextId: z.string().min(1),

  revision: z.number().int().nonnegative(),

  bookingId: z.string().min(1),

  status: z.enum([
    "ready_for_review",
    "driver_information_required",
    "needs_review",
    "budget_exceeded",
  ]),

  vehicleName: z.string().min(1),

  pickupLocation: z.string().nullable(),

  returnLocation: z.string().nullable(),

  pickupDateTime: z.string().nullable(),

  returnDateTime: z.string().nullable(),

  mileage: z.object({
    name: z.string(),

    unlimited: z.boolean(),

    includedKilometers:
      z.number().nonnegative().nullable(),
  }).nullable(),

  protection: z.object({
    name: z.string(),

    features: z.array(z.string()),

    deductibleText: z.string().nullable(),
  }).nullable(),

  addOns: z.array(
    z.object({
      id: z.string(),

      name: z.string(),

      quantity:
        z.number().int().positive().nullable(),

      priceLabel: z.string().nullable(),
    })
  ),

  pricing: z.object({
    baseTotal: OfferPriceSchema,

    configuredTotal: OfferPriceSchema,

    finalTotal: OfferPriceSchema,

    configurationDifference:
      z.number().finite(),

    summaryDifference:
      z.number().finite(),

    priceChanged: z.boolean(),

    budgetStatus: z.enum([
      "within_budget",
      "over_budget",
      "unknown",
      "not_specified",
    ]),
  }),

  missingDriverFields: z.array(z.string()),

  consents: z.array(BookingConsentSchema),

  providerSummary: BookingSummarySchema,

  warnings: z.array(z.string()),

  requiresExplicitConfirmation:
    z.literal(true),

  canRequestConfirmation: z.boolean(),

  message: z.string().min(1),

  createdAt: z.iso.datetime(),
});

export type BookingSummaryRequest =
  z.input<typeof BookingSummaryRequestSchema>;

export type BookingConsent =
  z.infer<typeof BookingConsentSchema>;

export type BookingSummary =
  z.infer<typeof BookingSummarySchema>;

export type RentalSummaryInput =
  z.input<typeof RentalSummaryInputSchema>;

export type RentalSummary =
  z.infer<typeof RentalSummarySchema>;