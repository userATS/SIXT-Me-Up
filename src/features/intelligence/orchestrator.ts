import { z } from "zod";

import { TripSchema } from "@/types/trip";
import { RentalContextSchema } from "@/types/rental";

import type { RentalContext } from "@/types/rental";
import type { RentalAction } from "@/types/action";

import { createContextFromTrip } from "./context";
import { determineRentalAction } from "./actions";

export const OfferSnapshotSchema = z.object({
  contextId: z.string().min(1),
  revision: z.number().int().nonnegative(),
  count: z.number().int().nonnegative(),
});

export const OrchestrationInputSchema =
  z.discriminatedUnion("type", [
    z.object({
      type: z.literal("initialize"),
      trip: TripSchema,
    }),

    z.object({
      type: z.literal("evaluate"),
      context: RentalContextSchema,
      offers: OfferSnapshotSchema.nullable().optional(),
    }),
  ]);

export type OrchestrationInput = z.infer<
  typeof OrchestrationInputSchema
>;

export interface OrchestrationResult {
  context: RentalContext;
  action: RentalAction;
}

export function orchestrateRental(
  input: OrchestrationInput
): OrchestrationResult {
  if (input.type === "initialize") {
    const context = createContextFromTrip(
      input.trip
    );

    return {
      context,
      action: determineRentalAction(context),
    };
  }

  return {
    context: input.context,

    action: determineRentalAction(
      input.context,
      input.offers ?? null
    ),
  };
}