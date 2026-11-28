import { z } from "zod";

import {
  callSixtTool,
  withSixtClient,
} from "@/features/sixt/client";

import {
  BookingSummaryRequestSchema,
  BookingSummarySchema,
  type BookingSummaryRequest,
  type BookingSummary,
} from "@/types/booking-summary";

const RawConsentSchema = z.object({
  consent_id: z.string().min(1),

  type: z.string().min(1),

  title: z.string().nullish(),

  description: z.string().nullish(),

  confirmation: z.unknown(),
}).passthrough();

const RawBookingSummarySchema = z.object({
  booking_id: z.string().min(1),

  currency: z.string().length(3),

  total_price: z.string().min(1),

  missing_driver_fields:
    z.array(z.string()).optional(),

  terms:
    z.array(RawConsentSchema).optional(),

  consents:
    z.array(RawConsentSchema).optional(),

  next_step: z.string().nullish(),
}).passthrough();

export function normalizeBookingSummary(
  raw: unknown
): BookingSummary {
  const response =
    RawBookingSummarySchema.parse(raw);

  const currency =
    response.currency.toUpperCase();

  const priceMatch =
    response.total_price.trim().match(
      /^(\d+(?:\.\d{1,2})?)\s+([A-Z]{3})$/i
    );

  if (!priceMatch) {
    throw new Error(
      "Unable to verify the final booking price."
    );
  }

  if (
    priceMatch[2].toUpperCase() !== currency
  ) {
    throw new Error(
      "Booking summary currency mismatch."
    );
  }

  const amount = Number(priceMatch[1]);

  if (
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    throw new Error(
      "Invalid final booking price."
    );
  }

  const rawConsents =
    response.terms ??
    response.consents;

  const consents = (rawConsents ?? []).map(
    (consent) => ({
      id: consent.consent_id,

      type: consent.type,

      title: consent.title ?? null,

      description:
        consent.description ?? null,

      confirmation:
        consent.confirmation ?? null,
    })
  );

  const consentIds =
    consents.map((consent) => consent.id);

  if (
    new Set(consentIds).size !==
    consentIds.length
  ) {
    throw new Error(
      "Duplicate booking consent IDs."
    );
  }

  return BookingSummarySchema.parse({
    bookingId: response.booking_id,

    currency,

    totalPrice: {
      amount,
      currency,
    },

    // Preserve the exact provider price string.
    agreedTotalPrice: response.total_price,

    missingDriverFields: [
      ...new Set(
        response.missing_driver_fields ?? []
      ),
    ],

    driverFieldsVerified:
      response.missing_driver_fields !== undefined,

    consents,

    consentsVerified:
      rawConsents !== undefined &&
      rawConsents.length > 0 &&
      rawConsents.every(
        (consent) =>
          consent.confirmation !== undefined
      ),

    nextStep:
      response.next_step ?? null,

    // Keep only explicitly selected metadata.
    providerDetails: {
      next_step: response.next_step ?? null,
    },

    retrievedAt:
      new Date().toISOString(),
  });
}

export async function getSixtBookingSummary(
  input: BookingSummaryRequest
): Promise<BookingSummary> {
  const request =
    BookingSummaryRequestSchema.parse(input);

  return withSixtClient(async (client) => {
    const args: Record<string, unknown> = {
      booking_id: request.bookingId,

      language: request.language,
    };

    if (request.currency) {
      args.currency = request.currency;
    }

    const response = await callSixtTool(
      client,
      "GetBookingSummary",
      args
    );

    const summary =
      normalizeBookingSummary(
        response.structuredContent
      );

    if (
      summary.bookingId !== request.bookingId
    ) {
      throw new Error(
        "Booking summary identity mismatch."
      );
    }

    if (
      request.currency &&
      summary.currency !== request.currency
    ) {
      throw new Error(
        "Booking summary currency mismatch."
      );
    }

    return summary;
  });
}