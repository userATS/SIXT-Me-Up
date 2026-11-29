import { z } from "zod";

import { TripSchema } from "@/types/trip";

import {
  ProactiveSuggestionSchema,
} from "@/types/proactive";

import {
  MatchedOfferSchema,
} from "@/types/matching";

import {
  RentalContextSchema,
} from "@/types/rental";

import {
  RentalConfigurationResultSchema,
} from "@/types/rental-configuration";

import {
  OfferPriceSchema,
} from "@/types/offer";

export const ConversationHistoryMessageSchema =
  z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(4000),
  });

export const ConversationRentalSnapshotSchema =
  z.object({
    contextId: z.string(),

    revision: z.number().int().nonnegative(),

    recommended:
      MatchedOfferSchema.nullable(),

    alternatives:
      z.array(MatchedOfferSchema).max(15),

    configuration:
      RentalConfigurationResultSchema.nullable(),

    verifiedTotal:
      OfferPriceSchema.nullable(),

    isConfiguring: z.boolean(),
  });

export const ConversationMemorySchema =
  z.object({
    originalTrip:
      TripSchema.nullable().default(null),

    calendarSuggestion:
      ProactiveSuggestionSchema.nullable()
        .default(null),

    history:
      z.array(
        ConversationHistoryMessageSchema
      ).max(30).default([]),

    previousContexts:
      z.array(RentalContextSchema)
        .max(5)
        .default([]),

    rental:
      ConversationRentalSnapshotSchema
        .nullable()
        .default(null),
  });

export type ConversationHistoryMessage =
  z.infer<
    typeof ConversationHistoryMessageSchema
  >;

export type ConversationRentalSnapshot =
  z.infer<
    typeof ConversationRentalSnapshotSchema
  >;

export type ConversationMemory =
  z.infer<typeof ConversationMemorySchema>;