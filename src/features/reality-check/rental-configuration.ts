import type {
  RentalContext,
} from "@/types/rental";

import type {
  OfferPrice,
} from "@/types/offer";

import {
  createSixtBooking,
} from "@/features/sixt/booking";

import {
  getSixtMileagePlans,
} from "@/features/sixt/mileage";

import {
  matchMileagePlans,
} from "@/features/reality-check/mileage-matching";

import {
  configureSixtMileagePlan,
} from "@/features/sixt/mileage-configuration";

import {
  integrateSixtProtection,
} from "@/features/reality-check/protection-integration";

import {
  integrateSixtAddOns,
} from "@/features/reality-check/addon-integration";

import {
  resolveConfigurationPreferences,
} from "@/features/reality-check/configuration-preferences";

import {
  RentalConfigurationInputSchema,
  RentalConfigurationResultSchema,
  type RentalConfigurationInput,
  type RentalConfigurationResult,
  type RentalConfigurationStage,
} from "@/types/rental-configuration";

type BudgetStatus =
  RentalConfigurationResult["budgetStatus"];

function evaluateBudget(
  context: RentalContext,
  total: OfferPrice | null
): BudgetStatus {
  const budget = context.budget;

  if (
    budget.value === null ||
    budget.strength === "flexible"
  ) {
    return "not_specified";
  }

  if (
    total === null ||
    budget.value.currency === null ||
    budget.value.currency !== total.currency
  ) {
    return "unknown";
  }

  return total.amount <= budget.value.amount
    ? "within_budget"
    : "over_budget";
}

export async function configureRental(
  input: RentalConfigurationInput
): Promise<RentalConfigurationResult> {
  const request =
    RentalConfigurationInputSchema.parse(input);

  const context = request.context;
  const offer = request.offer;

  const currency =
    offer.totalPrice.currency;

  let stage: RentalConfigurationStage =
    "booking";

  let draft:
    RentalConfigurationResult["draft"] =
    null;

  let mileageMatching:
    RentalConfigurationResult["mileageMatching"] =
    null;

  let mileageConfiguration:
    RentalConfigurationResult["mileageConfiguration"] =
    null;

  let protection:
    RentalConfigurationResult["protection"] =
    null;

  let addOns:
    RentalConfigurationResult["addOns"] =
    null;

  let actualTotal: OfferPrice | null =
    null;

  let nextStep: string | null =
    null;

  const warnings: string[] = [];

  const requiredBudget =
    context.budget.value !== null &&
    context.budget.strength === "required";

  function finish(
    status: RentalConfigurationResult["status"],
    message: string
  ): RentalConfigurationResult {
    return RentalConfigurationResultSchema.parse({
      contextId: context.id,

      revision: context.revision,

      status,

      stage,

      offer,

      draft,

      mileageMatching,

      mileageConfiguration,

      protection,

      addOns,

      baseTotal: offer.totalPrice,

      actualTotal,

      budgetStatus:
        evaluateBudget(
          context,
          actualTotal
        ),

      warnings,

      nextStep,

      canContinue: status === "ready",

      message,

      configuredAt:
        new Date().toISOString(),
    });
  }

  function checkRequiredBudget():
    RentalConfigurationResult | null {
    if (!requiredBudget) return null;

    const status = evaluateBudget(
      context,
      actualTotal
    );

    if (status === "over_budget") {
      return finish(
        "budget_exceeded",
        "The current rental total exceeds your required budget."
      );
    }

    if (status === "unknown") {
      return finish(
        "needs_review",
        "The current rental budget cannot be verified."
      );
    }

    return null;
  }

  // Resolve add-on requirements before mutating a draft.

  const resolvedPreferences =
    resolveConfigurationPreferences(
      context,
      request.addOnPreferences
    );

  warnings.push(
    ...resolvedPreferences.warnings
  );

  if (
    resolvedPreferences.requiresReview
  ) {
    return finish(
      "needs_review",
      "Some rental requirements need clarification."
    );
  }

  // Validate basic offer compatibility.

  if (
    context.passengerCount.value !== null &&
    offer.passengerCount <
      context.passengerCount.value
  ) {
    return finish(
      "no_match",
      "The selected vehicle has insufficient passenger capacity."
    );
  }

  if (
    context.luggageCount.value !== null &&
    offer.luggageCount <
      context.luggageCount.value
  ) {
    return finish(
      "no_match",
      "The selected vehicle has insufficient luggage capacity."
    );
  }

  if (
    context.transmission.strength === "required" &&
    context.transmission.value !== null &&
    context.transmission.value !== "any" &&
    offer.transmission !==
      context.transmission.value
  ) {
    return finish(
      "no_match",
      "The selected vehicle does not meet the required transmission preference."
    );
  }

  if (
    requiredBudget &&
    evaluateBudget(
      context,
      offer.totalPrice
    ) !== "within_budget"
  ) {
    return finish(
      evaluateBudget(
        context,
        offer.totalPrice
      ) === "over_budget"
        ? "budget_exceeded"
        : "needs_review",

      "The selected vehicle price does not satisfy the required budget."
    );
  }

  try {
    // ========================================
    // BOOKING
    // ========================================

    if (request.existingDraft) {
      const existing =
        request.existingDraft;

      if (
        existing.offerId !== offer.id ||
        existing.matrixId !== offer.matrixId
      ) {
        return finish(
          "needs_review",
          "The existing draft does not match the selected vehicle offer."
        );
      }

      draft = existing;
    } else {
      draft = await createSixtBooking({
        matrixId: offer.matrixId,
        offerId: offer.id,
        currency,
        language: request.language,
      });
    }

    nextStep = draft.nextStep;

    const providerRequest = {
      bookingId: draft.bookingId,
      currency,
      language: request.language,
    };

    // ========================================
    // MILEAGE
    // ========================================

    stage = "mileage";

    const mileageOptions =
      await getSixtMileagePlans(
        providerRequest
      );

    actualTotal =
      mileageOptions.currentTotalPrice;

    mileageMatching =
      matchMileagePlans(
        context,
        mileageOptions
      );

    if (
      mileageMatching.status !== "recommended" ||
      mileageMatching.recommended === null
    ) {
      return finish(
        mileageMatching.status === "no_match"
          ? "no_match"
          : "needs_review",

        "The mileage requirements need further review."
      );
    }

    mileageConfiguration =
      await configureSixtMileagePlan({
        ...providerRequest,

        planId:
          mileageMatching.recommended.plan.id,

        expectedTotal:
          mileageMatching.recommended
            .estimatedBookingTotal ??
          undefined,
      });

    actualTotal =
      mileageConfiguration.actualTotal;

    nextStep =
      mileageConfiguration.nextStep;

    const mileageBudgetConflict =
      checkRequiredBudget();

    if (mileageBudgetConflict) {
      return mileageBudgetConflict;
    }

    // ========================================
    // PROTECTION
    // ========================================

    stage = "protection";

    protection =
      await integrateSixtProtection({
        ...providerRequest,

        context,

        billableDays:
          request.billableDays,
      });

    actualTotal =
      protection.actualTotal;

    nextStep =
      protection.nextStep;

    if (
      protection.status !== "configured" &&
      protection.status !== "already_selected"
    ) {
      return finish(
        protection.status,
        protection.message
      );
    }

    const protectionBudgetConflict =
      checkRequiredBudget();

    if (protectionBudgetConflict) {
      return protectionBudgetConflict;
    }

    // ========================================
    // ADD-ONS
    // ========================================

    stage = "addons";

    addOns =
      await integrateSixtAddOns({
        ...providerRequest,

        context,

        preferences:
          resolvedPreferences.preferences,

        billableDays:
          request.billableDays,
      });

    actualTotal =
      addOns.actualTotal;

    nextStep =
      addOns.nextStep;

    warnings.push(
      ...addOns.matching.warnings
    );

    if (
      addOns.status !== "configured" &&
      addOns.status !== "already_selected"
    ) {
      return finish(
        addOns.status,
        addOns.message
      );
    }

    const addOnBudgetConflict =
      checkRequiredBudget();

    if (addOnBudgetConflict) {
      return addOnBudgetConflict;
    }

    // ========================================
    // FINAL CONFIGURATION STATE
    // ========================================

    if (
      nextStep !== "GetBookingSummary" &&
      nextStep !== "ConfigureDriver"
    ) {
      return finish(
        "needs_review",
        "Rental preferences are configured, but the next SIXT workflow step requires verification."
      );
    }

    stage = "complete";

    return finish(
      "ready",
      "Your personalized rental configuration is ready for the booking summary."
    );
  } catch (error) {
    console.error(
      `Rental configuration failed at stage: ${stage}`,
      error
    );

    nextStep = null;

    warnings.push(
      "The provider state may have changed. Verify the existing draft before retrying."
    );

    return finish(
      "provider_error",
      "The rental configuration could not be completed. The current draft must be verified before retrying."
    );
  }
}