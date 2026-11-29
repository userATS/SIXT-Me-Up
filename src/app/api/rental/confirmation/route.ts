import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { Resend } from "resend";
import { z } from "zod";

import {
  BookingReviewSessionSchema,
} from "@/types/booking-review";

import {
  createConfirmationEmail,
} from "@/features/booking/confirmation-email";


const RequestSchema = z.object({
  session: BookingReviewSessionSchema,
  acceptedWarnings: z.boolean(),
}).strict();

const pending = new Set<string>();

const sent = new Map<string, number>();

const recentAttempts: number[] = [];

const RETENTION_MS = 24 * 60 * 60 * 1000;

const RATE_WINDOW_MS = 60 * 60 * 1000;

const MAX_EMAILS_PER_HOUR = 10;

function respond(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");

  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && origin !== new URL(request.url).origin)
  ) {
    return respond({
      success: false,
      message: "Invalid request origin.",
    }, 403);
  }

  const apiKey = process.env.RESEND_API_KEY;

  const recipient = z.email().safeParse(
    process.env.RESEND_DEMO_RECIPIENT
  );

  if (!apiKey || !recipient.success) {
    return respond({
      success: false,
      message: "Confirmation email is not configured.",
    }, 503);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return respond({
      success: false,
      message: "Invalid request.",
    }, 400);
  }

  const parsed = RequestSchema.safeParse(body);

  if (!parsed.success) {
    return respond({
      success: false,
      message: "Invalid rental review.",
    }, 400);
  }

  const {
    session,
    acceptedWarnings,
  } = parsed.data;

  const { context, summary } = session;

  const budgetConflict =
    context.budget.strength === "required" &&
    context.budget.value !== null &&
    (
      summary.pricing.budgetStatus === "over_budget" ||
      summary.pricing.budgetStatus === "unknown"
    );

  if (
    budgetConflict ||
    (
      summary.warnings.length > 0 &&
      !acceptedWarnings
    )
  ) {
    return respond({
      success: false,
      message: "The rental review is not complete.",
    }, 409);
  }

  const now = Date.now();

  for (const [key, timestamp] of sent) {
    if (now - timestamp > RETENTION_MS) {
      sent.delete(key);
    }
  }

  while (
    recentAttempts.length > 0 &&
    now - recentAttempts[0] >= RATE_WINDOW_MS
  ) {
    recentAttempts.shift();
  }

  const bookingKey = createHash("sha256")
    .update(summary.bookingId)
    .digest("hex");

  if (sent.has(bookingKey)) {
    return respond({
      success: true,
      alreadySent: true,
      message: "Confirmation email already sent.",
    });
  }

  if (pending.has(bookingKey)) {
    return respond({
      success: false,
      message: "Confirmation email is already being sent.",
    }, 409);
  }

  if (
    recentAttempts.length >= MAX_EMAILS_PER_HOUR
  ) {
    return respond({
      success: false,
      message: "Demo email limit reached. Try again later.",
    }, 429);
  }

  pending.add(bookingKey);

  recentAttempts.push(now);

  try {
    const resend = new Resend(apiKey);

    const email = createConfirmationEmail(session);

    const { data, error } = await resend.emails.send(
      {
        from: "SIXT ME UP <onboarding@resend.dev>",
        to: [recipient.data],
        subject: email.subject,
        html: email.html,
        text: email.text,
      },
      {
        idempotencyKey:
          `sixt-me-up-demo/${bookingKey}`,
      }
    );

    if (error || !data?.id) {
      console.error(
        "[Confirmation Email] Provider rejected request",
        {
          name: error?.name ?? "UnknownError",
        }
      );

      return respond({
        success: false,
        message: "Confirmation email could not be sent.",
      }, 502);
    }

    sent.set(bookingKey, Date.now());

    console.info(
      "[Confirmation Email] Accepted by Resend",
      {
        emailId: data.id,
      }
    );

    return respond({
      success: true,
      message: "Confirmation email submitted.",
    });

  } catch (error) {
    console.error(
      "[Confirmation Email] Request failed",
      {
        name:
          error instanceof Error
            ? error.name
            : "UnknownError",
      }
    );

    return respond({
      success: false,
      message: "Confirmation email could not be sent.",
    }, 502);

  } finally {
    pending.delete(bookingKey);
  }
}