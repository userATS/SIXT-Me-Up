import { NextResponse } from "next/server";

import {
  BookingAssistantRequestSchema,
  understandBookingMessage,
} from "@/features/booking/assistant";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const parsed =
      BookingAssistantRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid assistant request.",
        },
        { status: 400 }
      );
    }

    const result =
      await understandBookingMessage(parsed.data);

    return NextResponse.json(
      {
        success: true,
        ...result,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("[Booking Assistant]", error);

    return NextResponse.json(
      {
        success: false,
        error:
          "The rental assistant is temporarily unavailable.",
      },
      { status: 502 }
    );
  }
}