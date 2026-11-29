import {
  callSixtTool,
  withSixtClient,
} from "@/features/sixt/client";

import {
  getSixtAddOns,
} from "@/features/sixt/addon";

import {
  AddOnConfigurationInputSchema,
  AddOnConfigurationResultSchema,
  type AddOnConfigurationInput,
  type AddOnConfigurationResult,
} from "@/types/addon-matching";

export async function configureSixtAddOns(
  input: AddOnConfigurationInput
): Promise<AddOnConfigurationResult> {
  const request =
    AddOnConfigurationInputSchema.parse(input);

  const baseRequest = {
    bookingId: request.bookingId,
    currency: request.currency,
    language: request.language,
  };

  const before = await getSixtAddOns(
    baseRequest
  );

  const seen = new Set<string>();

  const changes = request.changes.filter(
    (change) => {
      if (seen.has(change.addOnId)) {
        throw new Error(
          "Duplicate add-on configuration."
        );
      }

      seen.add(change.addOnId);

      const addon = before.addOns.find(
        (item) => item.id === change.addOnId
      );

      if (!addon) {
        throw new Error(
          `Unavailable add-on: ${change.addOnId}`
        );
      }

      if (addon.isProtection) {
        throw new Error(
          "Protection add-ons cannot be configured here."
        );
      }

      if (
        change.quantity > 0 &&
        addon.minimumQuantity !== null &&
        change.quantity < addon.minimumQuantity
      ) {
        throw new Error(
          "Add-on quantity below minimum."
        );
      }

      if (
        addon.maximumQuantity !== null &&
        change.quantity > addon.maximumQuantity
      ) {
        throw new Error(
          "Add-on quantity exceeds maximum."
        );
      }

      if (change.quantity === 0) {
        return addon.isSelected;
      }

      return (
        !addon.isSelected ||
        addon.selectedQuantity !== change.quantity
      );
    }
  );

  let nextStep: string | null = null;

  let after = before;

  const workflowComplete =
    before.nextStep === "GetBookingSummary" ||
    before.nextStep === "ConfigureDriver";

  const shouldConfigure =
    changes.length > 0 ||
    !workflowComplete;

  if (shouldConfigure) {
    await withSixtClient(async (client) => {
      const response = await callSixtTool(
        client,
        "ConfigureAddOns",
        {
          booking_id: request.bookingId,

          currency: before.currency,

          language: request.language,

          product_options: changes.map(
            (change) => ({
              charge_code: change.addOnId,
              quantity: change.quantity,
            })
          ),
        }
      );

      const content = response.structuredContent;

      if (
        typeof content === "object" &&
        content !== null &&
        "next_step" in content &&
        typeof content.next_step === "string"
      ) {
        nextStep = content.next_step;
      }
    });

    try {
      after = await getSixtAddOns({
        ...baseRequest,
        currency: before.currency,
      });

      for (const change of changes) {
        const addon = after.addOns.find(
          (item) =>
            item.id === change.addOnId
        );

        if (change.quantity === 0) {
          if (addon?.isSelected) {
            throw new Error(
              "Add-on removal was not verified."
            );
          }

          continue;
        }

        if (
          !addon ||
          !addon.isSelected ||
          addon.selectedQuantity !== change.quantity
        ) {
          throw new Error(
            `Add-on selection or quantity not verified: ${change.addOnId}`
          );
        }
      }

      const changedIds = new Set(
        changes.map((change) => change.addOnId)
      );

      for (const previous of before.addOns) {
        if (changedIds.has(previous.id)) {
          continue;
        }

        if (!previous.isSelected) {
          continue;
        }

        const current = after.addOns.find(
          (item) => item.id === previous.id
        );

        if (
          !current?.isSelected ||
          current.selectedQuantity !==
            previous.selectedQuantity
        ) {
          throw new Error(
            `Existing add-on changed unexpectedly: ${previous.id}`
          );
        }
      }

      for (const current of after.addOns) {
        if (
          !current.isSelected ||
          current.isProtection ||
          changedIds.has(current.id)
        ) {
          continue;
        }

        const previous = before.addOns.find(
          (item) => item.id === current.id
        );

        if (!previous?.isSelected) {
          throw new Error(
            `Unexpected add-on selection: ${current.id}`
          );
        }
      }
    } catch (error) {
      throw new Error(
        "Add-on configuration was submitted but could not be fully verified. Read the current booking state before retrying.",
        { cause: error }
      );
    }
  } else {
    nextStep = before.nextStep;
  }

  if (
    after.bookingId !== request.bookingId
  ) {
    throw new Error(
      "Add-on booking identity mismatch."
    );
  }

  if (after.currency !== before.currency) {
    throw new Error(
      "Booking currency changed."
    );
  }

  if (
    nextStep !== "GetBookingSummary" &&
    nextStep !== "ConfigureDriver"
  ) {
    if (
      after.nextStep === "GetBookingSummary" ||
      after.nextStep === "ConfigureDriver"
    ) {
      nextStep = after.nextStep;
    }
  }

  return AddOnConfigurationResultSchema.parse({
    bookingId: request.bookingId,

    status: shouldConfigure
      ? "configured"
      : "already_selected",

    previousTotal:
      before.currentTotalPrice,

    actualTotal:
      after.currentTotalPrice,

    priceDifference: Math.round(
      (
        after.currentTotalPrice.amount -
        before.currentTotalPrice.amount
      ) * 100
    ) / 100,

    options: after,

    nextStep,
  });
}