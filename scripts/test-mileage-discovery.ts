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
    "\n=== MILEAGE DISCOVERY TEST ===\n"
  );

  console.log(
    `Booking ID: ${bookingId}`
  );

  console.log(
    "\nRequesting available mileage plans..."
  );

  const result = await withSixtClient(
    async (client) => {
      return callSixtTool(
        client,
        "GetMileagePlans",
        {
          booking_id: bookingId,
          currency: "EUR",
          language: "en",
        }
      );
    }
  );

  console.log(
    "\n=== RAW MCP RESPONSE ===\n"
  );

  console.log(
    JSON.stringify(result, null, 2)
  );

  console.log(
    "\n=== STRUCTURED CONTENT ===\n"
  );

  console.log(
    JSON.stringify(
      result.structuredContent,
      null,
      2
    )
  );

  console.log(
    "\nMileage discovery completed."
  );
}

main().catch((error) => {
  console.error(
    "\nMileage discovery failed:"
  );

  console.error(error);

  process.exitCode = 1;
});