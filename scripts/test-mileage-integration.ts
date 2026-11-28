import assert from "node:assert/strict";

import { loadEnvConfig } from "@next/env";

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
    getSixtMileagePlans,
  } = await import(
    "../src/features/sixt/mileage"
  );

  const {
    matchMileagePlans,
  } = await import(
    "../src/features/reality-check/mileage-matching"
  );

  const {
    configureSixtMileagePlan,
  } = await import(
    "../src/features/sixt/mileage-configuration"
  );

  const bookingId = process.argv[2];

  const distanceArgument = process.argv[3];

  if (!bookingId || !distanceArgument) {
    throw new Error(
      "Please provide a booking ID and estimated driving distance."
    );
  }

  const distance = Number(distanceArgument);

  if (
    !Number.isFinite(distance) ||
    distance < 0
  ) {
    throw new Error(
      "Invalid estimated driving distance."
    );
  }

  console.log(
    "\n=== MILEAGE INTEGRATION TEST ===\n"
  );

  console.log(`Booking ID: ${bookingId}`);

  console.log(
    `Estimated driving distance: ${distance} km`
  );

  // ========================================
  // STEP 1: CREATE RENTAL CONTEXT
  // ========================================

  console.log(
    "\nSTEP 1: Creating rental context..."
  );

  const context = updateRentalField(
    createEmptyContext(),

    "estimatedDrivingDistance",

    distance,

    {
      source: "conversation",

      status: "confirmed",

      strength: "unspecified",
    }
  );

  assert.equal(
    context.estimatedDrivingDistance.value,
    distance
  );

  // ========================================
  // STEP 2: DISCOVER MILEAGE OPTIONS
  // ========================================

  console.log(
    "\nSTEP 2: Discovering mileage options..."
  );

  const options = await getSixtMileagePlans({
    bookingId,

    currency: "EUR",

    language: "en",
  });

  assert.ok(
    options.plans.length > 0
  );

  console.table(
    options.plans.map((plan) => ({
      id: plan.id,

      title: plan.title,

      selected: plan.isSelected,

      packagePrice:
        plan.packagePrice?.amount ??
        "Unknown",
    }))
  );

  // ========================================
  // STEP 3: MATCH MILEAGE OPTIONS
  // ========================================

  console.log(
    "\nSTEP 3: Matching mileage options..."
  );

  const matching = matchMileagePlans(
    context,
    options
  );

  console.log(
    JSON.stringify(matching, null, 2)
  );

  assert.equal(
    matching.contextId,
    context.id
  );

  assert.equal(
    matching.bookingId,
    bookingId
  );

  assert.equal(
    matching.status,
    "recommended",
    "Mileage recommendation requires review."
  );

  const recommended = matching.recommended;

  assert.ok(
    recommended,
    "No mileage recommendation available."
  );

  console.log(
    `Recommended plan: ${recommended.plan.title}`
  );

  // ========================================
  // STEP 4: CONFIGURE RECOMMENDED PLAN
  // ========================================

  console.log(
    "\nSTEP 4: Configuring recommended mileage plan..."
  );

  const configuration =
    await configureSixtMileagePlan({
      bookingId,

      planId: recommended.plan.id,

      currency: options.currency,

      language: "en",

      expectedTotal:
        recommended.estimatedBookingTotal ??
        undefined,
    });

  assert.equal(
    configuration.bookingId,
    bookingId
  );

  assert.equal(
    configuration.selectedPlan.id,
    recommended.plan.id
  );

  assert.equal(
    configuration.selectedPlan.isSelected,
    true
  );

  console.log(
    "\n=== CONFIGURATION RESULT ===\n"
  );

  console.log(
    JSON.stringify(configuration, null, 2)
  );

  // ========================================
  // STEP 5: RECONCILE PRICES
  // ========================================

  console.log(
    "\nSTEP 5: Reconciling prices..."
  );

  console.table([
    {
      stage: "Previous total",

      amount:
        configuration.previousTotal.amount,

      currency:
        configuration.previousTotal.currency,
    },
    {
      stage: "Estimated total",

      amount:
        configuration.expectedTotal?.amount ??
        "Unknown",

      currency:
        configuration.expectedTotal?.currency ??
        options.currency,
    },
    {
      stage: "Actual SIXT total",

      amount:
        configuration.actualTotal.amount,

      currency:
        configuration.actualTotal.currency,
    },
  ]);

  console.log(
    `Actual price difference: ${configuration.priceDifference.toFixed(2)} EUR`
  );

  if (configuration.priceChangedFromEstimate) {
    console.log(
      `Price changed from estimate by ${configuration.estimateDifference?.toFixed(2)} EUR.`
    );

    console.log(
      "The actual SIXT total must be used for further budget validation."
    );
  }

  // ========================================
  // STEP 6: VERIFY REPEATED CONFIGURATION
  // ========================================

  console.log(
    "\nSTEP 6: Verifying repeated configuration..."
  );

  const repeated =
    await configureSixtMileagePlan({
      bookingId,

      planId: configuration.selectedPlan.id,

      currency: options.currency,

      language: "en",
    });

  assert.equal(
    repeated.status,
    "already_selected"
  );

  assert.equal(
    repeated.selectedPlan.id,
    configuration.selectedPlan.id
  );

  console.log(
    "PASS: Already selected plan is preserved."
  );

  console.log(
    "\nNo reservation has been confirmed."
  );

  console.log(
    "\nAll mileage integration tests passed."
  );
}

main().catch((error) => {
  console.error(
    "\nMileage integration test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});