import { NextResponse } from "next/server";
import { z } from "zod";

import { RentalContextSchema } from "@/types/rental";

import {
  OfferSnapshotSchema,
} from "@/features/intelligence/orchestrator";

import {
  determineRentalAction,
} from "@/features/intelligence/actions";

import {
  understandConversation,
} from "@/features/intelligence/conversation";

import {
  applyConversationUpdates,
} from "@/features/intelligence/conversation-state";

const ConversationInputSchema = z.object({
  message: z.string().trim().min(1).max(2000),

  context: RentalContextSchema,

  offers: OfferSnapshotSchema
    .nullable()
    .optional(),

  timeZone: z.string().min(1).max(100),
});

function getLocalDate(timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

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
    ConversationInputSchema.safeParse(body);

  if (!input.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid conversation input.",
        details: input.error.issues,
      },
      { status: 400 }
    );
  }

  const {
    message,
    context,
    offers,
    timeZone,
  } = input.data;

  let localDate: string;

  try {
    localDate = getLocalDate(timeZone);
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid timezone.",
      },
      { status: 400 }
    );
  }

  try {
    const currentAction = determineRentalAction(
      context,
      offers ?? null
    );

    const conversation =
      await understandConversation({
        message,
        context,
        action: currentAction,
        localDate,
        timeZone,
      });

    const result = applyConversationUpdates(
      context,
      conversation,
      offers ?? null
    );

    return NextResponse.json({
      success: true,
      context: result.context,
      action: result.action,
      message: result.message,
      changed: result.changed,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Could not understand your request. Please try again.",
      },
      { status: 502 }
    );
  }
}