import * as ical from "node-ical";

import type {
  CalendarEvent,
} from "@/types/proactive";

const LOOK_AHEAD_DAYS = 30;
const MAX_EVENTS = 200;

function cleanText(
  value: unknown,
  maxLength: number
): string {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

function isValidDate(
  value: unknown
): value is Date {
  return (
    value instanceof Date &&
    Number.isFinite(value.getTime())
  );
}

export async function getUpcomingCalendarEvents():
  Promise<CalendarEvent[]> {
  const configuredUrl =
    process.env.LIFEDROP_CALENDAR_ICS_URL;

  if (!configuredUrl) {
    return [];
  }

  const url = new URL(
    configuredUrl.replace(/^webcal:/i, "https:")
  );

  if (url.protocol !== "https:") {
    throw new Error(
      "Calendar URL must use HTTPS."
    );
  }

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });

  if (!response.ok) {
    throw new Error(
      "Could not retrieve calendar events."
    );
  }

  const source = await response.text();

  if (source.length > 5_000_000) {
    throw new Error(
      "Calendar feed is too large."
    );
  }

  const calendar = ical.sync.parseICS(source);

  const now = new Date();

  const until = new Date(
    now.getTime() +
      LOOK_AHEAD_DAYS * 86400000
  );

  const events: CalendarEvent[] = [];

  for (const [key, entry] of Object.entries(calendar)) {
    if (!entry || entry.type !== "VEVENT") {
      continue;
    }

    if (!isValidDate(entry.start)) {
      continue;
    }

    if (
      String(entry.status).toUpperCase() ===
      "CANCELLED"
    ) {
      continue;
    }

    const duration = isValidDate(entry.end)
      ? Math.max(
          0,
          entry.end.getTime() -
            entry.start.getTime()
        )
      : 0;

    const occurrences = entry.rrule
      ? entry.rrule.between(
          new Date(now.getTime() - duration),
          until,
          true
        )
      : [entry.start];

    for (const occurrence of occurrences) {
      if (!isValidDate(occurrence)) {
        continue;
      }

      const dateKey =
        occurrence.toISOString().slice(0, 10);

      if (
        entry.rrule &&
        entry.exdate &&
        Object.prototype.hasOwnProperty.call(
          entry.exdate,
          dateKey
        )
      ) {
        continue;
      }

      const override =
        entry.recurrences?.[dateKey];

      const event = override ?? entry;

      if (
        String(event.status).toUpperCase() ===
        "CANCELLED"
      ) {
        continue;
      }

      const start = isValidDate(override?.start)
        ? override.start
        : occurrence;

      const end = isValidDate(override?.end)
        ? override.end
        : duration > 0
          ? new Date(
              start.getTime() + duration
            )
          : null;

      if (
        start > until ||
        (end ?? start) < now
      ) {
        continue;
      }

      const title = cleanText(
        event.summary,
        300
      );

      if (!title) {
        continue;
      }

      events.push({
        id: `${entry.uid ?? key}:${occurrence.toISOString()}`,

        title,

        description: cleanText(
          event.description,
          1200
        ),

        location: cleanText(
          event.location,
          500
        ),

        startsAt: start.toISOString(),

        endsAt: end?.toISOString() ?? null,

        allDay: event.datetype === "date",
      });
    }
  }

  return events
    .sort(
      (a, b) =>
        Date.parse(a.startsAt) -
        Date.parse(b.startsAt)
    )
    .slice(0, MAX_EVENTS);
}