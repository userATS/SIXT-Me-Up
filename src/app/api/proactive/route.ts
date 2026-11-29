import { NextResponse } from "next/server";
import { connection } from "next/server";

import {
  getUpcomingCalendarEvents,
} from "@/features/proactive/calendar";

import {
  generateProactiveSuggestions,
} from "@/features/proactive/intelligence";

import type {
  ProactiveSuggestion,
} from "@/types/proactive";

const CACHE_DURATION = 5 * 60 * 1000;

let cache: {
  expiresAt: number;
  suggestions: ProactiveSuggestion[];
} | null = null;

let pending:
  Promise<ProactiveSuggestion[]> | null = null;

async function getSuggestions() {
  if (
    cache &&
    cache.expiresAt > Date.now()
  ) {
    return cache.suggestions;
  }

  if (pending) {
    return pending;
  }

  pending = (async () => {
    const events =
      await getUpcomingCalendarEvents();

    const suggestions =
      await generateProactiveSuggestions(
        events
      );

    cache = {
      expiresAt:
        Date.now() + CACHE_DURATION,
      suggestions,
    };

    return suggestions;
  })();

  try {
    return await pending;
  } finally {
    pending = null;
  }
}

export async function GET() {
  await connection();
  if (
    !process.env.LIFEDROP_CALENDAR_ICS_URL
  ) {
    return NextResponse.json(
      {
        suggestions: [],
        connected: false,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  try {
    const suggestions =
      await getSuggestions();

    return NextResponse.json(
      {
        suggestions,
        connected: true,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch {
    console.error(
      "[Proactive] Calendar analysis unavailable."
    );

    return NextResponse.json(
      {
        suggestions: [],
        connected: true,
        unavailable: true,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }
}