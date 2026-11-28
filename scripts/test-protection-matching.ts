import assert from "node:assert/strict";

import { loadEnvConfig } from "@next/env";

import type {
  RentalContext,
} from "../src/types/rental";

import type {
  ProtectionOptions,
} from "../src/types/protection";

async function main() {
  console.log("Starting protection matching tests...");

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
    normalizeProtectionOptions,
    getSixtProtectionPackages,
  } = await import(
    "../src/features/sixt/protection"
  );

  const {
    matchProtectionOptions,
  } = await import(
    "../src/features/reality-check/protection-matching"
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

  const fixture = {
    booking_id: "test-booking",

    total_price: "72.94 EUR",

    currency: "EUR",

    next_step: "ConfigureAddOns",

    packages: [
      {
        id: "999999",

        name: "No extra protection",

        features: [],

        price: 0,

        price_label: "0.00 EUR / day",

        deductible_text:
          "Deductible: up to full vehicle value",

        is_selected: false,

        icon_id: "NoProtection",
      },

      {
        id: "1001616",

        name: "Basic Protection",

        features: [
          "Collision damages, scratches, bumps & theft",
        ],

        price: 6.19,

        price_label: "6.19 EUR / day",

        deductible_text:
          "Deductible: up to €1,100.00",

        is_selected: false,

        stars: 1,

        icon_id: "LightProtection",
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

        icon_id: "MediumProtection",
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

        price: 21.4,

        price_label: "21.40 EUR / day",

        deductible_text: "No deductible",

        is_selected: false,

        stars: 3,

        icon_id: "FullProtection",
      },
    ],
  };

  const options =
    normalizeProtectionOptions(fixture);

  const empty = createEmptyContext();

  let passedTests = 0;

  function test(
    name: string,
    operation: () => void
  ) {
    operation();

    passedTests += 1;

    console.log(`PASS: ${name}`);
  }

  function withZeroDeductible(
    context: RentalContext = empty
  ) {
    return updateRentalField(
      context,
      "maximumDeductible",
      {
        amount: 0,
        currency: null,
      },
      {
        strength: "required",
      }
    );
  }

  function withCoverage(
    context: RentalContext,
    coverage:
      | "collision_and_theft"
      | "tire_and_glass"
      | "interior_damage"
      | "roadside_assistance",
    strength:
      | "required"
      | "preferred"
  ) {
    return applyConversationUpdates(
      context,

      ConversationResultSchema.parse({
        message: "Test",

        updates: {
          protectionCoverageUpdates: [
            {
              coverage,
              strength,
            },
          ],
        },

        strengths: {},

        additionalPreferences: [],
      })
    ).context;
  }

  console.log(
    "\n=== PROTECTION MATCHING TESTS ===\n"
  );

  test("Unknown preferences do not force a package", () => {
    const result =
      matchProtectionOptions(
        empty,
        options,
        3
      );

    assert.equal(
      result.status,
      "needs_review"
    );

    assert.equal(
      result.recommended,
      null
    );
  });

  test("Zero deductible recommends Smart Protection", () => {
    const result =
      matchProtectionOptions(
        withZeroDeductible(),
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1005197"
    );
  });

  test("Zero deductible rejects Basic and No extra protection", () => {
    const result =
      matchProtectionOptions(
        withZeroDeductible(),
        options,
        3
      );

    assert.equal(
      result.rejected.length,
      2
    );
  });

  test("Required windshield protection recommends Smart", () => {
    const context = withCoverage(
      empty,
      "tire_and_glass",
      "required"
    );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1005197"
    );
  });

  test("Required roadside assistance recommends All Inclusive", () => {
    const context = withCoverage(
      empty,
      "roadside_assistance",
      "required"
    );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1004532"
    );
  });

  test("Required interior protection recommends All Inclusive", () => {
    const context = withCoverage(
      empty,
      "interior_damage",
      "required"
    );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1004532"
    );
  });

  test("Preferred roadside assistance influences recommendation", () => {
    const context = withCoverage(
      withZeroDeductible(),
      "roadside_assistance",
      "preferred"
    );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1004532"
    );
  });

  test("Cheapest preference avoids optional protection upgrades", () => {
    let context = withCoverage(
      withZeroDeductible(),
      "roadside_assistance",
      "preferred"
    );

    context = updateRentalField(
      context,
      "pricePriority",
      "cheapest",
      {
        strength: "preferred",
      }
    );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1005197"
    );
  });

  test("Explicit no extra protection is respected", () => {
    const context =
      updateRentalField(
        empty,
        "protectionPreference",
        "none",
        {
          strength: "required",
        }
      );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "999999"
    );
  });

  test("Conflicting requirements produce no match", () => {
    const context =
      updateRentalField(
        withZeroDeductible(),
        "protectionPreference",
        "none",
        {
          strength: "required",
        }
      );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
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

  test("External insurance does not override zero deductible", () => {
    const context =
      updateRentalField(
        withZeroDeductible(),
        "externalInsurance",
        true
      );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1005197"
    );

    assert.ok(
      result.recommended?.reasons.some(
        (reason) =>
          reason.code ===
            "external_insurance_unverified"
      )
    );
  });

  test("Maximum deductible of 500 EUR rejects Basic", () => {
    const context =
      updateRentalField(
        empty,
        "maximumDeductible",
        {
          amount: 500,
          currency: "EUR",
        },
        {
          strength: "required",
        }
      );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.ok(
      result.rejected.some(
        (candidate) =>
          candidate.package.id === "1001616"
      )
    );

    assert.equal(
      result.recommended?.package.id,
      "1005197"
    );
  });

  test("Low risk tolerance favors lower deductible exposure", () => {
    const context =
      updateRentalField(
        empty,
        "riskTolerance",
        "low"
      );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1005197"
    );
  });

  test("Comprehensive preference avoids unnecessary upgrades", () => {
    const context =
      updateRentalField(
        empty,
        "protectionPreference",
        "comprehensive",
        {
          strength: "preferred",
        }
      );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1005197"
    );
  });

  test("Estimated total includes protection cost", () => {
    const result =
      matchProtectionOptions(
        withZeroDeductible(),
        options,
        3
      );

    assert.equal(
      result.recommended?.estimatedBookingTotal?.amount,
      111.94
    );
  });

  test("Required budget rejects expensive packages", () => {
    const context =
      updateRentalField(
        withZeroDeductible(),
        "budget",
        {
          amount: 120,
          currency: "EUR",
        },
        {
          strength: "required",
        }
      );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1005197"
    );

    assert.ok(
      result.rejected.some(
        (candidate) =>
          candidate.package.id === "1004532"
      )
    );
  });

  test("Impossible budget produces no match", () => {
    const context =
      updateRentalField(
        withZeroDeductible(),
        "budget",
        {
          amount: 100,
          currency: "EUR",
        },
        {
          strength: "required",
        }
      );

    const result =
      matchProtectionOptions(
        context,
        options,
        3
      );

    assert.equal(
      result.status,
      "no_match"
    );
  });

  test("Unknown billable days do not invent a total", () => {
    const result =
      matchProtectionOptions(
        withZeroDeductible(),
        options
      );

    assert.equal(
      result.recommended?.estimatedBookingTotal,
      null
    );
  });

  test("Unverified required budget needs review", () => {
    const context =
      updateRentalField(
        withZeroDeductible(),
        "budget",
        {
          amount: 300,
          currency: "EUR",
        },
        {
          strength: "required",
        }
      );

    const result =
      matchProtectionOptions(
        context,
        options
      );

    assert.equal(
      result.status,
      "needs_review"
    );
  });

  test("Unknown deductible is not treated as zero", () => {
    const unknownOptions: ProtectionOptions = {
      ...options,

      packages: options.packages
        .filter(
          (item) =>
            item.id === "1005197"
        )
        .map((item) => ({
          ...item,

          deductible: {
            type: "unknown" as const,

            amount: null,
          },
        })),
    };

    const result =
      matchProtectionOptions(
        withZeroDeductible(),
        unknownOptions,
        3
      );

    assert.equal(
      result.status,
      "needs_review"
    );

    assert.equal(
      result.recommended,
      null
    );
  });

  test("Existing selection is preserved without protection intent", () => {
    const selectedOptions: ProtectionOptions = {
      ...options,

      selectedPackageId: "1001616",

      packages: options.packages.map(
        (item) => ({
          ...item,

          isSelected:
            item.id === "1001616",
        })
      ),
    };

    const result =
      matchProtectionOptions(
        empty,
        selectedOptions,
        3
      );

    assert.equal(
      result.recommended?.package.id,
      "1001616"
    );
  });

  test("Replacing protection subtracts previous protection cost", () => {
    const selectedOptions: ProtectionOptions = {
      ...options,

      currentTotalPrice: {
        amount: 91.51,

        currency: "EUR",
      },

      selectedPackageId: "1001616",

      packages: options.packages.map(
        (item) => ({
          ...item,

          isSelected:
            item.id === "1001616",
        })
      ),
    };

    const result =
      matchProtectionOptions(
        withZeroDeductible(),
        selectedOptions,
        3
      );

    assert.equal(
      result.recommended?.estimatedBookingTotal?.amount,
      111.94
    );
  });

  console.log(
    `\n${passedTests}/22 protection matching tests passed.`
  );

  // ========================================
  // OPTIONAL LIVE SIXT TEST
  // ========================================

  const bookingId = process.argv[2];

  if (!bookingId) {
    return;
  }

  console.log(
    "\n=== LIVE PROTECTION MATCHING ===\n"
  );

  const liveOptions =
    await getSixtProtectionPackages({
      bookingId,

      currency: "EUR",

      language: "en",
    });

  const liveContext = withCoverage(
    withZeroDeductible(),
    "tire_and_glass",
    "required"
  );

  const liveResult =
    matchProtectionOptions(
      liveContext,
      liveOptions
    );

  console.log(
    JSON.stringify(
      liveResult,
      null,
      2
    )
  );

  console.log(
    "\nLive protection matching completed."
  );

  console.log(
    "No booking configuration was changed."
  );
}

main().catch((error) => {
  console.error(
    "\nProtection matching test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});