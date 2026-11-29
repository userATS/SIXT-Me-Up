import {
  RentalConfigurationResultSchema,
  type RentalConfigurationInput,
  type RentalConfigurationResult,
} from "@/types/rental-configuration";

import {
  RentalSummarySchema,
  type RentalSummaryInput,
  type RentalSummary,
} from "@/types/booking-summary";

export async function requestRentalConfiguration(
  input: RentalConfigurationInput,
  signal?: AbortSignal
): Promise<RentalConfigurationResult> {
  const response = await fetch(
    "/api/rental/configure",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(input),

      signal,
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.error ||
        "Unable to configure your rental."
    );
  }

  return RentalConfigurationResultSchema.parse(
    data.result
  );
}

export async function requestRentalSummary(
  input: RentalSummaryInput,
  signal?: AbortSignal
): Promise<RentalSummary> {
  const response = await fetch(
    "/api/rental/summary",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(input),

      signal,
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.error ||
        "Unable to retrieve your rental summary."
    );
  }

  return RentalSummarySchema.parse(
    data.summary
  );
}