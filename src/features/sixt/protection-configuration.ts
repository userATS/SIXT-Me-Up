import {
  callSixtTool,
  withSixtClient,
} from "@/features/sixt/client";

import {
  normalizeProtectionOptions,
} from "@/features/sixt/protection";

import type {
  ProtectionOptions,
} from "@/types/protection";

import {
  ProtectionConfigurationInputSchema,
  ProtectionConfigurationResultSchema,
  type ProtectionConfigurationInput,
  type ProtectionConfigurationResult,
} from "@/types/protection-configuration";

function roundMoney(
  value: number
): number {
  return Math.round(value * 100) / 100;
}

function verifyOptions(
  options: ProtectionOptions,
  bookingId: string,
  currency?: string
): void {
  if (
    options.bookingId !== bookingId
  ) {
    throw new Error(
      "Protection response booking ID does not match the requested booking."
    );
  }

  if (
    currency &&
    options.currency !== currency
  ) {
    throw new Error(
      "Protection response currency does not match the requested currency."
    );
  }
}

function extractNextStep(
  value: unknown
): string | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("next_step" in value)
  ) {
    return null;
  }

  return (
    typeof value.next_step === "string" &&
    value.next_step.trim().length > 0
  )
    ? value.next_step
    : null;
}

export async function configureSixtProtection(
  input: ProtectionConfigurationInput
): Promise<ProtectionConfigurationResult> {
  const request =
    ProtectionConfigurationInputSchema.parse(
      input
    );

  return withSixtClient(
    async (client) => {
      const baseArguments: Record<
        string,
        unknown
      > = {
        booking_id: request.bookingId,

        language: request.language,
      };

      if (request.currency) {
        baseArguments.currency =
          request.currency;
      }

      // ========================================
      // READ CURRENT PROTECTION OPTIONS
      // ========================================

      const beforeResponse =
        await callSixtTool(
          client,

          "GetProtectionPackages",

          baseArguments
        );

      const before =
        normalizeProtectionOptions(
          beforeResponse.structuredContent
        );

      verifyOptions(
        before,

        request.bookingId,

        request.currency
      );

      const previousTotal =
        before.currentTotalPrice;

      const previousPackageId =
        before.selectedPackageId;

      const targetPackage =
        before.packages.find(
          (item) =>
            item.id === request.packageId
        );

      if (!targetPackage) {
        throw new Error(
          "The requested protection package is not available for this booking."
        );
      }

      if (
        request.expectedTotal &&
        request.expectedTotal.currency !==
          previousTotal.currency
      ) {
        throw new Error(
          "Expected total currency does not match the booking currency."
        );
      }

      // ========================================
      // AVOID UNNECESSARY CONFIGURATION
      // ========================================

      let status:
        | "configured"
        | "already_selected" =
        "already_selected";

      let after = before;

      let nextStep: string | null = null;

      if (
        previousPackageId !==
        request.packageId
      ) {
        // ========================================
        // CONFIGURE PROTECTION
        // ========================================

        const configurationResponse =
          await callSixtTool(
            client,

            "ConfigureAddOns",

            {
              ...baseArguments,

              packages: [
                request.packageId,
              ],
            }
          );

        nextStep = extractNextStep(
          configurationResponse.structuredContent
        );

        status = "configured";

        // ========================================
        // VERIFY UPDATED PROTECTION
        // ========================================

        try {
          const afterResponse =
            await callSixtTool(
              client,

              "GetProtectionPackages",

              baseArguments
            );

          after =
            normalizeProtectionOptions(
              afterResponse.structuredContent
            );

          verifyOptions(
            after,

            request.bookingId,

            before.currency
          );

          if (
            after.selectedPackageId !==
            request.packageId
          ) {
            throw new Error(
              "SIXT did not verify the requested protection package as selected."
            );
          }
        } catch (error) {
          throw new Error(
            "Protection configuration was submitted, but its final state could not be verified. Read the current booking state before retrying.",
            {
              cause: error,
            }
          );
        }
      }

      // ========================================
      // VERIFY SELECTED PACKAGE
      // ========================================

      const selectedPackage =
        after.packages.find(
          (item) =>
            item.id === request.packageId &&
            item.isSelected
        );

      if (!selectedPackage) {
        throw new Error(
          "The selected protection package could not be verified."
        );
      }

      // ========================================
      // ACTUAL PRICE
      // ========================================

      const actualTotal =
        after.currentTotalPrice;

      if (
        actualTotal.currency !==
        previousTotal.currency
      ) {
        throw new Error(
          "Booking currency changed during protection configuration."
        );
      }

      const expectedTotal =
        request.expectedTotal ?? null;

      const priceDifference =
        roundMoney(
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

      const priceChangedFromEstimate =
        estimateDifference !== null &&
        estimateDifference !== 0;

      // ========================================
      // NORMALIZED CONFIGURATION RESULT
      // ========================================

      return ProtectionConfigurationResultSchema.parse({
        bookingId:
          request.bookingId,

        status,

        previousPackageId,

        selectedPackage,

        previousTotal,

        actualTotal,

        expectedTotal,

        priceDifference,

        estimateDifference,

        priceChangedFromEstimate,

        options: after,

        nextStep,

        configuredAt:
          new Date().toISOString(),
      });
    }
  );
}