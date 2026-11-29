import {
  BookingReviewSessionSchema,
  type BookingReviewSession,
  type BookingReviewChange,
} from "@/types/booking-review";

export async function requestBookingReviewUpdate(
  session: BookingReviewSession,
  change: BookingReviewChange
): Promise<BookingReviewSession> {
  const response = await fetch(
    "/api/rental/review",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        session,
        change,
      }),

      cache: "no-store",
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.error ||
      "Unable to update your rental."
    );
  }

  return BookingReviewSessionSchema.parse(
    data.session
  );
}