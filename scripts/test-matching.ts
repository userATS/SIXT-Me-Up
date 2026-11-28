import assert from "node:assert/strict";

import {
  createEmptyContext,
} from "../src/features/intelligence/context";

import {
  updateRentalField,
} from "../src/features/intelligence/state";

import {
  matchRentalOffers,
} from "../src/features/intelligence/matching";

import type {
  RentalOffer,
} from "../src/types/offer";

function createOffer(
  input: Partial<RentalOffer> &
    Pick<RentalOffer, "id" | "title">
): RentalOffer {
  return {
    matrixId: "test-matrix",
    subtitle: "or similar",
    category: "SUV",
    bodyStyle: "SUV",
    imageUrl: null,
    transmission: "automatic",
    passengerCount: 5,
    luggageCount: 3,
    isElectric: false,
    isHybrid: false,

    totalPrice: {
      amount: 100,
      currency: "EUR",
    },

    dailyPrice: {
      amount: 25,
      currency: "EUR",
    },

    provider: "sixt",

    ...input,
  };
}

function test(
  name: string,
  run: () => void
) {
  run();
  console.log(`PASS: ${name}`);
}

// ========================================
// ORIGINAL MATCHING SCENARIOS
// ========================================

let context = createEmptyContext();

context = updateRentalField(
  context,
  "passengerCount",
  5,
  { strength: "required" }
);

context = updateRentalField(
  context,
  "luggageCount",
  3,
  { strength: "required" }
);

context = updateRentalField(
  context,
  "transmission",
  "automatic",
  { strength: "preferred" }
);

context = updateRentalField(
  context,
  "vehiclePreference",
  "SUV",
  { strength: "preferred" }
);

context = updateRentalField(
  context,
  "budget",
  {
    amount: 150,
    currency: "EUR",
  },
  { strength: "required" }
);

const offers: RentalOffer[] = [
  createOffer({
    id: "kona",
    title: "Hyundai KONA",
    isElectric: true,

    totalPrice: {
      amount: 95.97,
      currency: "EUR",
    },
  }),

  createOffer({
    id: "octavia",
    title: "Skoda Octavia Estate",
    category: "STATION_WAGON",
    bodyStyle: "Wagon",
    luggageCount: 4,

    totalPrice: {
      amount: 99.97,
      currency: "EUR",
    },
  }),

  createOffer({
    id: "small-car",
    title: "Small Car",
    passengerCount: 4,
    luggageCount: 2,

    totalPrice: {
      amount: 70,
      currency: "EUR",
    },
  }),

  createOffer({
    id: "manual-suv",
    title: "Manual SUV",
    transmission: "manual",

    totalPrice: {
      amount: 90,
      currency: "EUR",
    },
  }),

  createOffer({
    id: "premium-suv",
    title: "Premium SUV",

    totalPrice: {
      amount: 200,
      currency: "EUR",
    },
  }),
];

console.log(
  "\n=== ORIGINAL MATCHING TESTS ===\n"
);

test("Preferred automatic SUV", () => {
  const result = matchRentalOffers(
    context,
    offers
  );

  assert.equal(
    result.recommended?.offer.id,
    "kona"
  );

  assert.equal(result.eligibleCount, 3);

  assert.equal(result.rejected.length, 2);
});

test("Required automatic transmission", () => {
  const strictContext = updateRentalField(
    context,
    "transmission",
    "automatic",
    { strength: "required" }
  );

  const result = matchRentalOffers(
    strictContext,
    offers
  );

  assert.equal(result.eligibleCount, 2);

  assert.equal(
    result.recommended?.offer.transmission,
    "automatic"
  );

  assert.ok(
    result.rejected.some(
      (item) =>
        item.offer.id === "manual-suv"
    )
  );
});

test("Impossible passenger requirement", () => {
  const impossibleContext =
    updateRentalField(
      context,
      "passengerCount",
      10,
      { strength: "required" }
    );

  const result = matchRentalOffers(
    impossibleContext,
    offers
  );

  assert.equal(result.recommended, null);
  assert.equal(result.eligibleCount, 0);
});

// ========================================
// INTENT-AWARE MATCHING SCENARIOS
// ========================================

let baseContext = createEmptyContext();

baseContext = updateRentalField(
  baseContext,
  "passengerCount",
  2,
  { strength: "required" }
);

baseContext = updateRentalField(
  baseContext,
  "luggageCount",
  2,
  { strength: "required" }
);

const intentOffers: RentalOffer[] = [
  createOffer({
    id: "fiat",
    title: "Fiat 500",
    category: "SMALL_SEDAN",
    bodyStyle: "Sedan",
    transmission: "manual",
    passengerCount: 2,
    luggageCount: 2,

    totalPrice: {
      amount: 85.93,
      currency: "EUR",
    },
  }),

  createOffer({
    id: "kona",
    title: "Hyundai KONA",
    category: "SUV",
    bodyStyle: "SUV",
    passengerCount: 5,
    luggageCount: 3,

    totalPrice: {
      amount: 95.97,
      currency: "EUR",
    },
  }),

  createOffer({
    id: "octavia",
    title: "Skoda Octavia Estate",
    category: "STATION_WAGON",
    bodyStyle: "Wagon",
    passengerCount: 5,
    luggageCount: 4,

    totalPrice: {
      amount: 99.97,
      currency: "EUR",
    },
  }),

  createOffer({
    id: "comfort",
    title: "Comfort Sedan",
    category: "PREMIUM_SEDAN",
    bodyStyle: "Sedan",
    passengerCount: 5,
    luggageCount: 3,

    totalPrice: {
      amount: 105,
      currency: "EUR",
    },
  }),
];

console.log(
  "\n=== INTENT-AWARE MATCHING TESTS ===\n"
);

test("No additional preferences", () => {
  const result = matchRentalOffers(
    baseContext,
    intentOffers
  );

  assert.equal(
    result.recommended?.offer.id,
    "fiat"
  );

  assert.equal(result.eligibleCount, 4);
});

test("Large suitcases", () => {
  const largeContext = updateRentalField(
    baseContext,
    "luggageSize",
    "large"
  );

  const result = matchRentalOffers(
    largeContext,
    intentOffers
  );

  assert.equal(
    result.recommended?.offer.id,
    "octavia"
  );

  assert.equal(
    largeContext.luggageCount.value,
    2
  );

  assert.ok(
    result.recommended?.reasons.some(
      (reason) =>
        reason.code ===
        "extra_luggage_capacity"
    )
  );

  assert.ok(
    result.recommended?.reasons.some(
      (reason) =>
        reason.code ===
        "luggage_fit_unverified"
    )
  );
});

test("Changing from large bags to backpacks", () => {
  let updated = updateRentalField(
    baseContext,
    "luggageSize",
    "large"
  );

  const before = matchRentalOffers(
    updated,
    intentOffers
  );

  assert.equal(
    before.recommended?.offer.id,
    "octavia"
  );

  updated = updateRentalField(
    updated,
    "luggageSize",
    "small"
  );

  const after = matchRentalOffers(
    updated,
    intentOffers
  );

  assert.equal(
    after.recommended?.offer.id,
    "fiat"
  );

  assert.equal(
    updated.luggageCount.value,
    2
  );

  assert.equal(
    updated.passengerCount.value,
    2
  );
});

test("More spacious vehicle", () => {
  const spaciousContext =
    updateRentalField(
      baseContext,
      "spacePreference",
      "spacious",
      { strength: "preferred" }
    );

  const result = matchRentalOffers(
    spaciousContext,
    intentOffers
  );

  assert.equal(
    result.recommended?.offer.id,
    "octavia"
  );

  assert.ok(
    result.recommended?.reasons.some(
      (reason) =>
        reason.code === "extra_space"
    )
  );
});

test("Compact vehicle preference", () => {
  const compactContext =
    updateRentalField(
      baseContext,
      "spacePreference",
      "compact",
      { strength: "preferred" }
    );

  const result = matchRentalOffers(
    compactContext,
    intentOffers
  );

  assert.equal(
    result.recommended?.offer.id,
    "fiat"
  );

  assert.ok(
    result.recommended?.reasons.some(
      (reason) =>
        reason.code === "compact_vehicle"
    )
  );
});

test("Enhanced comfort preference", () => {
  const comfortContext =
    updateRentalField(
      baseContext,
      "comfortPreference",
      "enhanced",
      { strength: "preferred" }
    );

  const result = matchRentalOffers(
    comfortContext,
    intentOffers
  );

  assert.equal(
    result.recommended?.offer.id,
    "comfort"
  );

  assert.ok(
    result.recommended?.reasons.some(
      (reason) =>
        reason.code ===
        "comfort_unverified"
    )
  );
});

test("Cheapest eligible vehicle", () => {
  let updated = updateRentalField(
    baseContext,
    "spacePreference",
    "spacious",
    { strength: "preferred" }
  );

  updated = updateRentalField(
    updated,
    "pricePriority",
    "cheapest",
    { strength: "preferred" }
  );

  const result = matchRentalOffers(
    updated,
    intentOffers
  );

  assert.equal(
    result.recommended?.offer.id,
    "fiat"
  );
});

test("Cheapest must respect required transmission", () => {
  let updated = updateRentalField(
    baseContext,
    "transmission",
    "automatic",
    { strength: "required" }
  );

  updated = updateRentalField(
    updated,
    "pricePriority",
    "cheapest",
    { strength: "preferred" }
  );

  const result = matchRentalOffers(
    updated,
    intentOffers
  );

  assert.equal(
    result.recommended?.offer.id,
    "kona"
  );

  assert.ok(
    result.rejected.some(
      (item) => item.offer.id === "fiat"
    )
  );
});

test("Large luggage must respect required budget", () => {
  let updated = updateRentalField(
    baseContext,
    "luggageSize",
    "large"
  );

  updated = updateRentalField(
    updated,
    "budget",
    {
      amount: 90,
      currency: "EUR",
    },
    { strength: "required" }
  );

  const result = matchRentalOffers(
    updated,
    intentOffers
  );

  assert.equal(
    result.recommended?.offer.id,
    "fiat"
  );

  assert.equal(result.eligibleCount, 1);

  assert.ok(
    result.recommended?.reasons.some(
      (reason) =>
        reason.code ===
        "luggage_fit_unverified"
    )
  );
});

test("Unverifiable required luggage dimensions", () => {
  const strictLuggageContext =
    updateRentalField(
      baseContext,
      "luggageSize",
      "large",
      { strength: "required" }
    );

  const result = matchRentalOffers(
    strictLuggageContext,
    intentOffers
  );

  assert.equal(result.recommended, null);

  assert.ok(
    result.rejected.every(
      (item) =>
        item.reasons.some(
          (reason) =>
            reason.code ===
            "luggage_size_unverified"
        )
    )
  );
});

test("Required budget with different currency", () => {
  const currencyContext =
    updateRentalField(
      baseContext,
      "budget",
      {
        amount: 150,
        currency: "USD",
      },
      { strength: "required" }
    );

  const result = matchRentalOffers(
    currencyContext,
    intentOffers
  );

  assert.equal(result.recommended, null);
  assert.equal(result.eligibleCount, 0);
});

test("Unreasonably expensive luggage upgrade", () => {
  const expensiveOffer = createOffer({
    id: "expensive-upgrade",
    title: "Expensive Upgrade",
    luggageCount: 6,

    totalPrice: {
      amount: 1000,
      currency: "EUR",
    },
  });

  const largeContext = updateRentalField(
    baseContext,
    "luggageSize",
    "large"
  );

  const result = matchRentalOffers(
    largeContext,
    [...intentOffers, expensiveOffer]
  );

  assert.equal(
    result.recommended?.offer.id,
    "octavia"
  );
});

test("Empty offer list", () => {
  const result = matchRentalOffers(
    baseContext,
    []
  );

  assert.equal(result.recommended, null);
  assert.equal(result.eligibleCount, 0);
  assert.equal(result.evaluatedCount, 0);
  assert.equal(result.alternatives.length, 0);
  assert.equal(result.rejected.length, 0);
});

test("Matching preserves context identity", () => {
  const result = matchRentalOffers(
    baseContext,
    intentOffers
  );

  assert.equal(
    result.contextId,
    baseContext.id
  );

  assert.equal(
    result.revision,
    baseContext.revision
  );
});

console.log(
  "\nAll matching tests passed."
);