import assert from "node:assert/strict";

import {
  loadEnvConfig,
} from "@next/env";

async function main() {
  console.log(
    "Starting protection configuration test..."
  );

  loadEnvConfig(process.cwd());

  const bookingId =
    process.argv[2];

  const packageId =
    process.argv[3];

  const expectedAmountArgument =
    process.argv[4];

  if (
    !bookingId ||
    !packageId
  ) {
    throw new Error(
      "Please provide a booking ID and protection package ID."
    );
  }

  const expectedAmount =
    expectedAmountArgument !== undefined
      ? Number(expectedAmountArgument)
      : undefined;

  if (
    expectedAmount !== undefined &&
    (
      !Number.isFinite(expectedAmount) ||
      expectedAmount < 0
    )
  ) {
    throw new Error(
      "Expected total must be a valid non-negative number."
    );
  }

  const {
    getSixtProtectionPackages,
  } = await import(
    "../src/features/sixt/protection"
  );

  const {
    configureSixtProtection,
  } = await import(
    "../src/features/sixt/protection-configuration"
  );

  // ========================================
  // STEP 1 — READ CURRENT STATE
  // ========================================

  console.log(
    "\n=== CURRENT PROTECTION OPTIONS ===\n"
  );

  const before =
    await getSixtProtectionPackages({
      bookingId,

      currency: "EUR",

      language: "en",
    });

  console.log(
    "Booking ID:",
    before.bookingId
  );

  console.log(
    "Current total:",
    before.currentTotalPrice
  );

  console.log(
    "Selected package:",
    before.selectedPackageId
  );

  console.log(
    "\nAvailable packages:"
  );

  for (
    const protection of before.packages
  ) {
    console.log({
      id: protection.id,

      name: protection.name,

      dailyPrice:
        protection.dailyPrice,

      deductible:
        protection.deductible,

      selected:
        protection.isSelected,
    });
  }

  const target =
    before.packages.find(
      (item) =>
        item.id === packageId
    );

  assert.ok(
    target,

    "Requested protection package is unavailable."
  );

  console.log(
    "\nTarget package:",
    target.name
  );

  // ========================================
  // STEP 2 — CONFIGURE PROTECTION
  // ========================================

  console.log(
    "\n=== CONFIGURE PROTECTION ===\n"
  );

  const result =
    await configureSixtProtection({
      bookingId,

      packageId,

      currency: "EUR",

      language: "en",

      expectedTotal:
        expectedAmount !== undefined
          ? {
              amount: expectedAmount,

              currency: "EUR",
            }
          : undefined,
    });

  console.log(
    JSON.stringify(
      result,

      null,

      2
    )
  );

  // ========================================
  // STEP 3 — VERIFY CONFIGURATION
  // ========================================

  console.log(
    "\n=== CONFIGURATION VERIFICATION ===\n"
  );

  assert.equal(
    result.bookingId,

    bookingId
  );

  console.log(
    "PASS: Booking identity preserved"
  );

  assert.equal(
    result.selectedPackage.id,

    packageId
  );

  console.log(
    "PASS: Correct protection package selected"
  );

  assert.equal(
    result.selectedPackage.isSelected,

    true
  );

  console.log(
    "PASS: Selected package verified by SIXT"
  );

  assert.equal(
    result.options.selectedPackageId,

    packageId
  );

  console.log(
    "PASS: Protection options reflect updated selection"
  );

  assert.equal(
    result.actualTotal.currency,

    result.previousTotal.currency
  );

  console.log(
    "PASS: Booking currency preserved"
  );

  assert.equal(
    result.actualTotal.amount,

    result.options.currentTotalPrice.amount
  );

  console.log(
    "PASS: Actual total matches provider response"
  );

  assert.equal(
    result.priceDifference,

    Math.round(
      (
        result.actualTotal.amount -
        result.previousTotal.amount
      ) * 100
    ) / 100
  );

  console.log(
    "PASS: Price difference calculated correctly"
  );

  if (
    expectedAmount !== undefined
  ) {
    const expectedDifference =
      Math.round(
        (
          result.actualTotal.amount -
          expectedAmount
        ) * 100
      ) / 100;

    assert.equal(
      result.estimateDifference,

      expectedDifference
    );

    assert.equal(
      result.priceChangedFromEstimate,

      expectedDifference !== 0
    );

    console.log(
      "PASS: Estimated and actual totals compared correctly"
    );
  } else {
    assert.equal(
      result.expectedTotal,

      null
    );

    assert.equal(
      result.estimateDifference,

      null
    );

    assert.equal(
      result.priceChangedFromEstimate,

      false
    );

    console.log(
      "PASS: Unknown estimated total is not invented"
    );
  }

  // ========================================
  // STEP 4 — REPEAT CONFIGURATION
  // ========================================

  console.log(
    "\n=== REPEATED CONFIGURATION ===\n"
  );

  const repeated =
    await configureSixtProtection({
      bookingId,

      packageId,

      currency: "EUR",

      language: "en",
    });

  assert.equal(
    repeated.status,

    "already_selected"
  );

  console.log(
    "PASS: Existing protection selection is preserved"
  );

  assert.equal(
    repeated.priceDifference,

    0
  );

  console.log(
    "PASS: Repeated configuration has no price difference"
  );

  assert.equal(
    repeated.actualTotal.amount,

    result.actualTotal.amount
  );

  console.log(
    "PASS: Repeated configuration preserves total price"
  );

  // ========================================
  // STEP 5 — INVALID PACKAGE
  // ========================================

  console.log(
    "\n=== INVALID PACKAGE TEST ===\n"
  );

  await assert.rejects(
    () =>
      configureSixtProtection({
        bookingId,

        packageId:
          "invalid-protection-package",

        currency: "EUR",

        language: "en",
      }),

    /not available/
  );

  console.log(
    "PASS: Invalid protection package rejected"
  );

  const finalOptions =
    await getSixtProtectionPackages({
      bookingId,

      currency: "EUR",

      language: "en",
    });

  assert.equal(
    finalOptions.selectedPackageId,

    packageId
  );

  console.log(
    "PASS: Invalid request preserves existing selection"
  );

  // ========================================
  // FINAL SUMMARY
  // ========================================

  console.log(
    "\n=== FINAL SUMMARY ===\n"
  );

  console.log(
    "Booking ID:",
    bookingId
  );

  console.log(
    "Configuration status:",
    result.status
  );

  console.log(
    "Selected protection:",
    result.selectedPackage.name
  );

  console.log(
    "Previous total:",
    result.previousTotal
  );

  console.log(
    "Actual total:",
    result.actualTotal
  );

  console.log(
    "Price difference:",
    result.priceDifference
  );

  console.log(
    "Expected total:",
    result.expectedTotal
  );

  console.log(
    "Estimate difference:",
    result.estimateDifference
  );

  console.log(
    "Next step:",
    result.nextStep
  );

  console.log(
    "\nAll protection configuration tests passed."
  );

  console.log(
    "The draft booking was configured but not confirmed."
  );
}

main().catch((error) => {
  console.error(
    "\nProtection configuration test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});