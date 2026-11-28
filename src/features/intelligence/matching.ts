import type {
  RentalContext,
} from "@/types/rental";

import type {
  RentalOffer,
} from "@/types/offer";

import {
  OfferMatchingResultSchema,
  type MatchReason,
  type MatchScore,
  type MatchedOffer,
  type OfferMatchingResult,
} from "@/types/matching";

const WEIGHTS = {
  transmission: 30,
  vehicleCategory: 30,
  budget: 25,

  luggageSuitability: 25,
  spaceSuitability: 20,
  comfortSuitability: 15,

  price: 15,
  cheapestPrice: 40,
  balancedPrice: 25,
} as const;

const MAX_UPGRADE_PREMIUM = 0.25;

function normalizeCategory(
  value: string
): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

function matchesCategory(
  offer: RentalOffer,
  preference: string
): boolean {
  const preferred = normalizeCategory(
    preference
  );

  const category = normalizeCategory(
    offer.category
  );

  const bodyStyle = normalizeCategory(
    offer.bodyStyle
  );

  if (
    category === preferred ||
    bodyStyle === preferred
  ) {
    return true;
  }

  switch (preferred) {
    case "SUV":
      return (
        category.includes("SUV") ||
        bodyStyle === "SUV"
      );

    case "SEDAN":
      return (
        category.includes("SEDAN") ||
        bodyStyle === "SEDAN"
      );

    case "WAGON":
    case "ESTATE":
    case "STATION_WAGON":
      return (
        category.includes("WAGON") ||
        category.includes("ESTATE") ||
        bodyStyle === "WAGON"
      );

    case "MINIVAN":
    case "MINI_VAN":
      return (
        category === "MINI_VAN" ||
        bodyStyle === "MINIVAN" ||
        bodyStyle === "MINI_VAN"
      );

    case "CONVERTIBLE":
      return (
        category.includes("CONVERTIBLE") ||
        bodyStyle === "CONVERTIBLE"
      );

    case "HATCHBACK":
      return (
        category.includes("HATCHBACK") ||
        bodyStyle === "HATCHBACK"
      );

    default:
      return false;
  }
}

function isCompactVehicle(
  offer: RentalOffer
): boolean {
  const category = normalizeCategory(
    offer.category
  );

  return (
    category.startsWith("SMALL_") ||
    category.startsWith("MINI_SEDAN") ||
    category.startsWith("ECONOMY_") ||
    category === "HATCHBACK"
  );
}

function isComfortOrientedVehicle(
  offer: RentalOffer
): boolean {
  const category = normalizeCategory(
    offer.category
  );

  return (
    category.includes("PREMIUM") ||
    category.includes("LUXURY") ||
    category.includes("FULL_SIZE") ||
    category.includes("MIDSIZE")
  );
}

function calculateTotal(
  score: MatchScore
): number {
  return (
    score.transmission +
    score.vehicleCategory +
    score.budget +
    score.luggageSuitability +
    score.spaceSuitability +
    score.comfortSuitability +
    score.price
  );
}

function evaluateOffer(
  context: RentalContext,
  offer: RentalOffer
): MatchedOffer {
  const reasons: MatchReason[] = [];

  const score: MatchScore = {
    transmission: 0,
    vehicleCategory: 0,
    budget: 0,

    luggageSuitability: 0,
    spaceSuitability: 0,
    comfortSuitability: 0,

    price: 0,
    total: 0,
  };

  let eligible = true;

  let budgetStatus: MatchedOffer["budgetStatus"] =
    "unknown";

  // 1. Passenger capacity

  const passengers =
    context.passengerCount.value;

  if (passengers !== null) {
    if (offer.passengerCount < passengers) {
      eligible = false;

      reasons.push({
        code: "insufficient_seats",
        message:
          `Only ${offer.passengerCount} seats available.`,
        type: "requirement",
      });
    } else {
      reasons.push({
        code: "passenger_capacity",
        message:
          `Enough seats for all ${passengers} passengers.`,
        type: "match",
      });
    }
  }

  // 2. Luggage capacity

  const luggage =
    context.luggageCount.value;

  if (luggage !== null && luggage > 0) {
    if (offer.luggageCount < luggage) {
      eligible = false;

      reasons.push({
        code: "insufficient_luggage",
        message:
          `Listed capacity is only ${offer.luggageCount} bags.`,
        type: "requirement",
      });
    } else {
      reasons.push({
        code: "luggage_capacity",
        message:
          `Listed capacity covers your ${luggage} bags.`,
        type: "match",
      });
    }
  }

  // 3. Transmission

  const transmission =
    context.transmission.value;

  if (
    transmission &&
    transmission !== "any" &&
    context.transmission.strength !== "flexible"
  ) {
    const matches =
      offer.transmission === transmission;

    if (matches) {
      score.transmission =
        WEIGHTS.transmission;

      reasons.push({
        code: "transmission_match",
        message:
          `Matches your ${transmission} transmission preference.`,
        type: "match",
      });
    } else {
      const required =
        context.transmission.strength ===
        "required";

      if (required) {
        eligible = false;
      }

      reasons.push({
        code: "transmission_mismatch",
        message:
          offer.transmission === "unknown"
            ? "Transmission could not be verified."
            : `This vehicle has ${offer.transmission} transmission.`,
        type: required
          ? "requirement"
          : "tradeoff",
      });
    }
  }

  // 4. Vehicle category

  const vehiclePreference =
    context.vehiclePreference.value;

  if (
    vehiclePreference &&
    context.vehiclePreference.strength !==
      "flexible"
  ) {
    const matches = matchesCategory(
      offer,
      vehiclePreference
    );

    if (matches) {
      score.vehicleCategory =
        WEIGHTS.vehicleCategory;

      reasons.push({
        code: "category_match",
        message:
          `Matches your ${vehiclePreference} preference.`,
        type: "match",
      });
    } else {
      const required =
        context.vehiclePreference.strength ===
        "required";

      if (required) {
        eligible = false;
      }

      reasons.push({
        code: "category_mismatch",
        message:
          `This vehicle is a ${offer.bodyStyle}, rather than your preferred ${vehiclePreference}.`,
        type: required
          ? "requirement"
          : "tradeoff",
      });
    }
  }

  // 5. Budget

  const budget = context.budget.value;

  if (
    budget &&
    context.budget.strength !== "flexible"
  ) {
    const required =
      context.budget.strength === "required";

    const sameCurrency =
      budget.currency !== null &&
      budget.currency.toUpperCase() ===
        offer.totalPrice.currency.toUpperCase();

    if (!sameCurrency) {
      if (required) {
        eligible = false;
      }

      reasons.push({
        code: "budget_currency_unknown",
        message:
          "Budget comparison requires a matching currency.",
        type: required
          ? "requirement"
          : "tradeoff",
      });
    } else if (
      offer.totalPrice.amount <= budget.amount
    ) {
      budgetStatus = "within_budget";

      score.budget = WEIGHTS.budget;

      reasons.push({
        code: "within_budget",
        message:
          "The current rental offer fits your budget.",
        type: "match",
      });
    } else {
      budgetStatus = "over_budget";

      if (required) {
        eligible = false;
      }

      const difference =
        offer.totalPrice.amount -
        budget.amount;

      reasons.push({
        code: "over_budget",
        message:
          `${difference.toFixed(2)} ${offer.totalPrice.currency} above your budget.`,
        type: required
          ? "requirement"
          : "tradeoff",
      });
    }
  }

  // 6. Luggage size

  const luggageSize =
    context.luggageSize.value;

  const extraLuggageCapacity =
    luggage !== null
      ? Math.max(
          0,
          offer.luggageCount - luggage
        )
      : 0;

  const extraPassengerCapacity =
    passengers !== null
      ? Math.max(
          0,
          offer.passengerCount - passengers
        )
      : 0;

  if (
    luggageSize &&
    luggage !== 0 &&
    context.luggageSize.strength !== "flexible"
  ) {
    const requiresVerification =
      context.luggageSize.strength ===
        "required";

    if (
      requiresVerification &&
      luggageSize !== "small"
    ) {
      eligible = false;

      reasons.push({
        code: "luggage_size_unverified",
        message:
          "Exact luggage dimensions cannot be verified.",
        type: "requirement",
      });
    } else if (
      luggageSize === "large" ||
      luggageSize === "mixed"
    ) {
      if (extraLuggageCapacity > 0) {
        score.luggageSuitability =
          WEIGHTS.luggageSuitability *
          Math.min(
            extraLuggageCapacity / 2,
            1
          );

        reasons.push({
          code: "extra_luggage_capacity",
          message:
            "Higher listed luggage capacity may better suit your larger bags.",
          type: "match",
        });
      }

      reasons.push({
        code: "luggage_fit_unverified",
        message:
          "Exact suitcase fit depends on bag and boot dimensions.",
        type: "tradeoff",
      });
    } else if (
      luggageSize === "medium" &&
      extraLuggageCapacity > 0
    ) {
      score.luggageSuitability =
        WEIGHTS.luggageSuitability * 0.3;

      reasons.push({
        code: "extra_luggage_capacity",
        message:
          "Additional listed luggage capacity.",
        type: "match",
      });
    }
  }

  // 7. Space preference

  const spacePreference =
    context.spacePreference.value;

  if (
    spacePreference &&
    spacePreference !== "any" &&
    context.spacePreference.strength !==
      "flexible"
  ) {
    const required =
      context.spacePreference.strength ===
        "required";

    if (spacePreference === "compact") {
      if (isCompactVehicle(offer)) {
        score.spaceSuitability =
          WEIGHTS.spaceSuitability;

        reasons.push({
          code: "compact_vehicle",
          message:
            "Matches your compact vehicle preference.",
          type: "match",
        });
      } else {
        if (required) {
          eligible = false;
        }

        reasons.push({
          code: "compact_preference_mismatch",
          message:
            "This vehicle is not listed in a compact category.",
          type: required
            ? "requirement"
            : "tradeoff",
        });
      }
    }

    if (spacePreference === "spacious") {
      if (required) {
        eligible = false;

        reasons.push({
          code: "space_requirement_unverified",
          message:
            "Exact cabin and luggage space cannot be verified.",
          type: "requirement",
        });
      } else {
        const passengerFactor = Math.min(
          extraPassengerCapacity / 2,
          1
        );

        const luggageFactor = Math.min(
          extraLuggageCapacity / 2,
          1
        );

        score.spaceSuitability =
          WEIGHTS.spaceSuitability *
          (
            passengerFactor * 0.5 +
            luggageFactor * 0.5
          );

        if (score.spaceSuitability > 0) {
          reasons.push({
            code: "extra_space",
            message:
              "Additional listed passenger or luggage capacity.",
            type: "match",
          });
        }
      }
    }
  }

  // 8. Comfort preference

  const comfortPreference =
    context.comfortPreference.value;

  if (
    comfortPreference &&
    comfortPreference !== "any" &&
    context.comfortPreference.strength !==
      "flexible"
  ) {
    const required =
      context.comfortPreference.strength ===
        "required";

    if (
      comfortPreference === "enhanced" &&
      required
    ) {
      eligible = false;

      reasons.push({
        code: "comfort_requirement_unverified",
        message:
          "Specific comfort features cannot be verified.",
        type: "requirement",
      });
    } else if (
      comfortPreference === "enhanced"
    ) {
      const capacityFactor = Math.min(
        extraPassengerCapacity / 2,
        1
      );

      const categoryFactor =
        isComfortOrientedVehicle(offer)
          ? 1
          : 0;

      score.comfortSuitability =
        WEIGHTS.comfortSuitability *
        (
          capacityFactor * 0.4 +
          categoryFactor * 0.6
        );

      if (score.comfortSuitability > 0) {
        reasons.push({
          code: "comfort_candidate",
          message:
            "Vehicle class or spare seating capacity may suit your comfort preference.",
          type: "match",
        });
      }

      reasons.push({
        code: "comfort_unverified",
        message:
          "Specific comfort features are not verified.",
        type: "tradeoff",
      });
    }
  }

  score.total = calculateTotal(score);

  return {
    offer,
    eligible,
    score,
    reasons,
    budgetStatus,
  };
}

function getPriceWeight(
  context: RentalContext
): number {
  if (
    context.pricePriority.strength ===
      "flexible"
  ) {
    return WEIGHTS.price;
  }

  switch (context.pricePriority.value) {
    case "cheapest":
      return WEIGHTS.cheapestPrice;

    case "balanced":
      return WEIGHTS.balancedPrice;

    default:
      return WEIGHTS.price;
  }
}

function applyPriceScores(
  context: RentalContext,
  offers: MatchedOffer[]
): MatchedOffer[] {
  const priceWeight =
    getPriceWeight(context);

  return offers.map((item) => {
    const comparable = offers.filter(
      (candidate) =>
        candidate.offer.totalPrice.currency
          .toUpperCase() ===
        item.offer.totalPrice.currency
          .toUpperCase()
    );

    const cheapest = Math.min(
      ...comparable.map(
        (candidate) =>
          candidate.offer.totalPrice.amount
      )
    );

    const price =
      item.offer.totalPrice.amount;

    const priceScore =
      price === 0
        ? priceWeight
        : (cheapest / price) *
          priceWeight;

    const premium =
      cheapest === 0
        ? price === 0
          ? 0
          : Infinity
        : (price - cheapest) / cheapest;

    // Avoid expensive upgrades based solely
    // on approximate suitability signals.

    const suitabilityMultiplier =
      premium <= MAX_UPGRADE_PREMIUM
        ? 1
        : MAX_UPGRADE_PREMIUM / premium;

    const score: MatchScore = {
      ...item.score,

      luggageSuitability:
        item.score.luggageSuitability *
        suitabilityMultiplier,

      spaceSuitability:
        item.score.spaceSuitability *
        suitabilityMultiplier,

      comfortSuitability:
        item.score.comfortSuitability *
        suitabilityMultiplier,

      price: priceScore,
      total: 0,
    };

    score.total = calculateTotal(score);

    return {
      ...item,
      score,
    };
  });
}

export function matchRentalOffers(
  context: RentalContext,
  offers: RentalOffer[]
): OfferMatchingResult {
  const evaluated = offers.map(
    (offer) => evaluateOffer(context, offer)
  );

  const eligible = evaluated.filter(
    (item) => item.eligible
  );

  const rejected = evaluated.filter(
    (item) => !item.eligible
  );

  const prioritizeCheapest =
    context.pricePriority.value ===
      "cheapest" &&
    context.pricePriority.strength !==
      "flexible";

  const ranked = applyPriceScores(
    context,
    eligible
  ).sort((a, b) => {
    const sameCurrency =
      a.offer.totalPrice.currency
        .toUpperCase() ===
      b.offer.totalPrice.currency
        .toUpperCase();

    if (
      prioritizeCheapest &&
      sameCurrency
    ) {
      const priceDifference =
        a.offer.totalPrice.amount -
        b.offer.totalPrice.amount;

      if (priceDifference !== 0) {
        return priceDifference;
      }
    }

    const difference =
      b.score.total - a.score.total;

    if (difference !== 0) {
      return difference;
    }

    if (sameCurrency) {
      const priceDifference =
        a.offer.totalPrice.amount -
        b.offer.totalPrice.amount;

      if (priceDifference !== 0) {
        return priceDifference;
      }
    }

    return a.offer.id.localeCompare(
      b.offer.id
    );
  });

  return OfferMatchingResultSchema.parse({
    contextId: context.id,

    revision: context.revision,

    recommended: ranked[0] ?? null,

    alternatives: ranked.slice(1),

    rejected,

    evaluatedCount: evaluated.length,

    eligibleCount: eligible.length,
  });
}