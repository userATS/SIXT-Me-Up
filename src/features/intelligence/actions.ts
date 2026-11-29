import type { RentalContext } from "@/types/rental";

import type {
  RentalAction,
  RentalQuestion,
  RequiredRentalField,
  OfferSnapshot,
} from "@/types/action";

function createQuestion(
  context: RentalContext,
  field: RequiredRentalField,
  message: string,
  suggestions: string[] = []
): RentalAction {
  const question: RentalQuestion = {
    id: `${context.id}:${context.revision}:${field}`,
    field,
    message,
    suggestions,
  };

  return {
    type: "ask_question",
    question,
  };
}

export function determineRentalAction(
  context: RentalContext,
  offers: OfferSnapshot | null = null
): RentalAction {
  const pickupLocation =
    context.pickupLocation.value;

  const returnLocation =
    context.returnLocation.value;

  const pickupDateTime =
    context.pickupDateTime.value;

  const returnDateTime =
    context.returnDateTime.value;

  // Ask only for information needed to search.
  if (!pickupLocation) {
    return createQuestion(
      context,
      "pickupLocation",
      "Where would you like to pick up your ride?"
    );
  }

  if (!pickupDateTime) {
    return createQuestion(
      context,
      "pickupDateTime",
      "When would you like your car to be ready?"
    );
  }

  if (!returnDateTime) {
    return createQuestion(
      context,
      "returnDateTime",
      "How long do you need your ride?",
      [
        "Just for the day",
        "For the weekend",
        "For one week",
      ]
    );
  }

  if (!returnLocation) {
    return createQuestion(
      context,
      "returnLocation",
      "Where would you like to return your car?",
      [
        pickupLocation.name,
        "Somewhere else",
      ]
    );
  }

  // Basic date validation.
  const pickupTime = Date.parse(pickupDateTime);
  const returnTime = Date.parse(returnDateTime);

  if (Number.isNaN(pickupTime)) {
    return createQuestion(
      context,
      "pickupDateTime",
      "When should your rental start?"
    );
  }

  if (
    Number.isNaN(returnTime) ||
    returnTime <= pickupTime
  ) {
    return createQuestion(
      context,
      "returnDateTime",
      "When should your rental end? It needs to be after pickup."
    );
  }

  // No offers for this rental context yet.
  if (!offers || offers.contextId !== context.id) {
    return {
      type: "search_offers",
      contextId: context.id,
      revision: context.revision,
    };
  }

  // Customer changed their rental context.
  if (offers.revision !== context.revision) {
    return {
      type: "refresh_offers",
      contextId: context.id,
      revision: context.revision,
    };
  }

  // Search completed without matching offers.
  if (offers.count === 0) {
    return {
      type: "no_offers",
      contextId: context.id,
      revision: context.revision,
    };
  }

  // Current offers are available.
  return {
    type: "present_offer",
    contextId: context.id,
    revision: context.revision,
  };
}