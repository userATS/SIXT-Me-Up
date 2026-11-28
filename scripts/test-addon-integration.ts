import assert from "node:assert/strict";
import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const {
    normalizeAddOnOptions,
    getSixtAddOns,
  } = await import(
    "../src/features/sixt/addon"
  );

  const {
    matchAddOnOptions,
  } = await import(
    "../src/features/reality-check/addon-matching"
  );

  const {
    integrateSixtAddOns,
  } = await import(
    "../src/features/reality-check/addon-integration"
  );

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

  const fixture = normalizeAddOnOptions({
    booking_id: "test-booking",
    currency: "EUR",
    total_price: "100.00 EUR",

    add_ons: [
      {
        charge_code: "UF",
        name: "Cross-border driving",
        price: 37.46,
        price_label: "37.46 EUR / one-time",
        is_selected: false,
        is_protection: false,
        max_quantity: 1,
      },
      {
        charge_code: "AD",
        name: "Additional driver",
        price: 13.84,
        price_label: "13.84 EUR / day & driver",
        is_selected: false,
        is_protection: false,
        max_quantity: 3,
      },
      {
        charge_code: "TG",
        name: "Tire, windshield & windows",
        price: 6.90,
        price_label: "6.90 EUR / day",
        is_selected: false,
        is_protection: true,
      },
    ],

    next_step: "ConfigureAddOns",
  });

  const context = createEmptyContext();

  assert.equal(fixture.addOns.length, 3);

  console.log("PASS: Add-on normalization");

  const empty = matchAddOnOptions(
    context,
    fixture,
    [],
    3
  );

  assert.equal(empty.changes.length, 0);

  console.log("PASS: No unnecessary extras");

  const crossBorder = matchAddOnOptions(
    context,
    fixture,
    [
      {
        category: "cross_border",
        quantity: 1,
        strength: "required",
        reason: "International road trip",
      },
    ],
    3
  );

  assert.equal(crossBorder.status, "recommended");
  assert.equal(crossBorder.changes[0]?.addOnId, "UF");
  assert.equal(crossBorder.estimatedTotal?.amount, 137.46);

  console.log("PASS: Cross-border matching");

  const driver = matchAddOnOptions(
    context,
    fixture,
    [
      {
        category: "additional_driver",
        quantity: 2,
        strength: "required",
        reason: "Two additional drivers",
      },
    ],
    3
  );

  assert.equal(driver.changes[0]?.quantity, 2);
  assert.equal(driver.estimatedTotal?.amount, 183.04);

  console.log("PASS: Quantity and daily pricing");

  const protection = matchAddOnOptions(
    context,
    fixture,
    [
      {
        category: "protection",
        quantity: 1,
        strength: "required",
        reason: "Glass protection",
      },
    ],
    3
  );

  assert.equal(protection.status, "needs_review");
  assert.equal(protection.changes.length, 0);

  console.log("PASS: Duplicate protection prevented");

  const unavailable = matchAddOnOptions(
    context,
    fixture,
    [
      {
        category: "child_seat",
        quantity: 1,
        strength: "required",
        reason: "Child passenger",
      },
    ],
    3
  );

  assert.equal(unavailable.status, "no_match");

  console.log("PASS: Missing required extra detected");

  const budgetContext = updateRentalField(
    context,
    "budget",
    {
      amount: 120,
      currency: "EUR",
    },
    {
      strength: "required",
    }
  );

  const budget = matchAddOnOptions(
    budgetContext,
    fixture,
    [
      {
        category: "cross_border",
        quantity: 1,
        strength: "required",
        reason: "International road trip",
      },
    ],
    3
  );

  assert.equal(budget.status, "needs_review");
  assert.equal(budget.changes.length, 0);

  console.log("PASS: Required budget preserved");

  const cheapestContext = updateRentalField(
    context,
    "pricePriority",
    "cheapest",
    {
      strength: "preferred",
    }
  );

  const cheapest = matchAddOnOptions(
    cheapestContext,
    fixture,
    [
      {
        category: "additional_driver",
        quantity: 1,
        strength: "preferred",
        reason: "Optional driver",
      },
    ],
    3
  );

  assert.equal(cheapest.changes.length, 0);

  console.log("PASS: Optional extras skipped for cheapest rental");

  console.log("\n8/8 add-on unit tests passed.");

  const bookingId = process.argv[2];

  if (!bookingId) return;

  console.log("\n=== LIVE ADD-ON OPTIONS ===");

  const options = await getSixtAddOns({
    bookingId,
    currency: "EUR",
    language: "en",
  });

  console.log(JSON.stringify(options, null, 2));

  if (!process.argv.includes("--configure")) {
    console.log("Live read completed without modifying booking.");
    return;
  }

  console.log("\n=== LIVE ADD-ON INTEGRATION ===");

  const result = await integrateSixtAddOns({
    bookingId,
    currency: "EUR",
    language: "en",
    context,

    preferences: [
      {
        category: "cross_border",
        quantity: 1,
        strength: "required",
        reason: "International road trip",
      },
    ],
  });

  console.log(JSON.stringify(result, null, 2));

  assert.ok(
    result.status === "configured" ||
    result.status === "already_selected"
  );

  console.log("PASS: Live add-on integration");
  console.log("No final reservation was confirmed.");
}

main().catch((error) => {
  console.error("Add-on integration test failed:");
  console.error(error);
  process.exitCode = 1;
});