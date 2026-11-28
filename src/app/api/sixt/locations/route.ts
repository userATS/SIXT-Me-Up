import { NextResponse } from "next/server";
import { z } from "zod";

import {
  withSixtClient,
} from "@/features/sixt/client";

import {
  suggestLocations,
} from "@/features/sixt/locations";

const LocationInputSchema = z.object({
  query: z.string().trim().min(1).max(200),

  language: z.string().min(2).max(20)
    .default("en"),

  purpose: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
  ]).optional(),
});

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid JSON request.",
      },
      { status: 400 }
    );
  }

  const input =
    LocationInputSchema.safeParse(body);

  if (!input.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid location search.",
        details: input.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const stations = await withSixtClient(
      (client) =>
        suggestLocations(client, input.data)
    );

    return NextResponse.json({
      success: true,
      count: stations.length,
      stations,
    });
  } catch (error) {
    console.error(
      "SIXT location search failed:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error: "Could not retrieve SIXT locations.",
      },
      { status: 502 }
    );
  }
}