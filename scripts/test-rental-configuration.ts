import assert from "node:assert/strict";

import {
  loadEnvConfig,
} from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const {
    createEmptyContext,
  } = await import(
    "../src/features/intelligence/context"
  );

  const {
    updateRentalField,
  } = await import(
    "../src/features/intelligence/state"
  );

  const {
    resolveConfigurationPreferences,
  } = await import(
    "../src/features/reality-check/configuration-preferences"
  );

  const {
    configureRental,
  } = await import(
    "../src/features/reality-check/rental-configuration"
  );

  const {
    RentalOfferSchema,
  } = await import(
    "../src/types/offer"
  );

  let passed = 0;

  function pass(message: string) {
    passed++;

    console.log(
      `PASS: ${message}`
    );
  }

  const empty =
    createEmptyContext();

  // No invented extras.

  const emptyResult =
    resolveConfigurationPreferences(
      empty
    );

  assert.equal(
    emptyResult.preferences.length,
    0
  );

  pass(
    "No unnecessary add-ons"
  );

  // Cross-border journey.

  let context =
    updateRentalField(
      empty,

      "pickupLocation",

      {
        name: "Munich Airport",
        stationId: null,
      }
    );

  context =
    updateRentalField(
      context,

      "destination",

      "Lake Garda"
    );

  const international =
    resolveConfigurationPreferences(
      context
    );

  const crossBorder =
    international.preferences.find(
      (item) =>
        item.category === "cross_border"
    );

  assert.ok(crossBorder);

  assert.equal(
    crossBorder.strength,
    "required"
  );

  assert.equal(
    crossBorder.quantity,
    1
  );

  pass(
    "International journey detected"
  );

  // Domestic journey.

  const domesticContext =
    updateRentalField(
      context,

      "destination",

      "Berlin"
    );

  const domestic =
    resolveConfigurationPreferences(
      domesticContext
    );

  assert.equal(
    domestic.preferences.length,
    0
  );

  pass(
    "Domestic journey has no cross-border extra"
  );

  // Unknown destination.

  const unknownContext =
    updateRentalField(
      context,

      "destination",

      "Unknown destination"
    );

  const unknown =
    resolveConfigurationPreferences(
      unknownContext
    );

  assert.equal(
    unknown.preferences.length,
    0
  );

  pass(
    "Unknown country is not invented"
  );

  // Structured preference.

  const explicit =
    resolveConfigurationPreferences(
      empty,

      [
        {
          category: "additional_driver",
          quantity: 2,
          strength: "required",
          reason: "Two additional drivers",
        },
      ]
    );

  assert.equal(
    explicit.preferences[0]?.quantity,
    2
  );

  pass(
    "Explicit add-on quantity preserved"
  );

  // Conflicting requirements.

  const conflict =
    resolveConfigurationPreferences(
      context,

      [
        {
          category: "cross_border",
          quantity: 0,
          strength: "required",
          reason: "No cross-border driving",
        },
      ]
    );

  assert.equal(
    conflict.requiresReview,
    true
  );

  pass(
    "Conflicting requirements detected"
  );

  // Required preference is not silently relaxed.

  const required =
    resolveConfigurationPreferences(
      context,

      [
        {
          category: "cross_border",
          quantity: 0,
          strength: "preferred",
          reason: "Prefer no cross-border extra",
        },
      ]
    );

  assert.equal(
    required.preferences.find(
      (item) =>
        item.category === "cross_border"
    )?.quantity,

    1
  );

  pass(
    "Required preference preserved"
  );

  // Local fixture for pre-provider validation.

  const offer =
    RentalOfferSchema.parse({
      id: "test-offer",

      matrixId: "test-matrix",

      title: "Test Vehicle",

      subtitle: "",

      category: "ECONOMY",

      bodyStyle: "Hatchback",

      imageUrl: null,

      transmission: "manual",

      passengerCount: 2,

      luggageCount: 1,

      isElectric: false,

      isHybrid: false,

      totalPrice: {
        amount: 100,
        currency: "EUR",
      },

      dailyPrice: {
        amount: 50,
        currency: "EUR",
      },

      provider: "sixt",
    });

  // Passenger capacity.

  const passengers =
    updateRentalField(
      empty,

      "passengerCount",

      4,

      {
        strength: "required",
      }
    );

  const capacityResult =
    await configureRental({
      context: passengers,
      offer,
    });

  assert.equal(
    capacityResult.status,
    "no_match"
  );

  assert.equal(
    capacityResult.draft,
    null
  );

  pass(
    "Invalid passenger capacity blocks booking creation"
  );

  // Required budget.

  const budgetContext =
    updateRentalField(
      empty,

      "budget",

      {
        amount: 50,
        currency: "EUR",
      },

      {
        strength: "required",
      }
    );

  const budgetResult =
    await configureRental({
      context: budgetContext,
      offer,
    });

  assert.equal(
    budgetResult.status,
    "budget_exceeded"
  );

  assert.equal(
    budgetResult.draft,
    null
  );

  pass(
    "Required budget blocks unsuitable offer"
  );

  // Required transmission.

  const automaticContext =
    updateRentalField(
      empty,

      "transmission",

      "automatic",

      {
        strength: "required",
      }
    );

  const transmissionResult =
    await configureRental({
      context: automaticContext,
      offer,
    });

  assert.equal(
    transmissionResult.status,
    "no_match"
  );

  assert.equal(
    transmissionResult.draft,
    null
  );

  pass(
    "Required transmission preserved"
  );

  console.log(
    `\n${passed}/10 rental configuration tests passed.`
  );

  console.log(
    "No live booking was created or confirmed."
  );
}

main().catch((error) => {
  console.error(
    "Rental configuration tests failed:",
    error
  );

  process.exitCode = 1;
});