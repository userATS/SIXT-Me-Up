import { z } from "zod";

export const CreateBookingInputSchema = z.object({
  matrixId: z.string().trim().min(1),

  offerId: z.string().trim().min(1),

  currency: z.string()
    .regex(/^[A-Z]{3}$/)
    .optional(),

  language: z.string()
    .min(2)
    .max(20)
    .default("en"),
}).strict();

export const SixtBookingDraftResponseSchema =
  z.object({
    booking_id: z.string().min(1),
    next_step: z.string().optional(),
  }).passthrough();

export const BookingDraftSchema = z.object({
  bookingId: z.string().min(1),

  matrixId: z.string().min(1),

  offerId: z.string().min(1),

  provider: z.literal("sixt"),

  status: z.literal("draft"),

  nextStep: z.string().nullable(),

  createdAt: z.iso.datetime(),
});

export type CreateBookingInput = z.infer<
  typeof CreateBookingInputSchema
>;

export type SixtBookingDraftResponse = z.infer<
  typeof SixtBookingDraftResponseSchema
>;

export type BookingDraft = z.infer<
  typeof BookingDraftSchema
>;