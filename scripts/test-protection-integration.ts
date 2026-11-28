import assert from "node:assert/strict";

import {
  loadEnvConfig,
} from "@next/env";

async function main() {
  console.log(
    "Starting protection integration tests..."
  );

  loadEnvConfig(process.cwd());

  const bookingId =
    process.argv[2];

  const billableDays =
    process.argv[3] !== undefined
      ? Number(process.argv[3])
      : null;

  if (!bookingId) {
    throw new Error(
      "Please provide a booking ID."
    );
  }

  if (
    billableDays !== null &&
    (
      !Number.isInteger(billableDays) ||
      billableDays <= 0
    )
  ) {
    throw new Error(
      "Billable days must be a positive integer."
    );
  }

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
    ConversationResultSchema,
  } = await import(
    "../src/types/conversation"
  );

  const {
    applyConversationUpdates,
  } = await import(
    "../src/features/intelligence/conversation-state"
  );

  const {
    integrateSixtProtection,
  } = await import(
    "../src/features/reality-check/protection-integration"
  );

  const {
    getSixtProtectionPackages,
  } = await import(
    "../src/features/sixt/protection"
  );

  const empty =
    createEmptyContext();

  // ========================================
  // TEST A — CONFLICTING REQUIREMENTS
  // ========================================

  console.log(
    "\n=== TEST A: CONFLICTING REQUIREMENTS ===\n"
  );

  const before =
    await getSixtProtectionPackages({
      bookingId,

      currency: "EUR",

      language: "en",
    });

  let conflictingContext =
    updateRentalField(
      empty,

      "maximumDeductible",

      {
        amount: 0,

        currency: null,
      },

      {
        strength: "required",
      }
    );

  conflictingContext =
    updateRentalField(
      conflictingContext,

      "protectionPreference",

      "none",

      {
        strength: "required",
      }
    );

  const conflict =
    await integrateSixtProtection({
      bookingId,

      context:
        conflictingContext,

      currency: "EUR",

      language: "en",

      billableDays,
    });

  assert.equal(
    conflict.status,

    "no_match"
  );

  assert.equal(
    conflict.configuration,

    null
  );

  assert.equal(
    conflict.canContinue,

    false
  );

  const afterConflict =
    await getSixtProtectionPackages({
      bookingId,

      currency: "EUR",

      language: "en",
    });

  assert.equal(
    afterConflict.selectedPackageId,

    before.selectedPackageId
  );

  console.log(
    "PASS: Conflicting requirements do not change the booking"
  );

  // ========================================
  // TEST B — PERSONALIZED PROTECTION
  // ========================================

  console.log(
    "\n=== TEST B: PERSONALIZED PROTECTION ===\n"
  );

  let context =
    updateRentalField(
      empty,

      "maximumDeductible",

      {
        amount: 0,

        currency: null,
      },

      {
        strength: "required",
      }
    );

  context =
    applyConversationUpdates(
      context,

      ConversationResultSchema.parse({
        message: "Test protection integration",

        updates: {
          protectionCoverageUpdates: [
            {
              coverage:
                "tire_and_glass",

              strength:
                "required",
            },
          ],
        },

        strengths: {},

        additionalPreferences: [],
      })
    ).context;

  const result =
    await integrateSixtProtection({
      bookingId,

      context,

      currency: "EUR",

      language: "en",

      billableDays,
    });

  console.log(
    JSON.stringify(
      result,

      null,

      2
    )
  );

  assert.ok(
    result.status === "configured" ||
    result.status === "already_selected"
  );

  assert.equal(
    result.bookingId,

    bookingId
  );

  assert.equal(
    result.contextId,

    context.id
  );

  assert.equal(
    result.revision,

    context.revision
  );

  assert.ok(
    result.configuration
  );

  assert.equal(
    result.configuration.selectedPackage
      .deductible.type,

    "none"
  );

  assert.ok(
    result.configuration.selectedPackage
      .coverage.includes(
        "tire_and_glass"
      )
  );

  assert.equal(
    result.actualTotal.amount,

    result.options.currentTotalPrice.amount
  );

  console.log(
    "PASS: Personalized protection configured"
  );

  console.log(
    "PASS: Required zero deductible preserved"
  );

  console.log(
    "PASS: Required tire and glass protection preserved"
  );

  console.log(
    "PASS: Actual provider price verified"
  );

  // ========================================
  // TEST C — REPEATED INTEGRATION
  // ========================================

  console.log(
    "\n=== TEST C: REPEATED INTEGRATION ===\n"
  );

  const repeated =
    await integrateSixtProtection({
      bookingId,

      context,

      currency: "EUR",

      language: "en",

      billableDays,
    });

  assert.equal(
    repeated.status,

    "already_selected"
  );

  assert.equal(
    repeated.configuration?.priceDifference,

    0
  );

  assert.equal(
    repeated.actualTotal.amount,

    result.actualTotal.amount
  );

  console.log(
    "PASS: Repeated integration preserves protection"
  );

  console.log(
    "PASS: Repeated integration preserves total price"
  );

  // ========================================
  // TEST D — IMPOSSIBLE REQUIRED BUDGET
  // ========================================

  console.log(
    "\n=== TEST D: REQUIRED BUDGET ===\n"
  );

  const budgetContext =
    updateRentalField(
      context,

      "budget",

      {
        amount: 1,

        currency: "EUR",
      },

      {
        strength: "required",
      }
    );

  const budgetResult =
    await integrateSixtProtection({
      bookingId,

      context:
        budgetContext,

      currency: "EUR",

      language: "en",

      billableDays,
    });

  assert.equal(
    budgetResult.canContinue,

    false
  );

  assert.ok(
    budgetResult.status === "no_match" ||
    budgetResult.status === "needs_review" ||
    budgetResult.status === "budget_exceeded"
  );

  console.log(
    "PASS: Impossible required budget blocks continuation"
  );

  // ========================================
  // FINAL SUMMARY
  // ========================================

  console.log(
    "\n=== PROTECTION INTEGRATION SUMMARY ===\n"
  );

  console.log(
    "Booking ID:",

    bookingId
  );

  console.log(
    "Selected protection:",

    result.configuration.selectedPackage.name
  );

  console.log(
    "Actual total:",

    result.actualTotal
  );

  console.log(
    "Next step:",

    result.nextStep
  );

  console.log(
    "Can continue:",

    result.canContinue
  );

  console.log(
    "\nAll protection integration tests passed."
  );

  console.log(
    "No final reservation was confirmed."
  );
}

main().catch((error) => {
  console.error(
    "\nProtection integration test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});