import { NextResponse } from "next/server";
import { z } from "zod";

import {
  RentalContextSchema,
} from "@/types/rental";

import {
  ConversationMemorySchema,
} from "@/types/conversation-memory";

import {
  determineRentalAction,
} from "@/features/intelligence/actions";

import {
  understandConversation,
} from "@/features/intelligence/conversation";

import {
  applyConversationUpdates,
} from "@/features/intelligence/conversation-state";

const RequestSchema = z.object({
  message: z.string()
    .trim()
    .min(1)
    .max(2000),

  context: RentalContextSchema,

  offers: z.object({
    contextId: z.string(),

    revision: z.number()
      .int()
      .nonnegative(),

    count: z.number()
      .int()
      .nonnegative(),
  }).nullable().optional(),

  timeZone: z.string()
    .max(100)
    .default("Europe/Berlin"),

  memory:
    ConversationMemorySchema.optional(),
});

function getLocalDate(timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(new Date());

    const get = (type: string) =>
      parts.find(
        (part) => part.type === type
      )?.value;

    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const parsed =
      RequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid rental conversation request.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;

    const offers =
      input.offers?.contextId === input.context.id &&
      input.offers.revision === input.context.revision
        ? input.offers
        : null;

    const action = determineRentalAction(
      input.context,
      offers
    );

    const conversation =
      await understandConversation({
        message: input.message,

        context: input.context,

        action,

        localDate:
          getLocalDate(input.timeZone),

        timeZone:
          input.timeZone,

        memory:
          input.memory,
      });

    const result =
      applyConversationUpdates(
        input.context,
        conversation,
        offers
      );

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error(
      "[Rental Conversation]",
      error instanceof Error
        ? error.name
        : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        error: "Could not process your message. Please try again.",
      },
      { status: 500 }
    );
  }
}