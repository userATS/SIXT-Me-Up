import { z } from "zod";

export const CalendarEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  location: z.string(),
  startsAt: z.string(),
  endsAt: z.string().nullable(),
  allDay: z.boolean(),
});

export const ProactiveSuggestionSchema = z.object({
  id: z.string(),
  eventIds: z.array(z.string()).min(1),

  type: z.enum([
    "travel",
    "business",
    "road_trip",
    "leisure",
    "transport",
    "other",
  ]),

  title: z.string().min(1).max(100),
  description: z.string().min(1).max(500),
  destination: z.string().nullable(),
  startsAt: z.string(),

  confidence: z.number().min(0).max(1),
  relevance: z.number().min(0).max(1),

  reason: z.string(),
  rentalInput: z.string().min(1).max(5000),
});

export const ProactiveResultSchema = z.object({
  suggestions: z.array(ProactiveSuggestionSchema).max(5),
});

export type CalendarEvent = z.infer<
  typeof CalendarEventSchema
>;

export type ProactiveSuggestion = z.infer<
  typeof ProactiveSuggestionSchema
>;

export type ProactiveResult = z.infer<
  typeof ProactiveResultSchema
>;