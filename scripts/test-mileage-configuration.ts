import assert from "node:assert/strict";

import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const {
    withSixtClient,
    callSixtTool,
  } = await import(
    "../src/features/sixt/client"
  );

  const {
    normalizeMileageOptions,
  } = await import(
    "../src/features/sixt/mileage"
  );

  const bookingId = process.argv[2];
  const planId = process.argv[3];

  if (!bookingId || !planId) {
    throw new Error(
      "Please provide a booking ID and mileage plan ID."
    );
  }

  console.log(
    "\n=== MILEAGE CONFIGURATION TEST ===\n"
  );

  console.log(`Booking ID: ${bookingId}`);
  console.log(`Target plan: ${planId}`);

  await withSixtClient(async (client) => {
    // ========================================
    // STEP 1: GET CURRENT MILEAGE OPTIONS
    // ========================================

    console.log(
      "\nSTEP 1: Getting current mileage options..."
    );

    const beforeResponse = await callSixtTool(
      client,
      "GetMileagePlans",
      {
        booking_id: bookingId,
        currency: "EUR",
        language: "en",
      }
    );

    const before = normalizeMileageOptions(
      beforeResponse.structuredContent
    );

    assert.equal(
      before.bookingId,
      bookingId
    );

    console.log(
      "\n=== BEFORE CONFIGURATION ===\n"
    );

    console.log(
      JSON.stringify(before, null, 2)
    );

    const targetPlan = before.plans.find(
      (plan) => plan.id === planId
    );

    assert.ok(
      targetPlan,
      "Requested mileage plan does not exist."
    );

    if (targetPlan.isSelected) {
      console.log(
        "\nTarget mileage plan is already selected."
      );

      console.log(
        "No configuration request was necessary."
      );

      return;
    }

    // ========================================
    // STEP 2: CONFIGURE MILEAGE PLAN
    // ========================================

    console.log(
      "\nSTEP 2: Configuring mileage plan..."
    );

    console.log(
      `Selected target: ${targetPlan.title}`
    );

    const configurationResponse =
      await callSixtTool(
        client,
        "ConfigureMileagePlan",
        {
          booking_id: bookingId,

          plan_number: planId,

          currency: "EUR",

          language: "en",
        }
      );

    console.log(
      "\n=== RAW CONFIGURATION RESPONSE ===\n"
    );

    console.log(
      JSON.stringify(
        configurationResponse,
        null,
        2
      )
    );

    console.log(
      "\n=== STRUCTURED CONFIGURATION RESPONSE ===\n"
    );

    console.log(
      JSON.stringify(
        configurationResponse.structuredContent,
        null,
        2
      )
    );

    // ========================================
    // STEP 3: VERIFY CONFIGURATION
    // ========================================

    console.log(
      "\nSTEP 3: Verifying selected mileage plan..."
    );

    const afterResponse = await callSixtTool(
      client,
      "GetMileagePlans",
      {
        booking_id: bookingId,

        currency: "EUR",

        language: "en",
      }
    );

    const after = normalizeMileageOptions(
      afterResponse.structuredContent
    );

    console.log(
      "\n=== AFTER CONFIGURATION ===\n"
    );

    console.log(
      JSON.stringify(after, null, 2)
    );

    assert.equal(
      after.bookingId,
      bookingId
    );

    assert.equal(
      after.selectedPlanId,
      planId,
      "Mileage configuration was not applied."
    );

    assert.equal(
      before.currentTotalPrice.currency,
      after.currentTotalPrice.currency
    );

    const priceDifference =
      after.currentTotalPrice.amount -
      before.currentTotalPrice.amount;

    // ========================================
    // STEP 4: PRICE COMPARISON
    // ========================================

    console.log(
      "\n=== PRICE COMPARISON ===\n"
    );

    console.table([
      {
        stage: "Before",

        selectedPlan: before.selectedPlanId,

        total: before.currentTotalPrice.amount,

        currency: before.currency,
      },
      {
        stage: "After",

        selectedPlan: after.selectedPlanId,

        total: after.currentTotalPrice.amount,

        currency: after.currency,
      },
    ]);

    console.log(
      `Price difference: ${priceDifference.toFixed(2)} EUR`
    );

    console.log(
      "\nMileage configuration verified successfully."
    );

    console.log(
      "No reservation has been confirmed."
    );

    console.log(
      "\nAll mileage configuration tests passed."
    );
  });
}

main().catch((error) => {
  console.error(
    "\nMileage configuration test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});