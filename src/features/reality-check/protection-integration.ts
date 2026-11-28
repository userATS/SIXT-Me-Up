import type {
  RentalContext,
} from "@/types/rental";

import type {
  OfferPrice,
} from "@/types/offer";

import {
  getSixtProtectionPackages,
} from "@/features/sixt/protection";

import {
  configureSixtProtection,
} from "@/features/sixt/protection-configuration";

import {
  matchProtectionOptions,
} from "@/features/reality-check/protection-matching";

import {
  ProtectionIntegrationInputSchema,
  ProtectionIntegrationResultSchema,
  type ProtectionIntegrationInput,
  type ProtectionIntegrationResult,
} from "@/types/protection-integration";

type BudgetStatus =
  ProtectionIntegrationResult["budgetStatus"];

function evaluateActualBudget(
  context: RentalContext,
  actualTotal: OfferPrice
): BudgetStatus {
  const budget = context.budget;

  if (
    budget.value === null ||
    budget.strength === "flexible"
  ) {
    return "not_specified";
  }

  if (
    budget.value.currency === null ||
    budget.value.currency !==
      actualTotal.currency
  ) {
    return "unknown";
  }

  return actualTotal.amount <=
    budget.value.amount
    ? "within_budget"
    : "over_budget";
}

export async function integrateSixtProtection(
  input: ProtectionIntegrationInput
): Promise<ProtectionIntegrationResult> {
  const request =
    ProtectionIntegrationInputSchema.parse(
      input
    );

  const context = request.context;

  // ========================================
  // STEP 1 — READ LIVE PROTECTION OPTIONS
  // ========================================

  const options =
    await getSixtProtectionPackages({
      bookingId:
        request.bookingId,

      currency:
        request.currency,

      language:
        request.language,
    });

  // ========================================
  // STEP 2 — MATCH USER REQUIREMENTS
  // ========================================

  const matching =
    matchProtectionOptions(
      context,

      options,

      request.billableDays
    );

  const base = {
    contextId:
      context.id,

    revision:
      context.revision,

    bookingId:
      request.bookingId,

    matching,
  };

  const currentBudgetStatus =
    evaluateActualBudget(
      context,

      options.currentTotalPrice
    );

  // ========================================
  // STEP 3 — HANDLE NO MATCH
  // ========================================

  if (
    matching.status === "no_match"
  ) {
    return ProtectionIntegrationResultSchema.parse({
      ...base,

      status: "no_match",

      configuration: null,

      options,

      actualTotal:
        options.currentTotalPrice,

      budgetStatus:
        currentBudgetStatus,

      nextStep: null,

      canContinue: false,

      message:
        matching.message,

      evaluatedAt:
        new Date().toISOString(),
    });
  }

  // ========================================
  // STEP 4 — HANDLE UNCERTAINTY
  // ========================================

  if (
    matching.status === "needs_review" ||
    matching.recommended === null
  ) {
    return ProtectionIntegrationResultSchema.parse({
      ...base,

      status: "needs_review",

      configuration: null,

      options,

      actualTotal:
        options.currentTotalPrice,

      budgetStatus:
        currentBudgetStatus,

      nextStep: null,

      canContinue: false,

      message:
        matching.message,

      evaluatedAt:
        new Date().toISOString(),
    });
  }

  const recommended =
    matching.recommended;

  // ========================================
  // STEP 5 — CONFIGURE RECOMMENDED PACKAGE
  // ========================================

  const configuration =
    await configureSixtProtection({
      bookingId:
        request.bookingId,

      packageId:
        recommended.package.id,

      currency:
        options.currency,

      language:
        request.language,

      expectedTotal:
        recommended.estimatedBookingTotal ??
        undefined,
    });

  // ========================================
  // STEP 6 — VERIFY ACTUAL BUDGET
  // ========================================

  const actualTotal =
    configuration.actualTotal;

  const budgetStatus =
    evaluateActualBudget(
      context,

      actualTotal
    );

  const requiredBudget =
    context.budget.strength === "required";

  const budgetExceeded =
    requiredBudget &&
    budgetStatus === "over_budget";

  const budgetUnverified =
    requiredBudget &&
    budgetStatus === "unknown";

  // ========================================
  // STEP 7 — REVALIDATE PROTECTION
  // ========================================

  const verifiedMatching =
    matchProtectionOptions(
      context,

      configuration.options,

      request.billableDays
    );

  const verifiedCandidate = [
    verifiedMatching.recommended,

    ...verifiedMatching.alternatives,
  ].find(
    (candidate) =>
      candidate?.package.id ===
        configuration.selectedPackage.id
  );

  const protectionVerified =
    verifiedCandidate !== undefined &&
    verifiedCandidate !== null &&
    verifiedCandidate.eligible &&
    !verifiedCandidate.requiresReview;

  const resultBase = {
    ...base,

    configuration,

    options:
      configuration.options,

    actualTotal,

    budgetStatus,

    evaluatedAt:
      new Date().toISOString(),
  };

  // ========================================
  // STEP 8 — HANDLE ACTUAL BUDGET CONFLICT
  // ========================================

  if (budgetExceeded) {
    return ProtectionIntegrationResultSchema.parse({
      ...resultBase,

      status: "budget_exceeded",

      nextStep: null,

      canContinue: false,

      message:
        "The verified rental total exceeds your required budget. The draft requires adjustment before continuing.",
    });
  }

  // ========================================
  // STEP 9 — HANDLE VERIFICATION CONFLICT
  // ========================================

  if (
    budgetUnverified ||
    !protectionVerified
  ) {
    return ProtectionIntegrationResultSchema.parse({
      ...resultBase,

      status: "needs_review",

      nextStep: null,

      canContinue: false,

      message:
        "The configured protection or rental total requires further verification before continuing.",
    });
  }

  // ========================================
  // STEP 10 — SUCCESSFUL INTEGRATION
  // ========================================

  const nextStep =
    configuration.nextStep;

  const canContinue =
    nextStep === "GetAddOns";

  return ProtectionIntegrationResultSchema.parse({
    ...resultBase,

    status:
      configuration.status,

    nextStep,

    canContinue,

    message:
      canContinue
        ? `${configuration.selectedPackage.name} is configured and its current rental total has been verified.`
        : `${configuration.selectedPackage.name} is selected. The next provider workflow step requires verification.`,
  });
}