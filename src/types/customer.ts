import { z } from "zod";

export const CustomerPreferencesSchema = z.object({
  transmission: z.enum([
    "automatic",
    "manual",
  ]).nullable(),

  mileagePreference: z.enum([
    "limited",
    "unlimited",
  ]).nullable(),

  spacePreference: z.enum([
    "compact",
    "spacious",
  ]).nullable(),

  comfortPreference: z.enum([
    "standard",
    "enhanced",
  ]).nullable(),

  protectionPreference: z.enum([
    "none",
    "basic",
    "comprehensive",
  ]).nullable(),

  pricePriority: z.enum([
    "cheapest",
    "balanced",
  ]).nullable(),
}).strict();

export const CustomerObservationSchema = z.object({
  rentalId: z.string().min(1),

  preferences: CustomerPreferencesSchema,

  observedAt: z.string().datetime(),
}).strict();

export const CustomerProfileSchema = z.object({
  version: z.literal(2),

  preferences: CustomerPreferencesSchema,

  observations: z.array(
    CustomerObservationSchema
  ).max(30),

  updatedAt: z.string().datetime(),
}).strict();

export type CustomerPreferences = z.infer<
  typeof CustomerPreferencesSchema
>;

export type CustomerObservation = z.infer<
  typeof CustomerObservationSchema
>;

export type CustomerProfile = z.infer<
  typeof CustomerProfileSchema
>;