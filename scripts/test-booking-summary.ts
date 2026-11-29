import assert from "node:assert/strict";

import {
  loadEnvConfig,
} from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const {
    normalizeBookingSummary,
    getSixtBookingSummary,
  } = await import(
    "../src/features/sixt/booking-summary"
  );

  let passed = 0;

  function pass(message: string) {
    passed++;

    console.log(`PASS: ${message}`);
  }

  const fixture = {
    booking_id: "test-booking",

    currency: "EUR",

    total_price: "149.40 EUR",

    missing_driver_fields: [
      "first_name",
      "last_name",
      "email",
    ],

    terms: [
      {
        consent_id: "rental-terms",

        type: "terms",

        title: "Rental terms",

        confirmation: "required",
      },
      {
        consent_id: "sms-yes",

        type: "text_message_v2",

        confirmation: "optional",
      },
      {
        consent_id: "sms-no",

        type: "no_text_message",

        confirmation: "optional",
      },
    ],

    next_step: "ConfigureDriver",
  };

  const summary =
    normalizeBookingSummary(fixture);

  assert.equal(
    summary.bookingId,
    "test-booking"
  );

  pass("Booking identity preserved");

  assert.equal(
    summary.totalPrice.amount,
    149.4
  );

  assert.equal(
    summary.totalPrice.currency,
    "EUR"
  );

  pass("Final provider price normalized");

  assert.equal(
    summary.agreedTotalPrice,
    "149.40 EUR"
  );

  pass("Exact agreed price string preserved");

  assert.equal(
    summary.missingDriverFields.length,
    3
  );

  assert.equal(
    summary.driverFieldsVerified,
    true
  );

  pass("Missing driver information preserved");

  assert.equal(
    summary.consents.length,
    3
  );

  assert.equal(
    summary.consentsVerified,
    true
  );

  pass("Provider consents preserved");

  assert.ok(
    summary.consents.some(
      (consent) =>
        consent.type === "text_message_v2"
    )
  );

  assert.ok(
    summary.consents.some(
      (consent) =>
        consent.type === "no_text_message"
    )
  );

  pass("SMS consent alternatives preserved");

  assert.equal(
    summary.nextStep,
    "ConfigureDriver"
  );

  pass("Provider workflow step preserved");

  assert.throws(
    () =>
      normalizeBookingSummary({
        ...fixture,

        total_price: "149.40 USD",
      }),

    /currency mismatch/
  );

  pass("Inconsistent currency rejected");

  assert.throws(
    () =>
      normalizeBookingSummary({
        ...fixture,

        total_price: "Unknown",
      }),

    /verify the final booking price/
  );

  pass("Unverifiable total rejected");

  assert.throws(
    () =>
      normalizeBookingSummary({
        ...fixture,

        terms: [
          fixture.terms[0],
          fixture.terms[0],
        ],
      }),

    /Duplicate booking consent/
  );

  pass("Duplicate consent IDs rejected");

  const unknownDriverFields =
    normalizeBookingSummary({
      ...fixture,

      missing_driver_fields: undefined,
    });

  assert.equal(
    unknownDriverFields.driverFieldsVerified,
    false
  );

  pass("Missing driver metadata is not assumed complete");

  const unknownConsents =
    normalizeBookingSummary({
      ...fixture,

      terms: undefined,
    });

  assert.equal(
    unknownConsents.consentsVerified,
    false
  );

  pass("Missing consent metadata is not assumed complete");

  const completeDriver =
    normalizeBookingSummary({
      ...fixture,

      missing_driver_fields: [],
    });

  assert.equal(
    completeDriver.driverFieldsVerified,
    true
  );

  assert.equal(
    completeDriver.missingDriverFields.length,
    0
  );

  pass("Explicitly complete driver information recognized");

  const privateData =
    normalizeBookingSummary({
      ...fixture,

      driver: {
        email: "example@example.com",
      },
    });

  assert.equal(
    "driver" in privateData.providerDetails,
    false
  );

  pass("Unnecessary private driver data excluded");

  console.log(
    `\n${passed}/14 booking summary tests passed.`
  );

  const bookingId =
    process.argv[2];

  if (!bookingId) return;

  console.log(
    "\n=== LIVE BOOKING SUMMARY ===\n"
  );

  const live =
    await getSixtBookingSummary({
      bookingId,

      currency: "EUR",

      language: "en",
    });

  assert.equal(
    live.bookingId,
    bookingId
  );

  console.log(
    JSON.stringify(live, null, 2)
  );

  console.log(
    "\nPASS: Live booking summary retrieved."
  );

  console.log(
    "No final reservation was confirmed."
  );
}

main().catch((error) => {
  console.error(
    "Booking summary tests failed:",
    error
  );

  process.exitCode = 1;
});