import { NextResponse } from "next/server";

import {
  SixtOfferSearchInputSchema,
} from "@/types/sixt";

import {
  searchSixtOffers,
} from "@/features/sixt/offers";

import {
  normalizeSixtOffers,
} from "@/features/sixt/normalize";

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
    SixtOfferSearchInputSchema.safeParse(body);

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
    const response = await searchSixtOffers(
      input.data
    );

    const search = normalizeSixtOffers(
      response.result.structuredContent
    );

    return NextResponse.json({
      success: true,

      pickup: response.pickup,
      returnLocation: response.returnLocation,

      search,
    });
  } catch (error) {
    console.error(
      "SIXT offer search failed:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error: "Could not retrieve SIXT offers.",
      },
      { status: 502 }
    );
  }
}