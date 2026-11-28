import {
  callSixtTool,
  withSixtClient,
} from "./client";

import {
  MileageRequestSchema,
  MileageOptionsSchema,
  MileagePlanSchema,
  SixtRawMileageResponseSchema,
  type MileageRequest,
  type MileageOptions,
  type MileagePlan,
  type SixtRawMileagePlan,
} from "@/types/mileage";

import type {
  OfferPrice,
} from "@/types/offer";

// ========================================
// PRICE NORMALIZATION
// ========================================

function parsePrice(
  value: string | undefined
): OfferPrice | null {
  if (!value) {
    return null;
  }

  const match = value.trim().match(
    /^(\d+(?:\.\d{1,2})?)\s+([A-Z]{3})(?:\s+one-time)?$/i
  );

  if (!match) {
    return null;
  }

  const amount = Number(match[1]);

  if (
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    return null;
  }

  return {
    amount,
    currency: match[2].toUpperCase(),
  };
}

// ========================================
// MILEAGE NORMALIZATION
// ========================================

function parseIncludedKilometers(
  title: string
): number | null {
  const match = title.trim().match(
    /^(\d{1,3}(?:,\d{3})+|\d+)\s*(?:km|kilometers|kilometres)$/i
  );

  if (!match) {
    return null;
  }

  const amount = Number(
    match[1].replace(/,/g, "")
  );

  if (
    !Number.isSafeInteger(amount) ||
    amount < 0
  ) {
    return null;
  }

  return amount;
}

function isUnlimitedMileage(
  title: string
): boolean {
  return /^unlimited\s+(?:km|kilometers|kilometres)$/i
    .test(title.trim());
}

function normalizeMileagePlan(
  raw: SixtRawMileagePlan
): MileagePlan {
  const unlimited =
    isUnlimitedMileage(raw.title);

  return MileagePlanSchema.parse({
    id: raw.plan_number,

    title: raw.title,

    description: raw.description ?? "",

    includedKilometers: unlimited
      ? null
      : parseIncludedKilometers(raw.title),

    unlimited,

    extraKilometerPrice:
      parsePrice(raw.extra_mileage_cost),

    packagePrice:
      parsePrice(raw.price_label),

    priceLabel:
      raw.price_label ?? null,

    isSelected:
      raw.is_selected,
  });
}

export function normalizeMileageOptions(
  raw: unknown
): MileageOptions {
  const response =
    SixtRawMileageResponseSchema.parse(raw);

  const currentTotalPrice =
    parsePrice(response.total_price);

  if (!currentTotalPrice) {
    throw new Error(
      "Unable to parse current rental total."
    );
  }

  if (
    currentTotalPrice.currency !==
    response.currency.toUpperCase()
  ) {
    throw new Error(
      "Inconsistent mileage response currency."
    );
  }

  const plans = response.mileage_plans.map(
    normalizeMileagePlan
  );

  const selectedPlans = plans.filter(
    (plan) => plan.isSelected
  );

  if (selectedPlans.length > 1) {
    throw new Error(
      "Multiple mileage plans are selected."
    );
  }

  if (
    new Set(plans.map((plan) => plan.id)).size !==
    plans.length
  ) {
    throw new Error(
      "Duplicate mileage plan IDs."
    );
  }

  return MileageOptionsSchema.parse({
    bookingId: response.booking_id,

    currency: response.currency.toUpperCase(),

    currentTotalPrice,

    plans,

    selectedPlanId:
      selectedPlans[0]?.id ?? null,

    autoSelected:
      response.auto_selected ?? false,

    nextStep:
      response.next_step ?? null,

    retrievedAt:
      new Date().toISOString(),
  });
}

// ========================================
// SIXT MILEAGE DISCOVERY
// ========================================

export async function getSixtMileagePlans(
  input: MileageRequest
): Promise<MileageOptions> {
  const validated =
    MileageRequestSchema.parse(input);

  return withSixtClient(async (client) => {
    const args: Record<string, unknown> = {
      booking_id: validated.bookingId,

      language: validated.language,
    };

    if (validated.currency) {
      args.currency = validated.currency;
    }

    const result = await callSixtTool(
      client,
      "GetMileagePlans",
      args
    );

    const options =
      normalizeMileageOptions(
        result.structuredContent
      );

    if (
      options.bookingId !==
      validated.bookingId
    ) {
      throw new Error(
        "Mileage response booking ID mismatch."
      );
    }

    if (
      validated.currency &&
      options.currency !== validated.currency
    ) {
      throw new Error(
        "Mileage response currency mismatch."
      );
    }

    return options;
  });
}