import { NextResponse } from "next/server";
import { z } from "zod";

import {
  withSixtClient,
} from "@/features/sixt/client";

import {
  suggestLocations,
  selectLocation,
} from "@/features/sixt/locations";

const SelectLocationInputSchema = z.object({
  query: z.string().trim().min(1).max(200),

  locationId: z.string().min(1).max(200),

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
    SelectLocationInputSchema.safeParse(body);

  if (!input.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid location selection.",
        details: input.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    return await withSixtClient(
      async (client) => {
        const stations = await suggestLocations(
          client,
          {
            query: input.data.query,
            language: input.data.language,
            purpose: input.data.purpose,
          }
        );

        const station = stations.find(
          (item) =>
            item.id === input.data.locationId &&
            item.isBranch
        );

        if (!station) {
          return NextResponse.json(
            {
              success: false,
              error: "Selected station was not found.",
            },
            { status: 404 }
          );
        }

        const result = await selectLocation(
          client,
          {
            locationId: station.id,
            language: input.data.language,
            purpose: input.data.purpose,
          }
        );

        return NextResponse.json({
          success: true,
          station,
          result,
        });
      }
    );
  } catch (error) {
    console.error(
      "SIXT location selection failed:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error: "Could not select SIXT location.",
      },
      { status: 502 }
    );
  }
}