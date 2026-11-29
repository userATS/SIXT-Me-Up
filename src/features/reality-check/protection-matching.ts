import type {
  RentalContext,
} from "@/types/rental";

import type {
  ProtectionOptions,
  ProtectionPackage,
} from "@/types/protection";

import type {
  OfferPrice,
} from "@/types/offer";

import {
  ProtectionMatchingResultSchema,
  type ProtectionMatchingResult,
  type ProtectionCandidate,
  type ProtectionMatchReason,
} from "@/types/protection-matching";

type ProtectionLevel =
  | "none"
  | "basic"
  | "comprehensive"
  | "unknown";

function getProtectionLevel(
  protection: ProtectionPackage
): ProtectionLevel {
  switch (protection.iconId) {
    case "NoProtection":
      return "none";

    case "LightProtection":
      return "basic";

    case "MediumProtection":
    case "FullProtection":
      return "comprehensive";

    default:
      return "unknown";
  }
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function estimateBookingTotal(
  protection: ProtectionPackage,
  options: ProtectionOptions,
  billableDays: number | null
): OfferPrice | null {
  if (
    protection.id === options.selectedPackageId
  ) {
    return options.currentTotalPrice;
  }

  if (
    billableDays === null ||
    !Number.isInteger(billableDays) ||
    billableDays <= 0
  ) {
    return null;
  }

  const current = options.currentTotalPrice;

  const selected = options.packages.find(
    (item) =>
      item.id === options.selectedPackageId
  );

  if (
    options.selectedPackageId !== null &&
    !selected
  ) {
    return null;
  }

  if (
    !protection.dailyPrice ||
    protection.dailyPrice.currency !==
      current.currency
  ) {
    return null;
  }

  if (
    selected &&
    (
      !selected.dailyPrice ||
      selected.dailyPrice.currency !==
        current.currency
    )
  ) {
    return null;
  }

  const previousProtectionCost =
    (selected?.dailyPrice?.amount ?? 0) *
    billableDays;

  const newProtectionCost =
    protection.dailyPrice.amount *
    billableDays;

  const estimatedTotal = roundMoney(
    current.amount -
    previousProtectionCost +
    newProtectionCost
  );

  if (estimatedTotal < 0) {
    return null;
  }

  return {
    amount: estimatedTotal,
    currency: current.currency,
  };
}

function evaluateProtection(
  context: RentalContext,
  protection: ProtectionPackage,
  options: ProtectionOptions,
  billableDays: number | null
): ProtectionCandidate {
  let eligible = true;
  let requiresReview = false;
  let score = 0;

  const reasons: ProtectionMatchReason[] = [];

  const level = getProtectionLevel(
    protection
  );

  function addReason(
    code: string,
    message: string,
    type: ProtectionMatchReason["type"]
  ) {
    reasons.push({
      code,
      message,
      type,
    });
  }

  // ========================================
  // GENERAL PROTECTION PREFERENCE
  // ========================================

  const preference =
    context.protectionPreference;

  if (
    preference.value !== null &&
    preference.value !== "any" &&
    preference.strength !== "flexible"
  ) {
    if (level === preference.value) {
      score += 30;

      addReason(
        "protection_preference_matched",
        "Matches your general protection preference.",
        "match"
      );
    } else if (level === "unknown") {
      if (
        preference.strength === "required"
      ) {
        requiresReview = true;
      }

      addReason(
        "protection_level_unknown",
        "The protection level could not be verified.",
        "warning"
      );
    } else if (
      preference.strength === "required"
    ) {
      eligible = false;

      addReason(
        "protection_preference_mismatch",
        "Does not meet your required protection level.",
        "requirement"
      );
    } else {
      addReason(
        "protection_preference_tradeoff",
        "Differs from your preferred protection level.",
        "tradeoff"
      );
    }
  }

  // ========================================
  // INDIVIDUAL COVERAGE REQUIREMENTS
  // ========================================

  for (
    const preference of
    context.protectionCoveragePreferences
  ) {
    if (
      preference.strength === "flexible"
    ) {
      continue;
    }

    const covered =
      protection.coverage.includes(
        preference.coverage
      );

    if (covered) {
      score +=
        preference.strength === "required"
          ? 25
          : 15;

      addReason(
        `coverage_${preference.coverage}`,
        `Lists your requested coverage: ${
          preference.coverage.replaceAll("_", " ")
        }.`,
        "match"
      );

      continue;
    }

    if (
      preference.strength === "required"
    ) {
      eligible = false;

      addReason(
        `missing_${preference.coverage}`,
        `Required coverage is not verified: ${
          preference.coverage.replaceAll("_", " ")
        }.`,
        "requirement"
      );
    } else {
      addReason(
        `preferred_${preference.coverage}_missing`,
        `Preferred coverage is not listed: ${
          preference.coverage.replaceAll("_", " ")
        }.`,
        "tradeoff"
      );
    }
  }

  // ========================================
  // MAXIMUM DEDUCTIBLE
  // ========================================

  const maximum =
    context.maximumDeductible;

  const deductible =
    protection.deductible;

  if (
    maximum.value !== null &&
    maximum.strength !== "flexible"
  ) {
    const required =
      maximum.strength === "required";

    if (
      deductible.type === "unknown"
    ) {
      if (required) {
        requiresReview = true;
      }

      addReason(
        "deductible_unknown",
        "The deductible could not be verified.",
        "warning"
      );
    } else if (
      deductible.type === "full_vehicle_value"
    ) {
      if (required) {
        eligible = false;
      }

      addReason(
        "deductible_full_vehicle_value",
        "The deductible may extend to the full vehicle value.",
        required
          ? "requirement"
          : "tradeoff"
      );
    } else {
      const actual = deductible.amount;

      const currencyCompatible =
        actual.amount === 0 ||
        maximum.value.amount === 0 ||
        (
          maximum.value.currency !== null &&
          maximum.value.currency ===
            actual.currency
        );

      if (!currencyCompatible) {
        if (required) {
          requiresReview = true;
        }

        addReason(
          "deductible_currency_unknown",
          "The deductible cannot be compared reliably in the requested currency.",
          "warning"
        );
      } else if (
        actual.amount <= maximum.value.amount
      ) {
        score += 30;

        addReason(
          "deductible_matched",
          "Meets your stated maximum deductible for the listed protection.",
          "match"
        );
      } else {
        if (required) {
          eligible = false;
        }

        addReason(
          "deductible_exceeded",
          "Exceeds your maximum acceptable deductible.",
          required
            ? "requirement"
            : "tradeoff"
        );
      }
    }
  }

  // ========================================
  // RISK TOLERANCE
  // ========================================

  if (
    context.riskTolerance.value === "low" &&
    context.riskTolerance.strength !== "flexible"
  ) {
    if (deductible.type === "none") {
      score += 15;

      addReason(
        "lower_deductible_exposure",
        "The package lists no deductible for its applicable protection.",
        "match"
      );
    } else if (
      deductible.type === "fixed"
    ) {
      score += 5;
    } else if (
      deductible.type === "full_vehicle_value"
    ) {
      score -= 15;

      addReason(
        "higher_financial_exposure",
        "Potential financial exposure may conflict with your low risk tolerance.",
        "tradeoff"
      );
    }
  }

  // ========================================
  // EXTERNAL INSURANCE
  // ========================================

  if (
    context.externalInsurance.value === true
  ) {
    addReason(
      "external_insurance_unverified",
      "Your external insurance has not been verified. Its applicability and coverage remain unknown.",
      "warning"
    );
  }

  // ========================================
  // BUDGET
  // ========================================

  const estimatedBookingTotal =
    estimateBookingTotal(
      protection,
      options,
      billableDays
    );

  const budget = context.budget;

  let budgetStatus:
    ProtectionCandidate["budgetStatus"] =
      "not_specified";

  if (
    budget.value !== null &&
    budget.strength !== "flexible"
  ) {
    if (
      estimatedBookingTotal === null ||
      budget.value.currency === null ||
      estimatedBookingTotal.currency !==
        budget.value.currency
    ) {
      budgetStatus = "unknown";

      if (
        budget.strength === "required"
      ) {
        requiresReview = true;
      }

      addReason(
        "budget_unverified",
        "The configured rental total cannot yet be verified against your budget.",
        "warning"
      );
    } else if (
      estimatedBookingTotal.amount <=
      budget.value.amount
    ) {
      budgetStatus = "within_budget";

      addReason(
        "within_estimated_budget",
        "The estimated configured total is within your budget.",
        "match"
      );
    } else {
      budgetStatus = "over_budget";

      if (
        budget.strength === "required"
      ) {
        eligible = false;
      } else {
        score -= 30;
      }

      addReason(
        "budget_exceeded",
        "The estimated configured total exceeds your budget.",
        budget.strength === "required"
          ? "requirement"
          : "tradeoff"
      );
    }
  }

  if (
    protection.dailyPrice === null
  ) {
    requiresReview = true;

    addReason(
      "protection_price_unknown",
      "The daily protection price could not be verified.",
      "warning"
    );
  }

  return {
    package: protection,

    eligible,

    score,

    estimatedBookingTotal,

    budgetStatus,

    requiresReview,

    reasons,
  };
}

function hasProtectionIntent(
  context: RentalContext
): boolean {
  return (
    (
      context.protectionPreference.value !== null &&
      context.protectionPreference.value !== "any" &&
      context.protectionPreference.strength !== "flexible"
    ) ||
    (
      context.riskTolerance.value === "low" &&
      context.riskTolerance.strength !== "flexible"
    ) ||
    (
      context.maximumDeductible.value !== null &&
      context.maximumDeductible.strength !== "flexible"
    ) ||
    context.protectionCoveragePreferences.some(
      (preference) =>
        preference.strength !== "flexible"
    )
  );
}

export function matchProtectionOptions(
  context: RentalContext,
  options: ProtectionOptions,
  billableDays: number | null = null
): ProtectionMatchingResult {
  const candidates =
    options.packages.map(
      (protection) =>
        evaluateProtection(
          context,
          protection,
          options,
          billableDays
        )
    );

  const eligible = candidates.filter(
    (candidate) => candidate.eligible
  );

  const rejected = candidates.filter(
    (candidate) => !candidate.eligible
  );

  const hasIntent =
    hasProtectionIntent(context);

  const prioritizeCheapest =
    context.pricePriority.value === "cheapest" &&
    context.pricePriority.strength !== "flexible" &&
    context.pricePriority.source !== "profile";

  eligible.sort((a, b) => {
    // Verified candidates take priority.

    if (
      a.requiresReview !== b.requiresReview
    ) {
      return a.requiresReview ? 1 : -1;
    }

    // Preserve an existing provider selection
    // when there is no new protection intent.

    if (!hasIntent) {
      const aSelected =
        a.package.id === options.selectedPackageId;

      const bSelected =
        b.package.id === options.selectedPackageId;

      if (aSelected !== bSelected) {
        return aSelected ? -1 : 1;
      }
    }

    const aPrice =
      a.package.dailyPrice;

    const bPrice =
      b.package.dailyPrice;

    const comparablePrices =
      aPrice !== null &&
      bPrice !== null &&
      aPrice.currency === bPrice.currency;

    // Cheapest preference never overrides
    // mandatory protection requirements.

    if (
      prioritizeCheapest &&
      comparablePrices &&
      aPrice.amount !== bPrice.amount
    ) {
      return aPrice.amount - bPrice.amount;
    }

    if (a.score !== b.score) {
      return b.score - a.score;
    }

    if (
      comparablePrices &&
      aPrice.amount !== bPrice.amount
    ) {
      return aPrice.amount - bPrice.amount;
    }

    const aSelected =
      a.package.id === options.selectedPackageId;

    const bSelected =
      b.package.id === options.selectedPackageId;

    if (aSelected !== bSelected) {
      return aSelected ? -1 : 1;
    }

    return a.package.id.localeCompare(
      b.package.id
    );
  });

  const base = {
    contextId: context.id,

    revision: context.revision,

    bookingId: options.bookingId,

    rejected,
  };

  const best = eligible[0];

  if (!best) {
    return ProtectionMatchingResultSchema.parse({
      ...base,

      status: "no_match",

      recommended: null,

      alternatives: [],

      message:
        "No protection package meets all verified requirements.",
    });
  }

  // ========================================
  // AUTOMATIC LOW-COST DRAFT CONFIGURATION
  // ========================================

  const canUseFreeProtection =
    prioritizeCheapest &&
    best.package.dailyPrice?.amount === 0 &&
    best.package.dailyPrice.currency ===
      options.currency &&
    getProtectionLevel(best.package) === "none" &&
    best.package.deductible.type !== "unknown" &&
    !best.requiresReview;

  if (
    best.requiresReview ||
    (
      !hasIntent &&
      options.selectedPackageId === null &&
      !canUseFreeProtection
    )
  ) {
    return ProtectionMatchingResultSchema.parse({
      ...base,

      status: "needs_review",

      recommended: null,

      alternatives: eligible,

      message:
        "Protection options require further review before a package can be recommended.",
    });
  }

  return ProtectionMatchingResultSchema.parse({
    ...base,

    status: "recommended",

    recommended: best,

    alternatives: eligible.slice(1),

    message:
      `${best.package.name} is the best match among the evaluated protection options.`,
  });
}