import { TripSchema, type Trip } from "@/types/trip";

export interface LifeDropRequest {
  text?: string;
  image?: string;
}

export async function analyzeTrip(
  input: LifeDropRequest
): Promise<Trip> {
  const response = await fetch("/api/lifedrop", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || data?.success !== true) {
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "LifeDrop could not analyze your plans. Please try again."
    );
  }

  const result = TripSchema.safeParse(data.trip);

  if (!result.success) {
    throw new Error(
      "LifeDrop returned an unexpected response."
    );
  }

  return result.data;
}