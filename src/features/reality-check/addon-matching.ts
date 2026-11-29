import type {
  AddOnOptions,
  RentalAddOn,
} from "@/types/addon";

import type { RentalContext } from "@/types/rental";

import type { OfferPrice } from "@/types/offer";

import {
  AddOnMatchingResultSchema,
  type AddOnPreference,
  type AddOnCandidate,
  type AddOnChange,
  type AddOnMatchingResult,
} from "@/types/addon-matching";

function estimateCost(
  addon: RentalAddOn,
  quantity: number,
  billableDays: number | null
): OfferPrice | null {
  if (quantity === 0) {
    return addon.pricing.amount
      ? {
          amount: 0,
          currency: addon.pricing.amount.currency,
        }
      : null;
  }

  const price = addon.pricing.amount;

  if (!price) return null;

  let multiplier: number;

  switch (addon.pricing.unit) {
    case "one_time":
      multiplier = quantity;
      break;

    case "per_day":
    case "per_day_per_driver":
      if (billableDays === null) return null;
      multiplier = quantity * billableDays;
      break;

    default:
      return null;
  }

  return {
    amount:
      Math.round(price.amount * multiplier * 100) / 100,

    currency: price.currency,
  };
}

export function matchAddOnOptions(
  context: RentalContext,
  options: AddOnOptions,
  preferences: AddOnPreference[],
  billableDays: number | null = null
): AddOnMatchingResult {
  const recommended: AddOnCandidate[] = [];
  const changes: AddOnChange[] = [];
  const warnings: string[] = [];

  let estimatedAmount =
    options.currentTotalPrice.amount;

  let estimateKnown = true;
  let needsReview = false;
  let noMatch = false;

  const seenCategories = new Set<string>();

  const cheapest =
    context.pricePriority.value === "cheapest" &&
    context.pricePriority.strength !== "flexible";

  const budget = context.budget.value;

  const requiredBudget =
    budget !== null &&
    context.budget.strength === "required";

  const orderedPreferences = [...preferences].sort(
    (a, b) =>
      Number(b.strength === "required") -
      Number(a.strength === "required")
  );

  for (const preference of orderedPreferences) {
    if (preference.strength === "flexible") continue;

    if (seenCategories.has(preference.category)) {
      needsReview = true;

      warnings.push(
        `Conflicting or duplicate preference: ${preference.category}.`
      );

      continue;
    }

    seenCategories.add(preference.category);

    if (preference.category === "protection") {
      needsReview = true;

      warnings.push(
        "Protection requirements must be handled by the protection engine."
      );

      continue;
    }

    const required =
      preference.strength === "required";

    const available = options.addOns.filter(
      (addon) =>
        addon.category === preference.category &&
        !addon.isProtection
    );

    if (preference.quantity === 0) {
      for (const addon of available) {
        if (!addon.isSelected) continue;

        changes.push({
          addOnId: addon.id,
          quantity: 0,
        });

        const previousCost =
          addon.selectedQuantity === null
            ? null
            : estimateCost(
                addon,
                addon.selectedQuantity,
                billableDays
              );

        if (previousCost === null) {
          estimateKnown = false;
        } else {
          estimatedAmount -= previousCost.amount;
        }
      }

      continue;
    }

    const candidates = available.filter(
      (addon) =>
        (
          addon.maximumQuantity === null ||
          preference.quantity <= addon.maximumQuantity
        ) &&
        (
          addon.minimumQuantity === null ||
          preference.quantity >= addon.minimumQuantity
        )
    );

    if (candidates.length === 0) {
      warnings.push(
        `Requested add-on is unavailable: ${preference.category}.`
      );

      if (required) noMatch = true;

      continue;
    }

    candidates.sort((a, b) => {
      const costA = estimateCost(
        a,
        preference.quantity,
        billableDays
      );

      const costB = estimateCost(
        b,
        preference.quantity,
        billableDays
      );

      if (costA && costB) {
        return costA.amount - costB.amount;
      }

      if (costA) return -1;
      if (costB) return 1;

      return a.id.localeCompare(b.id);
    });

    const addon =
      candidates.find((item) => item.isSelected) ??
      candidates[0];

    if (
      candidates.length > 1 &&
      !addon.isSelected
    ) {
      warnings.push(
        `Multiple products match ${preference.category}; selection requires review.`
      );

      if (required) needsReview = true;

      continue;
    }

    const alreadySelected =
      addon.isSelected &&
      addon.selectedQuantity === preference.quantity;

    if (
      addon.isSelected &&
      addon.selectedQuantity === null
    ) {
      warnings.push(
        `Selected quantity could not be verified: ${addon.name}.`
      );

      if (required) needsReview = true;

      continue;
    }

    if (
      cheapest &&
      !required &&
      !alreadySelected
    ) {
      continue;
    }

    if (
      preference.quantity > 1 &&
      addon.maximumQuantity === null &&
      !alreadySelected
    ) {
      warnings.push(
        `Requested quantity cannot be verified: ${addon.name}.`
      );

      if (required) needsReview = true;

      continue;
    }

    const estimatedCost = estimateCost(
      addon,
      preference.quantity,
      billableDays
    );

    const previousCost = addon.isSelected
      ? estimateCost(
          addon,
          addon.selectedQuantity!,
          billableDays
        )
      : {
          amount: 0,
          currency: options.currency,
        };

    const difference = alreadySelected
      ? 0
      : estimatedCost && previousCost
        ? estimatedCost.amount - previousCost.amount
        : null;

    if (requiredBudget && !alreadySelected) {
      const budgetVerifiable =
        budget.currency === options.currency &&
        estimateKnown &&
        difference !== null;

      if (!budgetVerifiable) {
        warnings.push(
          `Budget impact is unknown: ${addon.name}.`
        );

        if (required) needsReview = true;

        continue;
      }

      if (
        estimatedAmount + difference! >
        budget.amount
      ) {
        warnings.push(
          `Add-on exceeds the estimated budget: ${addon.name}.`
        );

        if (required) needsReview = true;

        continue;
      }
    }

    if (
      !required &&
      !alreadySelected &&
      difference === null
    ) {
      warnings.push(
        `Optional add-on skipped because its cost is unknown: ${addon.name}.`
      );

      continue;
    }

    recommended.push({
      addOn: addon,
      quantity: preference.quantity,
      strength: preference.strength,
      estimatedCost,
      reason: preference.reason,
    });

    if (!alreadySelected) {
      changes.push({
        addOnId: addon.id,
        quantity: preference.quantity,
      });

      if (difference === null) {
        estimateKnown = false;
      } else {
        estimatedAmount += difference;
      }
    }
  }

  if (
    requiredBudget &&
    (
      !estimateKnown ||
      budget.currency !== options.currency ||
      estimatedAmount > budget.amount
    )
  ) {
    needsReview = true;

    warnings.push(
      "The required rental budget cannot be verified."
    );
  }

  const status = noMatch
    ? "no_match"
    : needsReview
      ? "needs_review"
      : "recommended";

  return AddOnMatchingResultSchema.parse({
    bookingId: options.bookingId,

    status,

    recommended,

    changes: status === "recommended"
      ? changes
      : [],

    warnings,

    estimatedTotal:
      estimateKnown && estimatedAmount >= 0
        ? {
            amount:
              Math.round(estimatedAmount * 100) / 100,

            currency: options.currency,
          }
        : null,
  });
}