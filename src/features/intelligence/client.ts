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
  ConversationMemory,
} from "@/types/conversation-memory";

import type {
  OrchestrationInput,
  OrchestrationResult,
} from "./orchestrator";

import type {
  ConversationStateResult,
} from "./conversation-state";

import {
  readCustomerProfile,
  applyCustomerProfile,
} from "@/features/customer/profile";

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

export async function initializeRental(
  trip: Trip
): Promise<OrchestrationResult> {
  const initialized =
    await requestOrchestration({
      type: "initialize",
      trip,
    });

  const profile =
    readCustomerProfile();

  if (!profile) {
    return initialized;
  }

  const personalized =
    applyCustomerProfile(
      initialized.context,
      profile
    );

  if (
    JSON.stringify(personalized) ===
    JSON.stringify(initialized.context)
  ) {
    return initialized;
  }

  return evaluateRental(personalized);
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
  memory?: ConversationMemory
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

        memory: memory
          ? {
              ...memory,

              history:
                memory.history.slice(-30),

              previousContexts:
                memory.previousContexts.slice(-5),
            }
          : undefined,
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
    RentalContextSchema.safeParse(
      data.context
    );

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