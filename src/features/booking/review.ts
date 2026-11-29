import {
  BookingReviewSessionSchema,
  BookingReviewRequestSchema,
  type BookingReviewSession,
  type BookingReviewChange,
} from "@/types/booking-review";

import {
  RentalConfigurationResultSchema,
} from "@/types/rental-configuration";

import {
  configureSixtMileagePlan,
} from "@/features/sixt/mileage-configuration";

import {
  configureSixtProtection,
} from "@/features/sixt/protection-configuration";

import {
  configureSixtAddOns,
} from "@/features/sixt/addon-configuration";

import {
  createRentalSummary,
} from "@/features/reality-check/rental-summary";

const activeBookings = new Set<string>();

export async function updateBookingReview(
  input: {
    session: BookingReviewSession;
    change: BookingReviewChange;
  }
): Promise<BookingReviewSession> {
  const { session, change } =
    BookingReviewRequestSchema.parse(input);

  const { context, configuration } = session;

  const bookingId = configuration.draft?.bookingId;

  if (!bookingId) {
    throw new Error("Missing booking draft.");
  }

  if (activeBookings.has(bookingId)) {
    throw new Error("A rental update is already in progress.");
  }

  activeBookings.add(bookingId);

  try {
    const currentMileage =
      configuration.mileageConfiguration;

    const currentProtection =
      configuration.protection;

    const currentAddOns =
      configuration.addOns;

    if (
      !currentMileage ||
      !currentProtection?.configuration ||
      !currentAddOns?.configuration
    ) {
      throw new Error("Incomplete rental configuration.");
    }

    const providerRequest = {
      bookingId,
      currency: session.summary.pricing.finalTotal.currency,
      language: "en",
    };

    const mileageId =
      change.type === "mileage"
        ? change.planId
        : currentMileage.selectedPlan.id;

    const protectionId =
      change.type === "protection"
        ? change.packageId
        : currentProtection.configuration.selectedPackage.id;

    const mileage =
      await configureSixtMileagePlan({
        ...providerRequest,
        planId: mileageId,
      });

    const protection =
      await configureSixtProtection({
        ...providerRequest,
        packageId: protectionId,
      });

    const changes =
      change.type === "addon"
        ? [{
            addOnId: change.addOnId,
            quantity: change.quantity,
          }]
        : [];

    const addOns =
      await configureSixtAddOns({
        ...providerRequest,
        changes,
      });

    // Verify that previously selected extras
    // have not been silently changed.

    for (
      const previous of
      currentAddOns.configuration.options.addOns
    ) {
      if (previous.isProtection) continue;

      if (
        change.type === "addon" &&
        change.addOnId === previous.id
      ) {
        continue;
      }

      const current =
        addOns.options.addOns.find(
          item => item.id === previous.id
        );

      if (
        previous.isSelected &&
        (
          !current?.isSelected ||
          current.selectedQuantity !==
            previous.selectedQuantity
        )
      ) {
        throw new Error(
          `Unable to preserve ${previous.name}.`
        );
      }
    }

    for (const current of addOns.options.addOns) {
      if (current.isProtection || !current.isSelected) continue;
      if (change.type === "addon" && change.addOnId === current.id) continue;
      const previous = currentAddOns.configuration.options.addOns.find(item => item.id === current.id);
      if (!previous?.isSelected || previous.selectedQuantity !== current.selectedQuantity) {
        throw new Error(`Unexpected change to ${current.name}.`);
      }
    }

    const actualTotal = addOns.actualTotal;

    const budget = context.budget.value;

    const budgetStatus =
      !budget || context.budget.strength === "flexible"
        ? "not_specified"
        : budget.currency !== actualTotal.currency
          ? "unknown"
          : actualTotal.amount > budget.amount
            ? "over_budget"
            : "within_budget";

    const warnings = [
      ...configuration.warnings,
    ];

    if (
      context.estimatedDrivingDistance.value !== null &&
      !mileage.selectedPlan.unlimited &&
      mileage.selectedPlan.includedKilometers !== null &&
      context.estimatedDrivingDistance.value >
        mileage.selectedPlan.includedKilometers
    ) {
      warnings.push(
        "Your planned driving distance exceeds the included mileage."
      );
    }

    if (
      protection.selectedPackage.deductible.type ===
      "full_vehicle_value"
    ) {
      warnings.push(
        "Your liability may extend to the full vehicle value."
      );
    }

    if (
      context.maximumDeductible.value &&
      protection.selectedPackage.deductible.amount &&
      protection.selectedPackage.deductible.amount.amount >
        context.maximumDeductible.value.amount
    ) {
      warnings.push(
        "The selected protection exceeds your original deductible preference."
      );
    }

    const updatedConfiguration =
      RentalConfigurationResultSchema.parse({
        ...configuration,

        mileageConfiguration: mileage,

        protection: {
          ...currentProtection,
          status: protection.status,
          configuration: protection,
          actualTotal: protection.actualTotal,
          nextStep: protection.nextStep,
          canContinue: true,
        },

        addOns: {
          ...currentAddOns,
          status: addOns.status,
          configuration: addOns,
          actualTotal,
          nextStep: addOns.nextStep,
          canContinue: true,
        },

        actualTotal,
        budgetStatus,

        warnings: [...new Set(warnings)],

        nextStep: addOns.nextStep,

        message:
          "Your manually selected rental package has been updated.",

        configuredAt: new Date().toISOString(),
      });

    const summary =
      await createRentalSummary({
        context,
        configuration: updatedConfiguration,
        language: "en",
      });

    return BookingReviewSessionSchema.parse({
      context,
      configuration: updatedConfiguration,
      summary,
    });
  } finally {
    activeBookings.delete(bookingId);
  }
}