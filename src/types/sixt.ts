import { z } from "zod";

export const SixtLocationSchema = z.object({
  location_id: z.string().min(1),
  title: z.string().min(1),
  type: z.string(),
  is_sixt_branch: z.boolean(),
  opening_hours: z.unknown().optional(),
});

export const SixtLocationSuggestionSchema = z.object({
  location: SixtLocationSchema,
});

export const SixtLocationSearchResponseSchema = z.object({
  next_step: z.string(),
  suggestions: z.array(
    SixtLocationSuggestionSchema
  ),
});

export const SixtStationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.string(),
  isBranch: z.boolean(),
  openingHours: z.unknown().optional(),
});

export const SixtLocationSelectionSchema = z.object({
  location_selection_id: z.string().min(1),
  title: z.string(),
  formatted_address: z.string().optional(),
  is_branch: z.boolean(),
  is_serviceable: z.boolean(),
  location_type: z.number().optional(),
  next_step: z.string(),

  position: z.object({
    latitude: z.number(),
    longitude: z.number(),
  }).optional(),
});

export const SixtOfferSearchInputSchema = z.object({
  pickupQuery: z.string().trim().min(1).max(200),
  pickupStationId: z.string().min(1),

  returnQuery: z.string().trim().min(1).max(200),
  returnStationId: z.string().min(1),

  pickupDate: z.iso.date(),
  returnDate: z.iso.date(),

  pickupTime: z.string().regex(
    /^([01]\d|2[0-3]):[0-5]\d$/
  ),

  returnTime: z.string().regex(
    /^([01]\d|2[0-3]):[0-5]\d$/
  ),

  passengerCount: z.number()
    .int().positive().optional(),

  luggageCount: z.number()
    .int().nonnegative().optional(),

  transmission: z.enum([
    "automatic",
    "manual",
    "any",
  ]).optional(),

  carGroupTypes: z.array(
    z.string().min(1)
  ).optional(),

  language: z.string()
    .min(2).max(20).default("en"),
}).refine(
  (input) =>
    `${input.returnDate}T${input.returnTime}` >
    `${input.pickupDate}T${input.pickupTime}`,
  {
    message: "Return must be after pickup.",
    path: ["returnDate"],
  }
);

export type SixtLocation = z.infer<
  typeof SixtLocationSchema
>;

export type SixtStation = z.infer<
  typeof SixtStationSchema
>;

export type SixtLocationSearchResponse = z.infer<
  typeof SixtLocationSearchResponseSchema
>;

export type SixtLocationSelection = z.infer<
  typeof SixtLocationSelectionSchema
>;

export type SixtOfferSearchInput = z.infer<
  typeof SixtOfferSearchInputSchema
>;