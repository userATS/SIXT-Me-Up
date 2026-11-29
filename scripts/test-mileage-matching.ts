import assert from "node:assert/strict";

import {
  createEmptyContext,
} from "../src/features/intelligence/context";

import {
  updateRentalField,
} from "../src/features/intelligence/state";

import {
  normalizeMileageOptions,
} from "../src/features/sixt/mileage";

import {
  matchMileagePlans,
} from "../src/features/reality-check/mileage-matching";

const options = normalizeMileageOptions({
  booking_id: "test-booking",

  total_price: "69.97 EUR",

  currency: "EUR",

  mileage_plans: [
    {
      plan_number: "1",

      title: "1,200 km",

      description:
        "+€0.36 for every additional km",

      extra_mileage_cost: "0.36 EUR",

      is_selected: true,
    },

    {
      plan_number: "2",

      title: "Unlimited kilometers",

      description:
        "All kilometers are included in the price",

      price_label: "2.37 EUR one-time",

      is_selected: false,
    },
  ],

  next_step: "ConfigureMileagePlan",
});

const baseContext = createEmptyContext();

const fieldOptions = {
  source: "conversation" as const,

  status: "confirmed" as const,
};

function withDistance(distance: number) {
  return updateRentalField(
    baseContext,

    "estimatedDrivingDistance",

    distance,

    {
      ...fieldOptions,

      strength: "unspecified",
    }
  );
}

function test(
  name: string,
  operation: () => void
) {
  operation();

  console.log(`PASS: ${name}`);
}

console.log(
  "\n=== INTELLIGENT MILEAGE MATCHING TESTS ===\n"
);

// ========================================
// TEST 1: UNKNOWN DISTANCE
// ========================================

test("Unknown distance preserves current plan", () => {
  const result = matchMileagePlans(
    baseContext,
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "1"
  );

  assert.equal(
    result.estimatedDrivingDistance,
    null
  );

  assert.equal(
    result.recommended?.estimatedDrivingTotal,
    null
  );
});

// ========================================
// TEST 2: SHORT TRIP
// ========================================

test("Short trip keeps included mileage", () => {
  const result = matchMileagePlans(
    withDistance(300),
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "1"
  );

  assert.equal(
    result.recommended?.estimatedDrivingTotal?.amount,
    69.97
  );
});

// ========================================
// TEST 3: LONG TRIP
// ========================================

test("Long trip recommends unlimited mileage", () => {
  const result = matchMileagePlans(
    withDistance(1500),
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "2"
  );

  assert.equal(
    result.recommended?.estimatedDrivingTotal?.amount,
    72.34
  );

  assert.equal(
    result.alternatives[0]
      ?.estimatedOverageCost?.amount,
    108
  );

  assert.equal(
    result.alternatives[0]
      ?.estimatedDrivingTotal?.amount,
    177.97
  );
});

// ========================================
// TEST 4: EXACT MILEAGE LIMIT
// ========================================

test("Exact mileage limit needs no upgrade", () => {
  const result = matchMileagePlans(
    withDistance(1200),
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "1"
  );
});

// ========================================
// TEST 5: BELOW BREAK-EVEN
// ========================================

test("Small overage can be cheaper than unlimited", () => {
  const result = matchMileagePlans(
    withDistance(1206),
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "1"
  );

  assert.equal(
    result.recommended?.estimatedDrivingTotal?.amount,
    72.13
  );
});

// ========================================
// TEST 6: ABOVE BREAK-EVEN
// ========================================

test("Unlimited wins above break-even distance", () => {
  const result = matchMileagePlans(
    withDistance(1207),
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "2"
  );
});

// ========================================
// TEST 7: REQUIRED UNLIMITED
// ========================================

test("Required unlimited mileage is respected", () => {
  const context = updateRentalField(
    withDistance(300),

    "mileagePreference",

    "unlimited",

    {
      ...fieldOptions,

      strength: "required",
    }
  );

  const result = matchMileagePlans(
    context,
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "2"
  );

  assert.equal(
    result.rejected.length,
    1
  );
});

// ========================================
// TEST 8: REQUIRED BUDGET
// ========================================

test("Required budget prevents expensive upgrade", () => {
  const context = updateRentalField(
    withDistance(300),

    "budget",

    {
      amount: 70,

      currency: "EUR",
    },

    {
      ...fieldOptions,

      strength: "required",
    }
  );

  const result = matchMileagePlans(
    context,
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "1"
  );

  assert.equal(
    result.rejected.length,
    1
  );
});

// ========================================
// TEST 9: REQUIREMENT CONFLICT
// ========================================

test("Conflicting requirements produce no match", () => {
  let context = updateRentalField(
    withDistance(300),

    "budget",

    {
      amount: 70,

      currency: "EUR",
    },

    {
      ...fieldOptions,

      strength: "required",
    }
  );

  context = updateRentalField(
    context,

    "mileagePreference",

    "unlimited",

    {
      ...fieldOptions,

      strength: "required",
    }
  );

  const result = matchMileagePlans(
    context,
    options
  );

  assert.equal(
    result.status,
    "no_match"
  );

  assert.equal(
    result.recommended,
    null
  );
});

// ========================================
// TEST 10: FLEXIBLE PREFERENCE
// ========================================

test("Flexible mileage restores cost-based selection", () => {
  let context = updateRentalField(
    withDistance(300),

    "mileagePreference",

    "unlimited",

    {
      ...fieldOptions,

      strength: "required",
    }
  );

  context = updateRentalField(
    context,

    "mileagePreference",

    "any",

    {
      ...fieldOptions,

      strength: "flexible",
    }
  );

  const result = matchMileagePlans(
    context,
    options
  );

  assert.equal(
    result.recommended?.plan.id,
    "1"
  );
});

// ========================================
// TEST 11: MISSING PACKAGE PRICE
// ========================================

test("Missing package price requires review", () => {
  const unknownPriceOptions = {
    ...options,

    plans: options.plans.map((plan) =>
      plan.unlimited
        ? {
            ...plan,

            packagePrice: null,
          }
        : plan
    ),
  };

  const context = updateRentalField(
    baseContext,

    "mileagePreference",

    "unlimited",

    {
      ...fieldOptions,

      strength: "required",
    }
  );

  const result = matchMileagePlans(
    context,
    unknownPriceOptions
  );

  assert.equal(
    result.status,
    "needs_review"
  );

  assert.equal(
    result.recommended?.estimatedBookingTotal,
    null
  );
});

// ========================================
// TEST 12: CURRENCY MISMATCH
// ========================================

test("Different budget currency requires review", () => {
  const context = updateRentalField(
    withDistance(300),

    "budget",

    {
      amount: 100,

      currency: "USD",
    },

    {
      ...fieldOptions,

      strength: "required",
    }
  );

  const result = matchMileagePlans(
    context,
    options
  );

  assert.equal(
    result.status,
    "needs_review"
  );

  assert.equal(
    result.recommended?.budgetStatus,
    "unknown"
  );
});

// ========================================
// TEST 13: EMPTY PLAN LIST
// ========================================

test("Empty mileage plan list", () => {
  const result = matchMileagePlans(
    baseContext,

    {
      ...options,

      plans: [],

      selectedPlanId: null,
    }
  );

  assert.equal(
    result.status,
    "no_match"
  );
});

// ========================================
// TEST 14: CONTEXT IDENTITY
// ========================================

test("Matching preserves context identity", () => {
  const context = withDistance(1500);

  const result = matchMileagePlans(
    context,
    options
  );

  assert.equal(
    result.contextId,
    context.id
  );

  assert.equal(
    result.revision,
    context.revision
  );

  assert.equal(
    result.bookingId,
    options.bookingId
  );
});

console.log(
  "\nAll mileage matching tests passed."
);