import { NextResponse } from "next/server";

import {
  CreateBookingInputSchema,
} from "@/types/booking";

import {
  createSixtBooking,
} from "@/features/sixt/booking";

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
    CreateBookingInputSchema.safeParse(body);

  if (!input.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid booking input.",
        details: input.error.flatten(),
      },
      { status: 400 }
    );
  }

  try {
    const booking = await createSixtBooking(
      input.data
    );

    return NextResponse.json({
      success: true,
      booking,
    });
  } catch (error) {
    console.error(
      "SIXT booking draft creation failed:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error: "Unable to create booking draft.",
      },
      { status: 502 }
    );
  }
}