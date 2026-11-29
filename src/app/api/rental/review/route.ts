import { NextResponse } from "next/server";

import {
  BookingReviewRequestSchema,
} from "@/types/booking-review";

import {
  updateBookingReview,
} from "@/features/booking/review";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const parsed =
      BookingReviewRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid booking review request.",
        },
        { status: 400 }
      );
    }

    const session =
      await updateBookingReview(parsed.data);

    return NextResponse.json(
      {
        success: true,
        session,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("[Booking Review]", error);

    return NextResponse.json(
      {
        success: false,
        error:
          "The rental update could not be verified. Your draft may have changed.",
      },
      { status: 502 }
    );
  }
}