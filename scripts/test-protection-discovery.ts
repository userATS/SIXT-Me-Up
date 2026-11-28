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

  const bookingId = process.argv[2];

  if (!bookingId) {
    throw new Error(
      "Please provide a booking ID."
    );
  }

  console.log(
    "\n=== PROTECTION DISCOVERY TEST ===\n"
  );

  console.log(
    `Booking ID: ${bookingId}`
  );

  await withSixtClient(async (client) => {
    console.log(
      "\nSTEP 1: Getting protection packages..."
    );

    const response = await callSixtTool(
      client,
      "GetProtectionPackages",
      {
        booking_id: bookingId,

        currency: "EUR",

        language: "en",
      }
    );

    console.log(
      "\n=== RAW PROTECTION RESPONSE ===\n"
    );

    console.log(
      JSON.stringify(response, null, 2)
    );

    console.log(
      "\n=== STRUCTURED PROTECTION RESPONSE ===\n"
    );

    console.log(
      JSON.stringify(
        response.structuredContent,
        null,
        2
      )
    );

    assert.ok(
      response.structuredContent,
      "Missing structured protection response."
    );

    console.log(
      "\nProtection discovery completed successfully."
    );

    console.log(
      "No protection package has been configured."
    );

    console.log(
      "No reservation has been confirmed."
    );
  });
}

main().catch((error) => {
  console.error(
    "\nProtection discovery test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});