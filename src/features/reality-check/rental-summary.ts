import type {
  RentalContext,
} from "@/types/rental";

import type {
  OfferPrice,
} from "@/types/offer";

import {
  getSixtBookingSummary,
} from "@/features/sixt/booking-summary";

import {
  RentalSummaryInputSchema,
  RentalSummarySchema,
  type RentalSummaryInput,
  type RentalSummary,
} from "@/types/booking-summary";

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function evaluateBudget(
  context: RentalContext,
  total: OfferPrice
): RentalSummary["pricing"]["budgetStatus"] {
  const budget = context.budget;

  if (
    budget.value === null ||
    budget.strength === "flexible"
  ) {
    return "not_specified";
  }

  if (
    budget.value.currency === null ||
    budget.value.currency !== total.currency
  ) {
    return "unknown";
  }

  return total.amount <= budget.value.amount
    ? "within_budget"
    : "over_budget";
}

export async function createRentalSummary(
  input: RentalSummaryInput
): Promise<RentalSummary> {
  const request =
    RentalSummaryInputSchema.parse(input);

  const context = request.context;

  const configuration =
    request.configuration;

  if (
    configuration.contextId !== context.id ||
    configuration.revision !== context.revision
  ) {
    throw new Error(
      "Rental configuration is outdated."
    );
  }

  if (
    configuration.status !== "ready" ||
    configuration.stage !== "complete" ||
    !configuration.canContinue ||
    !configuration.draft ||
    !configuration.actualTotal
  ) {
    throw new Error(
      "Rental configuration is not ready for a booking summary."
    );
  }

  const bookingId =
    configuration.draft.bookingId;

  const configuredTotal =
    configuration.actualTotal;

  const mileage =
    configuration.mileageConfiguration;

  const protection =
    configuration.protection?.configuration;

  const addOnConfiguration =
    configuration.addOns?.configuration;

  if (
    !mileage ||
    !protection ||
    !addOnConfiguration
  ) {
    throw new Error(
      "Rental configuration is incomplete."
    );
  }

  if (
    mileage.bookingId !== bookingId ||
    protection.bookingId !== bookingId ||
    addOnConfiguration.bookingId !== bookingId
  ) {
    throw new Error(
      "Rental configuration booking identity mismatch."
    );
  }

  const providerSummary =
    await getSixtBookingSummary({
      bookingId,

      currency: configuredTotal.currency,

      language: request.language,
    });

  const finalTotal =
    providerSummary.totalPrice;

  const baseTotal =
    configuration.baseTotal;

  if (
    baseTotal.currency !== finalTotal.currency ||
    configuredTotal.currency !== finalTotal.currency
  ) {
    throw new Error(
      "Rental summary contains inconsistent currencies."
    );
  }

  const configurationDifference =
    roundMoney(
      configuredTotal.amount -
      baseTotal.amount
    );

  const summaryDifference =
    roundMoney(
      finalTotal.amount -
      configuredTotal.amount
    );

  const priceChanged =
    summaryDifference !== 0;

  const budgetStatus =
    evaluateBudget(context, finalTotal);

  const requiredBudget =
    context.budget.strength === "required" &&
    context.budget.value !== null;

  const warnings = [
    ...configuration.warnings,
  ];

  if (priceChanged) {
    warnings.push(
      "The final provider price differs from the configured rental price."
    );
  }

  if (
    budgetStatus === "over_budget" &&
    !requiredBudget
  ) {
    warnings.push(
      "The final rental price exceeds your preferred budget."
    );
  }

  if (
    !providerSummary.driverFieldsVerified
  ) {
    warnings.push(
      "Required driver information could not be verified."
    );
  }

  if (
    !providerSummary.consentsVerified
  ) {
    warnings.push(
      "Required booking consents could not be verified."
    );
  }

  const addOns =
    addOnConfiguration.options.addOns
      .filter(
        (addon) =>
          addon.isSelected &&
          !addon.isProtection
      )
      .map((addon) => ({
        id: addon.id,

        name: addon.name,

        quantity: addon.selectedQuantity,

        priceLabel: addon.pricing.label,
      }));

  let status: RentalSummary["status"] =
    "ready_for_review";

  let message =
    "Your rental configuration and final provider price are ready for review.";

  if (
    requiredBudget &&
    budgetStatus === "over_budget"
  ) {
    status = "budget_exceeded";

    message =
      "The final rental price exceeds your required budget.";
  } else if (
    requiredBudget &&
    budgetStatus === "unknown"
  ) {
    status = "needs_review";

    message =
      "The final rental budget cannot be verified.";
  } else if (
    providerSummary.missingDriverFields.length > 0
  ) {
    status = "driver_information_required";

    message =
      "Your rental is configured. Additional driver information is required before booking.";
  } else if (
    !providerSummary.driverFieldsVerified ||
    !providerSummary.consentsVerified ||
    warnings.length > 0
  ) {
    status = "needs_review";

    message =
      "Your rental price is available, but some booking details require review.";
  }

  return RentalSummarySchema.parse({
    contextId: context.id,

    revision: context.revision,

    bookingId,

    status,

    vehicleName:
      configuration.offer.title,

    pickupLocation:
      context.pickupLocation.value?.name ?? null,

    returnLocation:
      context.returnLocation.value?.name ?? null,

    pickupDateTime:
      context.pickupDateTime.value,

    returnDateTime:
      context.returnDateTime.value,

    mileage: {
      name:
        mileage.selectedPlan.title,

      unlimited:
        mileage.selectedPlan.unlimited,

      includedKilometers:
        mileage.selectedPlan.includedKilometers,
    },

    protection: {
      name:
        protection.selectedPackage.name,

      features:
        protection.selectedPackage.features,

      deductibleText:
        protection.selectedPackage.deductibleText,
    },

    addOns,

    pricing: {
      baseTotal,

      configuredTotal,

      finalTotal,

      configurationDifference,

      summaryDifference,

      priceChanged,

      budgetStatus,
    },

    missingDriverFields:
      providerSummary.missingDriverFields,

    consents:
      providerSummary.consents,

    providerSummary,

    warnings: [...new Set(warnings)],

    requiresExplicitConfirmation: true,

    canRequestConfirmation:
      status === "ready_for_review",

    message,

    createdAt:
      new Date().toISOString(),
  });
}