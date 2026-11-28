import assert from "node:assert/strict";

import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const {
    normalizeProtectionOptions,

    getSixtProtectionPackages,
  } = await import(
    "../src/features/sixt/protection"
  );

  const raw = {
    booking_id: "test-booking",

    total_price: "72.94 EUR",

    currency: "EUR",

    packages: [
      {
        id: "999999",

        name: "No extra protection",

        price: 0,

        price_label: "0.00 EUR / day",

        deductible_text:
          "Deductible: up to full vehicle value",

        is_selected: false,
      },

      {
        id: "1001616",

        name: "Basic Protection",

        features: [
          "Collision damages, scratches, bumps & theft",
        ],

        price: 6.190000057220459,

        price_label: "6.19 EUR / day",

        deductible_text:
          "Deductible: up to €1,100.00",

        is_selected: false,

        stars: 1,
      },

      {
        id: "1005197",

        name: "Smart Protection",

        features: [
          "Collision damages, scratches, bumps & theft",

          "Tire, windshield & windows",
        ],

        price: 13,

        price_label: "13.00 EUR / day",

        deductible_text: "No deductible",

        is_selected: false,

        stars: 2,
      },

      {
        id: "1004532",

        name: "All Inclusive Protection",

        features: [
          "Collision damages, scratches, bumps & theft",

          "Tire, windshield & windows",

          "Interior damage (e.g. spills)",

          "Roadside help for common mobility issues (e.g. loss of keys)",
        ],

        price: 21.399999618530273,

        price_label: "21.40 EUR / day",

        deductible_text: "No deductible",

        is_selected: false,

        stars: 3,
      },
    ],

    next_step: "ConfigureAddOns",
  };

  function test(
    name: string,
    operation: () => void
  ) {
    operation();

    console.log(`PASS: ${name}`);
  }

  console.log(
    "\n=== PROTECTION NORMALIZATION TESTS ===\n"
  );

  const options =
    normalizeProtectionOptions(raw);

  const noProtection = options.packages.find(
    (item) => item.id === "999999"
  );

  const basic = options.packages.find(
    (item) => item.id === "1001616"
  );

  const smart = options.packages.find(
    (item) => item.id === "1005197"
  );

  const allInclusive = options.packages.find(
    (item) => item.id === "1004532"
  );

  // ========================================
  // TEST 1: PACKAGE DISCOVERY
  // ========================================

  test("All protection packages normalized", () => {
    assert.equal(
      options.packages.length,
      4
    );

    assert.equal(
      options.bookingId,
      "test-booking"
    );
  });

  // ========================================
  // TEST 2: CURRENT BOOKING TOTAL
  // ========================================

  test("Booking total normalized", () => {
    assert.deepEqual(
      options.currentTotalPrice,
      {
        amount: 72.94,

        currency: "EUR",
      }
    );
  });

  // ========================================
  // TEST 3: NO SELECTED PACKAGE
  // ========================================

  test("No selected package remains null", () => {
    assert.equal(
      options.selectedPackageId,
      null
    );
  });

  // ========================================
  // TEST 4: FULL VEHICLE VALUE
  // ========================================

  test("No extra protection retains full vehicle liability", () => {
    assert.equal(
      noProtection?.deductible.type,
      "full_vehicle_value"
    );

    assert.equal(
      noProtection?.deductible.amount,
      null
    );

    assert.equal(
      noProtection?.dailyPrice?.amount,
      0
    );
  });

  // ========================================
  // TEST 5: BASIC PROTECTION
  // ========================================

  test("Basic deductible normalized correctly", () => {
    assert.equal(
      basic?.deductible.type,
      "fixed"
    );

    assert.deepEqual(
      basic?.deductible.amount,
      {
        amount: 1100,

        currency: "EUR",
      }
    );
  });

  // ========================================
  // TEST 6: FLOATING POINT NORMALIZATION
  // ========================================

  test("Floating point prices normalized", () => {
    assert.equal(
      basic?.dailyPrice?.amount,
      6.19
    );

    assert.equal(
      allInclusive?.dailyPrice?.amount,
      21.4
    );
  });

  // ========================================
  // TEST 7: ZERO DEDUCTIBLE
  // ========================================

  test("Zero deductible recognized", () => {
    assert.equal(
      smart?.deductible.type,
      "none"
    );

    assert.equal(
      smart?.deductible.amount?.amount,
      0
    );
  });

  // ========================================
  // TEST 8: SMART COVERAGE
  // ========================================

  test("Smart coverage normalized", () => {
    assert.deepEqual(
      smart?.coverage,
      [
        "collision_and_theft",

        "tire_and_glass",
      ]
    );
  });

  // ========================================
  // TEST 9: ALL INCLUSIVE COVERAGE
  // ========================================

  test("All inclusive coverage normalized", () => {
    assert.deepEqual(
      allInclusive?.coverage,
      [
        "collision_and_theft",

        "tire_and_glass",

        "interior_damage",

        "roadside_assistance",
      ]
    );
  });

  // ========================================
  // TEST 10: UNKNOWN DEDUCTIBLE
  // ========================================

  test("Unknown deductible is not guessed", () => {
    const result =
      normalizeProtectionOptions({
        ...raw,

        packages: [
          {
            ...raw.packages[1],

            deductible_text:
              "Special deductible conditions",
          },
        ],
      });

    assert.equal(
      result.packages[0]?.deductible.type,
      "unknown"
    );

    assert.equal(
      result.packages[0]?.deductible.amount,
      null
    );
  });

  // ========================================
  // TEST 11: PRICE MISMATCH
  // ========================================

  test("Inconsistent daily price remains unknown", () => {
    const result =
      normalizeProtectionOptions({
        ...raw,

        packages: [
          {
            ...raw.packages[1],

            price: 99,
          },
        ],
      });

    assert.equal(
      result.packages[0]?.dailyPrice,
      null
    );
  });

  // ========================================
  // TEST 12: DUPLICATE PACKAGE IDS
  // ========================================

  test("Duplicate package IDs rejected", () => {
    assert.throws(() =>
      normalizeProtectionOptions({
        ...raw,

        packages: [
          raw.packages[0],

          raw.packages[0],
        ],
      })
    );
  });

  // ========================================
  // TEST 13: MULTIPLE SELECTED PACKAGES
  // ========================================

  test("Multiple selected packages rejected", () => {
    assert.throws(() =>
      normalizeProtectionOptions({
        ...raw,

        packages: raw.packages.map(
          (item) => ({
            ...item,

            is_selected: true,
          })
        ),
      })
    );
  });

  // ========================================
  // TEST 14: SELECTED PACKAGE
  // ========================================

  test("Selected package identity preserved", () => {
    const result =
      normalizeProtectionOptions({
        ...raw,

        packages: raw.packages.map(
          (item) => ({
            ...item,

            is_selected:
              item.id === "1005197",
          })
        ),
      });

    assert.equal(
      result.selectedPackageId,
      "1005197"
    );
  });

  // ========================================
  // TEST 15: UNKNOWN COVERAGE
  // ========================================

  test("Unknown coverage is preserved without guessing", () => {
    const result =
      normalizeProtectionOptions({
        ...raw,

        packages: [
          {
            ...raw.packages[1],

            features: [
              "Special protection benefit",
            ],
          },
        ],
      });

    assert.deepEqual(
      result.packages[0]?.coverage,
      []
    );

    assert.deepEqual(
      result.packages[0]?.features,
      [
        "Special protection benefit",
      ]
    );
  });

  // ========================================
  // TEST 16: NEXT WORKFLOW STEP
  // ========================================

  test("Next workflow step preserved", () => {
    assert.equal(
      options.nextStep,
      "ConfigureAddOns"
    );
  });

  console.log(
    "\nAll protection normalization tests passed."
  );

  // ========================================
  // OPTIONAL LIVE SIXT TEST
  // ========================================

  const bookingId = process.argv[2];

  if (!bookingId) {
    console.log(
      "\nNo booking ID provided. Skipping live SIXT test."
    );

    return;
  }

  console.log(
    "\n=== LIVE SIXT PROTECTION TEST ===\n"
  );

  const liveOptions =
    await getSixtProtectionPackages({
      bookingId,

      currency: "EUR",

      language: "en",
    });

  assert.equal(
    liveOptions.bookingId,
    bookingId
  );

  assert.ok(
    liveOptions.packages.length > 0
  );

  console.log(
    JSON.stringify(liveOptions, null, 2)
  );

  console.table(
    liveOptions.packages.map(
      (item) => ({
        id: item.id,

        name: item.name,

        dailyPrice:
          item.dailyPrice?.amount ??
          "Unknown",

        deductible:
          item.deductible.type,

        deductibleAmount:
          item.deductible.amount?.amount ??
          "Not fixed",

        coverage:
          item.coverage.length,

        selected:
          item.isSelected,
      })
    )
  );

  console.log(
    "\nLive protection test passed."
  );

  console.log(
    "No protection package has been configured."
  );
}

main().catch((error) => {
  console.error(
    "\nProtection test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});