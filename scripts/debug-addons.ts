import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const bookingId = process.argv[2];

  if (!bookingId) {
    throw new Error("Booking ID is required.");
  }

  const {
    withSixtClient,
    callSixtTool,
  } = await import(
    "../src/features/sixt/client"
  );

  await withSixtClient(async (client) => {
    const response = await callSixtTool(
      client,
      "GetAddOns",
      {
        booking_id: bookingId,
        currency: "EUR",
        language: "en",
      }
    );

    console.log("\n=== RAW SIXT ADD-ONS ===\n");

    console.log(
      JSON.stringify(
        response.structuredContent,
        null,
        2
      )
    );
  });

  console.log("\nRead-only inspection completed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});