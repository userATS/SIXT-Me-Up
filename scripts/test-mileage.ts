import assert from "node:assert/strict";

import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const {
    getSixtMileagePlans,
    normalizeMileageOptions,
  } = await import(
    "../src/features/sixt/mileage"
  );

  console.log(
    "\n=== MILEAGE NORMALIZATION TEST ===\n"
  );

  const fixture = {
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
  };

  const normalized =
    normalizeMileageOptions(fixture);

  assert.equal(
    normalized.plans.length,
    2
  );

  assert.equal(
    normalized.selectedPlanId,
    "1"
  );

  assert.equal(
    normalized.currentTotalPrice.amount,
    69.97
  );

  const limited = normalized.plans[0];

  assert.equal(
    limited.includedKilometers,
    1200
  );

  assert.equal(
    limited.unlimited,
    false
  );

  assert.equal(
    limited.extraKilometerPrice?.amount,
    0.36
  );

  assert.equal(
    limited.packagePrice,
    null
  );

  const unlimited = normalized.plans[1];

  assert.equal(
    unlimited.unlimited,
    true
  );

  assert.equal(
    unlimited.includedKilometers,
    null
  );

  assert.equal(
    unlimited.packagePrice?.amount,
    2.37
  );

  assert.equal(
    unlimited.packagePrice?.currency,
    "EUR"
  );

  console.log(
    "PASS: Mileage normalization"
  );

  console.log(
    "PASS: Included kilometers"
  );

  console.log(
    "PASS: Unlimited mileage"
  );

  console.log(
    "PASS: Additional kilometer price"
  );

  console.log(
    "PASS: Package price"
  );

  console.log(
    "PASS: Unknown price remains unknown"
  );

  const bookingId = process.argv[2];

  if (!bookingId) {
    console.log(
      "\nNo booking ID provided."
    );

    console.log(
      "Live integration test skipped."
    );

    return;
  }

  console.log(
    "\n=== LIVE SIXT MILEAGE TEST ===\n"
  );

  const options = await getSixtMileagePlans({
    bookingId,

    currency: "EUR",

    language: "en",
  });

  assert.equal(
    options.bookingId,
    bookingId
  );

  assert.ok(
    options.plans.length > 0
  );

  console.log(
    JSON.stringify(options, null, 2)
  );

  console.table(
    options.plans.map((plan) => ({
      id: plan.id,

      title: plan.title,

      kilometers: plan.unlimited
        ? "Unlimited"
        : plan.includedKilometers ?? "Unknown",

      packagePrice:
        plan.packagePrice?.amount ?? "Unknown",

      extraPerKm:
        plan.extraKilometerPrice?.amount ?? "N/A",

      selected: plan.isSelected,
    }))
  );

  console.log(
    "\nAll mileage tests passed."
  );
}

main().catch((error) => {
  console.error(
    "\nMileage test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});