import { z } from "zod";

import {
  ConversationUpdatesSchema,
  ConversationStrengthsSchema,
} from "@/types/conversation";

export const TripRentalPreferencesSchema = z.object({
  updates: ConversationUpdatesSchema.omit({
    pickupLocation: true,
    returnLocation: true,
    pickupDateTime: true,
    returnDateTime: true,
    passengerCount: true,
    luggageCount: true,
    budget: true,
    destination: true,
  }),

  strengths: ConversationStrengthsSchema,
});

export const TripSchema = z.object({
  sourceType: z.enum([
    "flight",
    "hotel",
    "conversation",
    "calendar",
    "social_media",
    "map",
    "text",
    "other",
    "unknown",
  ]),

  intent: z.enum([
    "planned_trip",
    "trip_inspiration",
    "rental_request",
    "unclear",
  ]),

  origin: z.string().nullable(),
  destination: z.string().nullable(),
  pickupLocation: z.string().nullable(),
  returnLocation: z.string().nullable(),

  tripStartDate: z.string().nullable(),
  tripEndDate: z.string().nullable(),

  arrivalDate: z.string().nullable(),
  departureDate: z.string().nullable(),
  arrivalTime: z.string().nullable(),
  departureTime: z.string().nullable(),

  pickupDateTime: z.string().nullable(),
  returnDateTime: z.string().nullable(),

  passengerCount: z.number().int().positive().nullable(),
  luggageCount: z.number().int().nonnegative().nullable(),

  tripPurpose: z.enum([
    "business",
    "holiday",
    "family",
    "adventure",
    "other",
  ]).nullable(),

  budget: z.number().positive().nullable(),
  currency: z.string().nullable(),

  preferences: z.array(z.string()),

  rentalPreferences:
    TripRentalPreferencesSchema.optional(),

  summary: z.string(),
});

export type Trip = z.infer<typeof TripSchema>;