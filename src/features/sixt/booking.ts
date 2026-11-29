import {
  callSixtTool,
  withSixtClient,
} from "./client";

import {
  BookingDraftSchema,
  CreateBookingInputSchema,
  SixtBookingDraftResponseSchema,
  type BookingDraft,
  type CreateBookingInput,
} from "@/types/booking";

export async function createSixtBooking(
  input: CreateBookingInput
): Promise<BookingDraft> {
  const validated =
    CreateBookingInputSchema.parse(input);

  return withSixtClient(async (client) => {
    const args: Record<string, unknown> = {
      offer_matrix_id: validated.matrixId,
      offer_id: validated.offerId,
      language: validated.language,
    };

    if (validated.currency) {
      args.currency = validated.currency;
    }

    const result = await callSixtTool(
      client,
      "CreateBooking",
      args
    );

    const response =
      SixtBookingDraftResponseSchema.parse(
        result.structuredContent
      );

    return BookingDraftSchema.parse({
      bookingId: response.booking_id,

      matrixId: validated.matrixId,

      offerId: validated.offerId,

      provider: "sixt",

      status: "draft",

      nextStep: response.next_step ?? null,

      createdAt: new Date().toISOString(),
    });
  });
}