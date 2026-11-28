import { NextResponse } from "next/server";
import { createMCPClient } from "@/lib/mcp";
import { SixtOfferSearchInputSchema } from "@/types/sixt";
import { searchSixtOffers } from "@/features/sixt/offers";
import { normalizeSixtOffers } from "@/features/sixt/normalize";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const station = params.get("station");
  const pickup = params.get("pickup");
  const dropoff = params.get("dropoff");

  if (!station || !pickup || !dropoff || dropoff <= pickup) {
    return Response.json(
      { error: "Enter a station, a pickup date and a later return date." },
      { status: 400 }
    );
  }

  try {
    const client = await createMCPClient();

    try {
      const selected = await client.callTool({
        name: "SelectLocation",
        arguments: {
          location_id: station,
          vehicle_type: 1,
          language: "en",
        },
      });

      const content = selected.structuredContent;
      const selectionId =
        content !== null &&
        typeof content === "object" &&
        "location_selection_id" in content
          ? content.location_selection_id
          : undefined;

      if (selected.isError || typeof selectionId !== "string") {
        throw new Error("SIXT could not select the station.");
      }

      const result = await client.callTool({
        name: "GetOffers",
        arguments: {
          pickup_location_selection_id: selectionId,
          return_location_selection_id: selectionId,
          pickup_date: pickup,
          return_date: dropoff,
          pickup_time: "10:00",
          return_time: "10:00",
          show_cheapest_only: true,
          language: "en",
        },
      });

      if (result.isError) {
        throw new Error("SIXT could not load offers.");
      }

      return Response.json(result.structuredContent ?? result.content);
    } finally {
      await client.close();
    }
  } catch (error) {
    console.error("SIXT offer search error:", error);
    return Response.json(
      { error: "Could not load SIXT offers. Check the VS Code terminal." },
      { status: 502 }
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON request." },
      { status: 400 }
    );
  }

  const input = SixtOfferSearchInputSchema.safeParse(body);

  if (!input.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid offer search.",
        details: input.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const response = await searchSixtOffers(input.data);
    const search = normalizeSixtOffers(response.result.structuredContent);

    return NextResponse.json({
      success: true,
      pickup: response.pickup,
      returnLocation: response.returnLocation,
      search,
    });
  } catch (error) {
    console.error("SIXT offer search failed:", error);
    return NextResponse.json(
      { success: false, error: "Could not retrieve SIXT offers." },
      { status: 502 }
    );
  }
}