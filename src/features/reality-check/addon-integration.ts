import {
  getSixtAddOns,
} from "@/features/sixt/addon";

import {
  configureSixtAddOns,
} from "@/features/sixt/addon-configuration";

import {
  matchAddOnOptions,
} from "@/features/reality-check/addon-matching";

import {
  AddOnIntegrationInputSchema,
  AddOnIntegrationResultSchema,
  type AddOnIntegrationInput,
  type AddOnIntegrationResult,
} from "@/types/addon-matching";

export async function integrateSixtAddOns(
  input: AddOnIntegrationInput
): Promise<AddOnIntegrationResult> {
  const request =
    AddOnIntegrationInputSchema.parse(input);

  const context = request.context;

  const providerRequest = {
    bookingId: request.bookingId,
    currency: request.currency,
    language: request.language,
  };

  const options = await getSixtAddOns(providerRequest);

  const matching = matchAddOnOptions(
    context,
    options,
    request.preferences,
    request.billableDays
  );

  const base = {
    contextId: context.id,
    revision: context.revision,
    bookingId: request.bookingId,
    matching,
  };

  if (matching.status !== "recommended") {
    return AddOnIntegrationResultSchema.parse({
      ...base,

      status: matching.status,

      configuration: null,

      actualTotal: options.currentTotalPrice,

      nextStep: null,

      canContinue: false,

      message:
        matching.warnings.join(" ") ||
        "Add-on requirements need further review.",
    });
  }

  const configuration = await configureSixtAddOns({
    ...providerRequest,

    currency: options.currency,

    changes: matching.changes,
  });

  const actualTotal = configuration.actualTotal;

  const resultBase = {
    ...base,
    configuration,
    actualTotal,
  };

  const budget = context.budget.value;

  if (
    budget &&
    context.budget.strength === "required"
  ) {
    if (budget.currency !== actualTotal.currency) {
      return AddOnIntegrationResultSchema.parse({
        ...resultBase,

        status: "needs_review",

        nextStep: null,

        canContinue: false,

        message:
          "The rental budget currency cannot be verified.",
      });
    }

    if (actualTotal.amount > budget.amount) {
      return AddOnIntegrationResultSchema.parse({
        ...resultBase,

        status: "budget_exceeded",

        nextStep: null,

        canContinue: false,

        message:
          "The verified rental total exceeds your required budget.",
      });
    }
  }

  const verifiedMatching = matchAddOnOptions(
    context,
    configuration.options,
    request.preferences,
    request.billableDays
  );

  if (
    verifiedMatching.status !== "recommended" ||
    verifiedMatching.changes.length > 0
  ) {
    return AddOnIntegrationResultSchema.parse({
      ...resultBase,

      status: "needs_review",

      nextStep: null,

      canContinue: false,

      message:
        "The final add-on configuration requires further verification.",
    });
  }

  const nextStep = configuration.nextStep;

  const canContinue =
    nextStep === "GetBookingSummary" ||
    nextStep === "ConfigureDriver";

  return AddOnIntegrationResultSchema.parse({
    ...resultBase,

    status: configuration.status,

    nextStep,

    canContinue,

    message: canContinue
      ? "Your rental extras and current total have been verified."
      : "Your rental extras are selected. The next provider workflow step requires verification.",
  });
}