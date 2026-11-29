import {
  callSixtTool,
  withSixtClient,
} from "./client";

import {
  normalizeMileageOptions,
} from "./mileage";

import {
  MileageConfigurationInputSchema,
  MileageConfigurationResultSchema,
  type MileageConfigurationInput,
  type MileageConfigurationResult,
} from "@/types/mileage-configuration";

import type {
  MileageOptions,
} from "@/types/mileage";

function roundMoney(amount: number): number {
  return Math.round(
    (amount + Number.EPSILON) * 100
  ) / 100;
}

function validateOptions(
  options: MileageOptions,
  bookingId: string,
  currency?: string
): void {
  if (options.bookingId !== bookingId) {
    throw new Error(
      "Mileage configuration booking ID mismatch."
    );
  }

  if (
    currency &&
    options.currency !== currency
  ) {
    throw new Error(
      "Mileage configuration currency mismatch."
    );
  }
}

export async function configureSixtMileagePlan(
  input: MileageConfigurationInput
): Promise<MileageConfigurationResult> {
  const validated =
    MileageConfigurationInputSchema.parse(input);

  return withSixtClient(async (client) => {
    const baseArgs: Record<string, unknown> = {
      booking_id: validated.bookingId,

      language: validated.language,
    };

    if (validated.currency) {
      baseArgs.currency = validated.currency;
    }

    // ========================================
    // STEP 1: GET CURRENT OPTIONS
    // ========================================

    const beforeResponse = await callSixtTool(
      client,
      "GetMileagePlans",
      baseArgs
    );

    const before = normalizeMileageOptions(
      beforeResponse.structuredContent
    );

    validateOptions(
      before,
      validated.bookingId,
      validated.currency
    );

    baseArgs.currency = before.currency;

    if (
      validated.expectedTotal &&
      validated.expectedTotal.currency !==
        before.currency
    ) {
      throw new Error(
        "Expected mileage total currency mismatch."
      );
    }

    const targetPlan = before.plans.find(
      (plan) => plan.id === validated.planId
    );

    if (!targetPlan) {
      throw new Error(
        "Requested mileage plan is unavailable."
      );
    }

    // ========================================
    // STEP 2: APPLY MILEAGE CONFIGURATION
    // ========================================

    let after = before;

    let nextStep: string | null = null;

    let status:
      MileageConfigurationResult["status"] =
        "already_selected";

    if (!targetPlan.isSelected) {
      const configurationResponse =
        await callSixtTool(
          client,
          "ConfigureMileagePlan",
          {
            ...baseArgs,

            plan_number: validated.planId,
          }
        );

      const configured =
        normalizeMileageOptions(
          configurationResponse.structuredContent
        );

      validateOptions(
        configured,
        validated.bookingId,
        before.currency
      );

      if (
        configured.selectedPlanId !==
        validated.planId
      ) {
        throw new Error(
          "SIXT did not select the requested mileage plan."
        );
      }

      // Preserve the workflow step returned
      // by the configuration operation.

      nextStep = configured.nextStep;

      // ========================================
      // STEP 3: VERIFY PROVIDER STATE
      // ========================================

      const verificationResponse =
        await callSixtTool(
          client,
          "GetMileagePlans",
          baseArgs
        );

      after = normalizeMileageOptions(
        verificationResponse.structuredContent
      );

      validateOptions(
        after,
        validated.bookingId,
        before.currency
      );

      if (
        after.selectedPlanId !==
        validated.planId
      ) {
        throw new Error(
          "Mileage configuration verification failed."
        );
      }

      status = "configured";
    } else if (before.autoSelected) {
      nextStep = before.nextStep;
    }

    // ========================================
    // STEP 4: VERIFY SELECTED PLAN
    // ========================================

    const selectedPlan = after.plans.find(
      (plan) =>
        plan.id === validated.planId &&
        plan.isSelected
    );

    if (!selectedPlan) {
      throw new Error(
        "Unable to verify selected mileage plan."
      );
    }

    // ========================================
    // STEP 5: RECONCILE ACTUAL PRICING
    // ========================================

    const previousTotal =
      before.currentTotalPrice;

    const actualTotal =
      after.currentTotalPrice;

    const expectedTotal =
      validated.expectedTotal ?? null;

    const priceDifference = roundMoney(
      actualTotal.amount -
      previousTotal.amount
    );

    const estimateDifference =
      expectedTotal !== null
        ? roundMoney(
            actualTotal.amount -
            expectedTotal.amount
          )
        : null;

    return MileageConfigurationResultSchema.parse({
      bookingId: validated.bookingId,

      status,

      previousPlanId:
        before.selectedPlanId,

      selectedPlan,

      previousTotal,

      actualTotal,

      expectedTotal,

      priceDifference,

      estimateDifference,

      priceChangedFromEstimate:
        estimateDifference !== null &&
        estimateDifference !== 0,

      options: after,

      nextStep,

      configuredAt:
        new Date().toISOString(),
    });
  });
}