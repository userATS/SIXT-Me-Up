import { NextResponse } from "next/server";
import { z } from "zod";

import {
  RentalContextSchema,
} from "@/types/rental";

import {
  RecommendationResultSchema,
} from "@/types/recommendation";

import {
  recommendRental,
} from "@/features/intelligence/recommendation";

const RecommendationInputSchema = z.object({
  context: RentalContextSchema,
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
    RecommendationInputSchema.safeParse(body);

  if (!input.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid rental context.",
        details: input.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const recommendation =
      await recommendRental(
        input.data.context
      );

    const result =
      RecommendationResultSchema.parse(
        recommendation
      );

    return NextResponse.json({
      success: true,
      recommendation: result,
    });
  } catch (error) {
    console.error(
      "Rental recommendation failed:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "Could not prepare your personalized ride.",
      },
      { status: 502 }
    );
  }
}