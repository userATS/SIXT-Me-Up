import { NextResponse } from "next/server";

import {
  RentalSummaryInputSchema,
} from "@/types/booking-summary";

import {
  createRentalSummary,
} from "@/features/reality-check/rental-summary";

export async function POST(
  request: Request
) {
  try {
    const body = await request.json();

    const parsed =
      RentalSummaryInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,

          error:
            "Invalid rental summary request.",

          issues:
            parsed.error.issues,
        },
        {
          status: 400,
        }
      );
    }

    const summary =
      await createRentalSummary(
        parsed.data
      );

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (error) {
    console.error(
      "Rental summary API failed:",
      error
    );

    return NextResponse.json(
      {
        success: false,

        error:
          "Unable to retrieve the verified rental summary.",
      },
      {
        status: 500,
      }
    );
  }
}