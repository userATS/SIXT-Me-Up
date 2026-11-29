"use client";

import {
  useSyncExternalStore,
} from "react";

import Link from "next/link";
import SiteHeader from "@/app/components/SiteHeader";

import BookingReview
  from "@/features/booking/components/BookingReview";

import {
  getBookingReviewSession,
} from "@/features/booking/session";

function subscribe() {
  return () => {};
}

function getServerSnapshot() {
  return null;
}

export default function BookingPage() {
  const session = useSyncExternalStore(
    subscribe,
    getBookingReviewSession,
    getServerSnapshot
  );

  if (!session) {
    return (
      <main className="flex min-h-screen flex-col bg-[#101010] text-white">
        <SiteHeader active="booking" />

        <div className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="max-w-md rounded-2xl border border-[#333333] bg-[#1c1c1c] p-8 text-center">

          <p className="text-xs font-bold uppercase tracking-widest text-[#ff5000]">
            BOOKING REVIEW
          </p>

          <h1 className="mt-4 text-2xl font-bold">
            No active rental.
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#a3a3a3]">
            Start with your plans to create a personalized rental package.
          </p>

          <Link
            href="/lifedrop"
            className="mt-6 inline-flex rounded-xl bg-[#ff5000] px-5 py-3 text-sm font-bold text-[#101010]"
          >
            Find my ride
          </Link>

        </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#101010] text-white">
      <SiteHeader active="booking" />
      <BookingReview
        initialSession={session}
      />
    </main>
  );
}