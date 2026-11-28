import type { Trip } from "@/types/trip";

import {
  RentalContextSchema,
  type RentalContext,
} from "@/types/rental";

import type {
  RentalAction,
  OfferSnapshot,
} from "@/types/action";

import type {
  OrchestrationInput,
  OrchestrationResult,
} from "./orchestrator";

import type {
  ConversationStateResult,
} from "./conversation-state";

export interface ConversationHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

async function requestOrchestration(
  input: OrchestrationInput
): Promise<OrchestrationResult> {
  const response = await fetch(
    "/api/rental/orchestrate",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    }
  );

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok || data?.success !== true) {
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "Could not evaluate your rental."
    );
  }

  const context =
    RentalContextSchema.safeParse(data.context);

  if (!context.success || !data.action) {
    throw new Error(
      "Unexpected rental orchestration response."
    );
  }

  return {
    context: context.data,
    action: data.action as RentalAction,
  };
}

export function initializeRental(
  trip: Trip
): Promise<OrchestrationResult> {
  return requestOrchestration({
    type: "initialize",
    trip,
  });
}

export function evaluateRental(
  context: RentalContext,
  offers: OfferSnapshot | null = null
): Promise<OrchestrationResult> {
  return requestOrchestration({
    type: "evaluate",
    context,
    offers,
  });
}

export async function sendRentalMessage(
  message: string,
  context: RentalContext,
  offers: OfferSnapshot | null = null,
  history: ConversationHistoryMessage[] = [],
  originalTrip: Trip | null = null
): Promise<ConversationStateResult> {
  const timeZone =
    Intl.DateTimeFormat()
      .resolvedOptions()
      .timeZone || "UTC";

  const response = await fetch(
    "/api/rental/conversation",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        message,
        context,
        offers,
        timeZone,

        history: history
          .slice(-20)
          .map((item) => ({
            role: item.role,
            content: item.content.slice(0, 4000),
          })),

        originalTrip,
      }),
    }
  );

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok || data?.success !== true) {
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "Could not process your message."
    );
  }

  const parsedContext =
    RentalContextSchema.safeParse(data.context);

  if (
    !parsedContext.success ||
    !data.action ||
    typeof data.message !== "string" ||
    typeof data.changed !== "boolean"
  ) {
    throw new Error(
      "Unexpected conversation response."
    );
  }

  return {
    context: parsedContext.data,
    action: data.action as RentalAction,
    message: data.message,
    changed: data.changed,
  };
}