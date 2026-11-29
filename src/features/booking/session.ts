"use client";

import {
  BookingReviewSessionSchema,
  type BookingReviewSession,
} from "@/types/booking-review";

let activeSession: BookingReviewSession | null = null;

export function saveBookingReviewSession(
  session: BookingReviewSession
): void {
  activeSession = BookingReviewSessionSchema.parse(session);
}

export function getBookingReviewSession():
  BookingReviewSession | null {
  return activeSession;
}

export function clearBookingReviewSession(): void {
  activeSession = null;
}