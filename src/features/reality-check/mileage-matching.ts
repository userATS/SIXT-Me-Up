import type {
  RentalContext,
} from "@/types/rental";

import type {
  MileageOptions,
  MileagePlan,
} from "@/types/mileage";

import type {
  OfferPrice,
} from "@/types/offer";

import {
  MileageMatchingResultSchema,
  type MileageCandidate,
  type MileageMatchingResult,
} from "@/types/mileage-matching";

function roundMoney(amount: number): number {
  return Math.round(
    (amount + Number.EPSILON) * 100
  ) / 100;
}

function createPrice(
  amount: number,
  currency: string
): OfferPrice {
  return {
    amount: roundMoney(amount),
    currency,
  };
}

function sameCurrency(
  first: string,
  second: string
): boolean {
  return first.toUpperCase() ===
    second.toUpperCase();
}

function estimateBookingTotal(
  plan: MileagePlan,
  options: MileageOptions
): OfferPrice | null {
  const currentTotal =
    options.currentTotalPrice;

  if (plan.isSelected) {
    return currentTotal;
  }

  if (!plan.packagePrice) {
    return null;
  }

  if (
    !sameCurrency(
      plan.packagePrice.currency,
      currentTotal.currency
    )
  ) {
    return null;
  }

  const selectedPlan = options.plans.find(
    (item) => item.isSelected
  );

  if (!selectedPlan) {
    return null;
  }

  // A selected plan without a price label is
  // treated as the current baseline only when
  // it is the limited included-mileage plan.

  let selectedPackageCost: number;

  if (selectedPlan.packagePrice) {
    if (
      !sameCurrency(
        selectedPlan.packagePrice.currency,
        currentTotal.currency
      )
    ) {
      return null;
    }

    selectedPackageCost =
      selectedPlan.packagePrice.amount;
  } else if (
    !selectedPlan.unlimited &&
    selectedPlan.includedKilometers !== null &&
    selectedPlan.priceLabel === null
  ) {
    selectedPackageCost = 0;
  } else {
    return null;
  }

  const estimatedAmount =
    currentTotal.amount -
    selectedPackageCost +
    plan.packagePrice.amount;

  if (estimatedAmount < 0) {
    return null;
  }

  return createPrice(
    estimatedAmount,
    currentTotal.currency
  );
}

function estimateOverageCost(
  plan: MileagePlan,
  distance: number | null,
  currency: string
): OfferPrice | null {
  if (plan.unlimited) {
    return createPrice(0, currency);
  }

  if (
    distance === null ||
    plan.includedKilometers === null
  ) {
    return null;
  }

  const extraKilometers = Math.max(
    0,
    distance - plan.includedKilometers
  );

  if (extraKilometers === 0) {
    return createPrice(0, currency);
  }

  if (
    !plan.extraKilometerPrice ||
    !sameCurrency(
      plan.extraKilometerPrice.currency,
      currency
    )
  ) {
    return null;
  }

  return createPrice(
    extraKilometers *
      plan.extraKilometerPrice.amount,
    currency
  );
}

function evaluatePlan(
  context: RentalContext,
  options: MileageOptions,
  plan: MileagePlan
): MileageCandidate {
  let eligible = true;

  const reasons: string[] = [];
  const warnings: string[] = [];

  const distance =
    context.estimatedDrivingDistance.value;

  const preference =
    context.mileagePreference;

  const budget = context.budget;

  const estimatedBookingTotal =
    estimateBookingTotal(plan, options);

  const estimatedOverageCost =
    estimateOverageCost(
      plan,
      distance,
      options.currency
    );

  const estimatedDrivingTotal =
    estimatedBookingTotal &&
    estimatedOverageCost
      ? createPrice(
          estimatedBookingTotal.amount +
            estimatedOverageCost.amount,
          options.currency
        )
      : null;

  let preferenceMatched = true;

  // ========================================
  // MILEAGE PREFERENCE
  // ========================================

  if (
    preference.value !== null &&
    preference.value !== "any" &&
    preference.strength !== "flexible"
  ) {
    preferenceMatched =
      preference.value === "unlimited"
        ? plan.unlimited
        : !plan.unlimited &&
          plan.includedKilometers !== null;

    if (!preferenceMatched) {
      if (preference.strength === "required") {
        eligible = false;
      }

      warnings.push(
        "This plan does not match your mileage preference."
      );
    } else {
      reasons.push(
        "Matches your mileage preference."
      );
    }
  }

  // ========================================
  // DISTANCE SUITABILITY
  // ========================================

  if (plan.unlimited) {
    reasons.push(
      "No mileage limit for your rental."
    );
  } else if (
    distance !== null &&
    plan.includedKilometers !== null
  ) {
    if (distance <= plan.includedKilometers) {
      reasons.push(
        "Your estimated driving distance is covered."
      );
    } else {
      const extra = Math.ceil(
        distance - plan.includedKilometers
      );

      warnings.push(
        `Your estimated distance exceeds the included mileage by approximately ${extra} km.`
      );
    }
  } else {
    warnings.push(
      "Your mileage coverage cannot yet be fully evaluated."
    );
  }

  // ========================================
  // PRICE VERIFICATION
  // ========================================

  if (!estimatedBookingTotal) {
    warnings.push(
      "The booking total for this plan cannot be estimated reliably."
    );
  }

  if (
    distance !== null &&
    !estimatedDrivingTotal
  ) {
    warnings.push(
      "The estimated driving cost cannot be calculated reliably."
    );
  }

  // ========================================
  // BUDGET VALIDATION
  // ========================================

  let budgetStatus:
    MileageCandidate["budgetStatus"] =
      "not_specified";

  if (
    budget.value &&
    budget.strength !== "flexible"
  ) {
    const budgetPrice =
      estimatedDrivingTotal ??
      estimatedBookingTotal;

    const currencyMatches =
      budgetPrice !== null &&
      budget.value.currency !== null &&
      sameCurrency(
        budgetPrice.currency,
        budget.value.currency
      );

    if (!currencyMatches || !budgetPrice) {
      budgetStatus = "unknown";
    } else if (
      budgetPrice.amount >
      budget.value.amount
    ) {
      budgetStatus = "over_budget";
    } else if (!estimatedDrivingTotal) {
      budgetStatus = "unknown";
    } else {
      budgetStatus = "within_budget";
    }

    if (budgetStatus === "over_budget") {
      warnings.push(
        "This plan exceeds your rental budget."
      );

      if (budget.strength === "required") {
        eligible = false;
      }
    }

    if (budgetStatus === "unknown") {
      warnings.push(
        "Compliance with your budget cannot be fully verified."
      );
    }

    if (budgetStatus === "within_budget") {
      reasons.push(
        "Estimated mileage-related rental costs are within your budget."
      );
    }
  }

  if (plan.isSelected) {
    reasons.push(
      "This is your currently selected mileage plan."
    );
  }

  return {
    plan,

    eligible,

    estimatedBookingTotal,

    estimatedOverageCost,

    estimatedDrivingTotal,

    budgetStatus,

    preferenceMatched,

    reasons,

    warnings,
  };
}

function compareCandidates(
  first: MileageCandidate,
  second: MileageCandidate,
  context: RentalContext
): number {
  const budgetRequired =
    context.budget.value !== null &&
    context.budget.strength === "required";

  if (budgetRequired) {
    const firstVerified =
      first.budgetStatus === "within_budget";

    const secondVerified =
      second.budgetStatus === "within_budget";

    if (firstVerified !== secondVerified) {
      return firstVerified ? -1 : 1;
    }
  }

  const cheapestRequested =
    context.pricePriority.value === "cheapest" &&
    context.pricePriority.strength !== "flexible" &&
    context.pricePriority.source !== "profile";

  const preference = context.mileagePreference;

  const activePreference =
    preference.value !== null &&
    preference.value !== "any" &&
    preference.strength !== "flexible";

  if (
    activePreference &&
    (!cheapestRequested ||
      preference.strength === "required") &&
    first.preferenceMatched !==
      second.preferenceMatched
  ) {
    return first.preferenceMatched ? -1 : 1;
  }

  const distance =
    context.estimatedDrivingDistance.value;

  // With no distance estimate and no active
  // mileage preference, preserve the current
  // plan unless the customer requests cheapest.

  if (
    distance === null &&
    !activePreference &&
    !cheapestRequested &&
    first.plan.isSelected !==
      second.plan.isSelected
  ) {
    return first.plan.isSelected ? -1 : 1;
  }

  const firstPrice = distance === null
    ? first.estimatedBookingTotal
    : first.estimatedDrivingTotal;

  const secondPrice = distance === null
    ? second.estimatedBookingTotal
    : second.estimatedDrivingTotal;

  if (
    firstPrice !== null &&
    secondPrice === null
  ) {
    return -1;
  }

  if (
    firstPrice === null &&
    secondPrice !== null
  ) {
    return 1;
  }

  if (
    firstPrice &&
    secondPrice &&
    firstPrice.amount !== secondPrice.amount
  ) {
    return firstPrice.amount -
      secondPrice.amount;
  }

  if (
    first.plan.isSelected !==
    second.plan.isSelected
  ) {
    return first.plan.isSelected ? -1 : 1;
  }

  return first.plan.id.localeCompare(
    second.plan.id
  );
}

export function matchMileagePlans(
  context: RentalContext,
  options: MileageOptions
): MileageMatchingResult {
  const candidates = options.plans.map(
    (plan) =>
      evaluatePlan(context, options, plan)
  );

  const eligible = candidates
    .filter((candidate) => candidate.eligible)
    .sort((first, second) =>
      compareCandidates(
        first,
        second,
        context
      )
    );

  const rejected = candidates.filter(
    (candidate) => !candidate.eligible
  );

  const base = {
    contextId: context.id,

    revision: context.revision,

    bookingId: options.bookingId,

    estimatedDrivingDistance:
      context.estimatedDrivingDistance.value,

    rejected,
  };

  const recommended = eligible[0] ?? null;

  if (!recommended) {
    return MileageMatchingResultSchema.parse({
      ...base,

      status: "no_match",

      recommended: null,

      alternatives: [],

      message:
        "No mileage plan matches all your current requirements.",
    });
  }

  const requiredBudgetUnverified =
    context.budget.value !== null &&
    context.budget.strength === "required" &&
    recommended.budgetStatus === "unknown";

  const priceUnverified =
    recommended.estimatedBookingTotal === null;

  const drivingCostUnverified =
    context.estimatedDrivingDistance.value !== null &&
    recommended.estimatedDrivingTotal === null;

  const needsReview =
    requiredBudgetUnverified ||
    priceUnverified ||
    drivingCostUnverified;

  let message: string;

  if (needsReview) {
    message =
      "A mileage option is available, but its costs or budget suitability require review.";
  } else if (
    recommended.plan.unlimited
  ) {
    message =
      "Unlimited mileage is recommended based on your current rental needs.";
  } else if (
    context.estimatedDrivingDistance.value === null
  ) {
    message =
      "The current mileage needs do not justify assuming a specific driving distance.";
  } else {
    message =
      "This mileage plan offers a suitable balance of coverage and estimated cost.";
  }

  return MileageMatchingResultSchema.parse({
    ...base,

    status: needsReview
      ? "needs_review"
      : "recommended",

    recommended,

    alternatives: eligible.slice(1),

    message,
  });
}