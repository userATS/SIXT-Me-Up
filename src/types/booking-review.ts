import { z } from "zod";

import { RentalContextSchema } from "@/types/rental";
import { RentalConfigurationResultSchema } from "@/types/rental-configuration";
import { RentalSummarySchema } from "@/types/booking-summary";

export const BookingReviewSessionSchema = z.object({
  context: RentalContextSchema,
  configuration: RentalConfigurationResultSchema,
  summary: RentalSummarySchema,
}).superRefine((session, ctx) => {
  const { context, configuration, summary } = session;

  if (
    configuration.contextId !== context.id ||
    summary.contextId !== context.id ||
    configuration.revision !== context.revision ||
    summary.revision !== context.revision
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Outdated booking session.",
    });
  }

  if (
    !configuration.draft ||
    configuration.draft.bookingId !== summary.bookingId ||
    configuration.status !== "ready" ||
    !configuration.canContinue
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Booking draft is not ready for review.",
    });
  }
});

export const BookingReviewChangeSchema =
  z.discriminatedUnion("type", [
    z.object({
      type: z.literal("mileage"),
      planId: z.string().min(1),
    }),
    z.object({
      type: z.literal("protection"),
      packageId: z.string().min(1),
    }),
    z.object({
      type: z.literal("addon"),
      addOnId: z.string().min(1),
      quantity: z.number().int().nonnegative(),
    }),
  ]);

export const BookingReviewRequestSchema = z.object({
  session: BookingReviewSessionSchema,
  change: BookingReviewChangeSchema,
}).strict();

export type BookingReviewSession =
  z.infer<typeof BookingReviewSessionSchema>;

export type BookingReviewChange =
  z.infer<typeof BookingReviewChangeSchema>;

export type BookingReviewRequest =
  z.infer<typeof BookingReviewRequestSchema>;