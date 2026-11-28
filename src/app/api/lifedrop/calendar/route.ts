import ical from "node-ical";
import { z } from "zod";

export async function GET() {
  const calendarUrl = process.env.LIFEDROP_CALENDAR_ICS_URL;

  if (!calendarUrl) {
    return Response.json(
      { error: "LIFEDROP_CALENDAR_ICS_URL is not configured." },
      { status: 503 }
    );
  }

  try {
    const response = await fetch(calendarUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`Calendar returned HTTP ${response.status}`);
    }

    const events = await ical.async.parseICS(await response.text());
    const now = Date.now();

    const calendarEvent = z.object({
  type: z.literal("VEVENT"),
  start: z.date(),
  summary: z.string().optional(),
  location: z.string().optional(),
});

const flights = Object.values(events).flatMap((entry) => {
  const parsed = calendarEvent.safeParse(entry);
  if (!parsed.success) return [];

  const event = parsed.data;
  const title = event.summary ?? "";

  if (
    !/(?:^|[^\p{L}])(?:flight|flug|uçuş)(?=$|[^\p{L}])/iu.test(title) ||
    event.start.getTime() <= now
  ) {
    return [];
  }

  return [{
    title,
    startsAt: event.start.toISOString(),
    location: event.location ?? null,
  }];
});

    flights.sort((first, second) => first.startsAt.localeCompare(second.startsAt));

    return Response.json(
      { flight: flights[0] ?? null },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Could not read the demo calendar. Check its public iCal address." },
      { status: 502 }
    );
  }
}