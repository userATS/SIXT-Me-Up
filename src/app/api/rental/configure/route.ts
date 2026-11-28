import { NextResponse } from "next/server";

import {
  RentalConfigurationInputSchema,
} from "@/types/rental-configuration";

import {
  configureRental,
} from "@/features/reality-check/rental-configuration";

export async function POST(
  request: Request
) {
  try {
    const body = await request.json();

    const parsed =
      RentalConfigurationInputSchema.safeParse(
        body
      );

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,

          error:
            "Invalid rental configuration request.",

          issues:
            parsed.error.issues,
        },
        {
          status: 400,
        }
      );
    }

    const result =
      await configureRental(
        parsed.data
      );

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error) {
    console.error(
      "Rental configuration API failed:",
      error
    );

    return NextResponse.json(
      {
        success: false,

        error:
          "Unable to configure the rental.",
      },
      {
        status: 500,
      }
    );
  }
}