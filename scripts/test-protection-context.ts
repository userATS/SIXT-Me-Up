import assert from "node:assert/strict";

import {
  loadEnvConfig,
} from "@next/env";

import type {
  ConversationUpdates,
  ConversationStrengths,
} from "../src/types/conversation";

import type {
  RentalContext,
} from "../src/types/rental";

async function main() {
  loadEnvConfig(process.cwd());

  const {
    createEmptyContext,
  } = await import(
    "../src/features/intelligence/context"
  );

  const {
    applyConversationUpdates,
  } = await import(
    "../src/features/intelligence/conversation-state"
  );

  const {
    ConversationResultSchema,
  } = await import(
    "../src/types/conversation"
  );

  const {
    RentalContextSchema,
  } = await import(
    "../src/types/rental"
  );

  function apply(
    context: RentalContext,

    updates: ConversationUpdates,

    strengths: ConversationStrengths = {}
  ) {
    const conversation =
      ConversationResultSchema.parse({
        message: "Test conversation",

        updates,

        strengths,

        additionalPreferences: [],
      });

    return applyConversationUpdates(
      context,
      conversation
    );
  }

  function test(
    name: string,

    operation: () => void
  ) {
    operation();

    console.log(`PASS: ${name}`);
  }

  const empty = createEmptyContext();

  console.log(
    "\n=== PROTECTION CONTEXT TESTS ===\n"
  );

  test("Protection fields initialize as unknown", () => {
    assert.equal(
      empty.protectionPreference.value,
      null
    );

    assert.equal(
      empty.riskTolerance.value,
      null
    );

    assert.equal(
      empty.maximumDeductible.value,
      null
    );

    assert.equal(
      empty.externalInsurance.value,
      null
    );

    assert.deepEqual(
      empty.protectionCoveragePreferences,
      []
    );
  });

  test("Zero deductible is accepted", () => {
    const result = apply(
      empty,

      {
        maximumDeductible: {
          amount: 0,
          currency: null,
        },
      },

      {
        maximumDeductible: "required",
      }
    );

    assert.equal(
      result.context.maximumDeductible.value?.amount,
      0
    );

    assert.equal(
      result.context.maximumDeductible.strength,
      "required"
    );
  });

  test("Maximum deductible preserves currency", () => {
    const result = apply(
      empty,

      {
        maximumDeductible: {
          amount: 500,
          currency: "EUR",
        },
      }
    );

    assert.deepEqual(
      result.context.maximumDeductible.value,

      {
        amount: 500,
        currency: "EUR",
      }
    );
  });

  test("Maximum deductible can be withdrawn", () => {
    const first = apply(
      empty,

      {
        maximumDeductible: {
          amount: 500,
          currency: "EUR",
        },
      }
    );

    const second = apply(
      first.context,

      {
        maximumDeductible: null,
      }
    );

    assert.equal(
      second.context.maximumDeductible.value,
      null
    );

    assert.equal(
      second.context.maximumDeductible.status,
      "unknown"
    );
  });

  test("External insurance does not remove protection requirements", () => {
    const first = apply(
      empty,

      {
        protectionPreference: "comprehensive",

        maximumDeductible: {
          amount: 0,
          currency: null,
        },
      }
    );

    const second = apply(
      first.context,

      {
        externalInsurance: true,
      }
    );

    assert.equal(
      second.context.externalInsurance.value,
      true
    );

    assert.equal(
      second.context.protectionPreference.value,
      "comprehensive"
    );

    assert.equal(
      second.context.maximumDeductible.value?.amount,
      0
    );
  });

  test("False external insurance is not treated as unknown", () => {
    const result = apply(
      empty,

      {
        externalInsurance: false,
      }
    );

    assert.equal(
      result.context.externalInsurance.value,
      false
    );

    assert.equal(
      result.context.externalInsurance.status,
      "confirmed"
    );
  });

  test("Risk tolerance is preserved", () => {
    const result = apply(
      empty,

      {
        riskTolerance: "low",
      }
    );

    assert.equal(
      result.context.riskTolerance.value,
      "low"
    );
  });

  test("Independent coverage preferences are added", () => {
    const result = apply(
      empty,

      {
        protectionCoverageUpdates: [
          {
            coverage: "tire_and_glass",

            strength: "required",
          },

          {
            coverage: "roadside_assistance",

            strength: "preferred",
          },
        ],
      }
    );

    assert.equal(
      result.context.protectionCoveragePreferences.length,
      2
    );

    assert.equal(
      result.context.protectionCoveragePreferences[0]?.strength,
      "required"
    );

    assert.equal(
      result.context.protectionCoveragePreferences[1]?.strength,
      "preferred"
    );
  });

  test("Coverage updates preserve unrelated coverage", () => {
    const first = apply(
      empty,

      {
        protectionCoverageUpdates: [
          {
            coverage: "tire_and_glass",

            strength: "required",
          },
        ],
      }
    );

    const second = apply(
      first.context,

      {
        protectionCoverageUpdates: [
          {
            coverage: "interior_damage",

            strength: "preferred",
          },
        ],
      }
    );

    assert.equal(
      second.context.protectionCoveragePreferences.length,
      2
    );

    assert.ok(
      second.context.protectionCoveragePreferences.some(
        (item) =>
          item.coverage === "tire_and_glass" &&
          item.strength === "required"
      )
    );
  });

  test("Coverage strength can be changed without duplication", () => {
    const first = apply(
      empty,

      {
        protectionCoverageUpdates: [
          {
            coverage: "roadside_assistance",

            strength: "preferred",
          },
        ],
      }
    );

    const second = apply(
      first.context,

      {
        protectionCoverageUpdates: [
          {
            coverage: "roadside_assistance",

            strength: "required",
          },
        ],
      }
    );

    assert.equal(
      second.context.protectionCoveragePreferences.length,
      1
    );

    assert.equal(
      second.context.protectionCoveragePreferences[0]?.strength,
      "required"
    );
  });

  test("Removing one coverage preserves the others", () => {
    const first = apply(
      empty,

      {
        protectionCoverageUpdates: [
          {
            coverage: "tire_and_glass",

            strength: "required",
          },

          {
            coverage: "roadside_assistance",

            strength: "preferred",
          },
        ],
      }
    );

    const second = apply(
      first.context,

      {
        protectionCoverageUpdates: [
          {
            coverage: "roadside_assistance",

            strength: null,
          },
        ],
      }
    );

    assert.equal(
      second.context.protectionCoveragePreferences.length,
      1
    );

    assert.equal(
      second.context.protectionCoveragePreferences[0]?.coverage,
      "tire_and_glass"
    );
  });

  test("Flexible package preference preserves deductible", () => {
    const first = apply(
      empty,

      {
        protectionPreference: "comprehensive",

        maximumDeductible: {
          amount: 0,
          currency: null,
        },
      }
    );

    const second = apply(
      first.context,

      {
        protectionPreference: "any",
      }
    );

    assert.equal(
      second.context.protectionPreference.strength,
      "flexible"
    );

    assert.equal(
      second.context.maximumDeductible.value?.amount,
      0
    );
  });

  test("Conflicting requirements are not silently removed", () => {
    const first = apply(
      empty,

      {
        maximumDeductible: {
          amount: 0,
          currency: null,
        },
      }
    );

    const second = apply(
      first.context,

      {
        protectionPreference: "none",
      },

      {
        protectionPreference: "required",
      }
    );

    assert.equal(
      second.context.protectionPreference.value,
      "none"
    );

    assert.equal(
      second.context.maximumDeductible.value?.amount,
      0
    );

    assert.equal(
      second.context.maximumDeductible.strength,
      "required"
    );
  });

  test("Protection updates preserve mileage and vehicle preferences", () => {
    const first = apply(
      empty,

      {
        mileagePreference: "unlimited",

        estimatedDrivingDistance: 1500,

        transmission: "automatic",
      },

      {
        mileagePreference: "required",

        transmission: "required",
      }
    );

    const second = apply(
      first.context,

      {
        protectionPreference: "comprehensive",
      }
    );

    assert.deepEqual(
      second.context.mileagePreference,

      first.context.mileagePreference
    );

    assert.deepEqual(
      second.context.estimatedDrivingDistance,

      first.context.estimatedDrivingDistance
    );

    assert.deepEqual(
      second.context.transmission,

      first.context.transmission
    );
  });

  test("Multiple updates increment revision only once", () => {
    const result = apply(
      empty,

      {
        protectionPreference: "comprehensive",

        riskTolerance: "low",

        externalInsurance: false,

        maximumDeductible: {
          amount: 0,
          currency: null,
        },

        protectionCoverageUpdates: [
          {
            coverage: "tire_and_glass",

            strength: "required",
          },
        ],
      }
    );

    assert.equal(
      result.context.revision,

      empty.revision + 1
    );

    assert.equal(
      result.changed,
      true
    );
  });

  test("Repeated coverage update does not increment revision", () => {
    const updates: ConversationUpdates = {
      protectionCoverageUpdates: [
        {
          coverage: "tire_and_glass",

          strength: "required",
        },
      ],
    };

    const first = apply(
      empty,
      updates
    );

    const second = apply(
      first.context,
      updates
    );

    assert.equal(
      second.context.revision,

      first.context.revision
    );

    assert.equal(
      second.changed,
      false
    );
  });

  test("Negative deductible is rejected", () => {
    assert.throws(() =>
      apply(
        empty,

        {
          maximumDeductible: {
            amount: -100,
            currency: "EUR",
          },
        }
      )
    );
  });

  test("Duplicate coverage updates are rejected", () => {
    assert.throws(() =>
      apply(
        empty,

        {
          protectionCoverageUpdates: [
            {
              coverage: "tire_and_glass",

              strength: "required",
            },

            {
              coverage: "tire_and_glass",

              strength: "preferred",
            },
          ],
        }
      )
    );
  });

  test("Duplicate stored coverage preferences are rejected", () => {
    assert.throws(() =>
      RentalContextSchema.parse({
        ...empty,

        protectionCoveragePreferences: [
          {
            coverage: "tire_and_glass",

            strength: "required",

            source: "conversation",
          },

          {
            coverage: "tire_and_glass",

            strength: "preferred",

            source: "conversation",
          },
        ],
      })
    );
  });

  test("Context identity is preserved", () => {
    const result = apply(
      empty,

      {
        protectionPreference: "basic",
      }
    );

    assert.equal(
      result.context.id,

      empty.id
    );
  });

  console.log(
    "\nAll protection context tests passed."
  );
}

main().catch((error) => {
  console.error(
    "\nProtection context test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});