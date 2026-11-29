import {
  RentalContextSchema,
  type RentalContext,
  type PreferenceStrength,
} from "@/types/rental";

import type {
  RentalAction,
  OfferSnapshot,
} from "@/types/action";

import type {
  ConversationResult,
  ProtectionCoverageUpdate,
} from "@/types/conversation";

import {
  updateRentalField,
  addRentalPreference,
} from "./state";

import {
  determineRentalAction,
} from "./actions";

export interface ConversationStateResult {
  context: RentalContext;
  action: RentalAction;
  message: string;
  changed: boolean;
}

function resolveProtectionStrength(
  previous: PreferenceStrength,
  incoming: PreferenceStrength | undefined,
  fallback: PreferenceStrength = "preferred"
): PreferenceStrength {
  if (incoming !== undefined) {
    return incoming;
  }

  if (
    previous === "required" ||
    previous === "preferred"
  ) {
    return previous;
  }

  return fallback;
}

function applyProtectionCoverageUpdates(
  context: RentalContext,
  updates: ProtectionCoverageUpdate[]
): RentalContext {
  const preferences = [
    ...context.protectionCoveragePreferences,
  ];

  for (const update of updates) {
    const index = preferences.findIndex(
      (preference) =>
        preference.coverage === update.coverage
    );

    if (update.strength === null) {
      if (index !== -1) {
        preferences.splice(index, 1);
      }

      continue;
    }

    const preference = {
      coverage: update.coverage,

      strength: update.strength,

      source: "conversation" as const,
    };

    if (index === -1) {
      preferences.push(preference);
    } else {
      preferences[index] = preference;
    }
  }

  const unchanged =
    JSON.stringify(preferences) ===
    JSON.stringify(
      context.protectionCoveragePreferences
    );

  if (unchanged) {
    return context;
  }

  return RentalContextSchema.parse({
    ...context,

    protectionCoveragePreferences:
      preferences,

    revision: context.revision + 1,
  });
}

export function applyConversationUpdates(
  context: RentalContext,
  conversation: ConversationResult,
  offers: OfferSnapshot | null = null
): ConversationStateResult {
  let updated = context;

  const updates = conversation.updates;
  const strengths = conversation.strengths ?? {};

  const options = {
    source: "conversation" as const,
    status: "confirmed" as const,
  };

  if (updates.pickupLocation !== undefined) {
    updated = updateRentalField(
      updated,
      "pickupLocation",
      context.pickupLocation.value?.name.trim().toLowerCase() === updates.pickupLocation.name.trim().toLowerCase()
        ? context.pickupLocation.value
        : { name: updates.pickupLocation.name, stationId: null },
      options
    );
  }

  if (updates.returnLocation !== undefined) {
    updated = updateRentalField(
      updated,
      "returnLocation",
      context.returnLocation.value?.name.trim().toLowerCase() === updates.returnLocation.name.trim().toLowerCase()
        ? context.returnLocation.value
        : updated.pickupLocation.value?.name.trim().toLowerCase() === updates.returnLocation.name.trim().toLowerCase()
          ? updated.pickupLocation.value
          : { name: updates.returnLocation.name, stationId: null },
      options
    );
  } else if (
    updates.pickupLocation !== undefined &&
    context.returnLocation.status === "suggested" &&
    context.returnLocation.value?.name ===
      context.pickupLocation.value?.name
  ) {
    updated = updateRentalField(
      updated,
      "returnLocation",
      updated.pickupLocation.value,
      {
        source: "system",
        status: "suggested",
      }
    );
  }

  if (updates.pickupDateTime !== undefined) {
    updated = updateRentalField(
      updated,
      "pickupDateTime",
      updates.pickupDateTime,
      options
    );
  }

  if (updates.returnDateTime !== undefined) {
    updated = updateRentalField(
      updated,
      "returnDateTime",
      updates.returnDateTime,
      options
    );
  }

  if (updates.passengerCount !== undefined) {
    updated = updateRentalField(
      updated,
      "passengerCount",
      updates.passengerCount,
      {
        ...options,
        strength: "required",
      }
    );
  }

  if (updates.luggageCount !== undefined) {
    updated = updateRentalField(
      updated,
      "luggageCount",
      updates.luggageCount,
      {
        ...options,
        strength:
          strengths.luggageCount ??
          "required",
      }
    );
  }

  if (updates.luggageSize !== undefined) {
    updated = updateRentalField(
      updated,
      "luggageSize",
      updates.luggageSize,
      {
        ...options,
        strength:
          strengths.luggageSize ??
          "unspecified",
      }
    );
  }

  if (updates.budget !== undefined) {
    updated = updateRentalField(
      updated,
      "budget",
      updates.budget,
      {
        ...options,
        strength:
          strengths.budget ??
          updated.budget.strength,
      }
    );
  }

  if (updates.vehiclePreference !== undefined) {
    updated = updateRentalField(
      updated,
      "vehiclePreference",
      updates.vehiclePreference,
      {
        ...options,
        strength:
          strengths.vehiclePreference ??
          (
            updated.vehiclePreference.value ===
              updates.vehiclePreference
              ? updated.vehiclePreference.strength
              : "preferred"
          ),
      }
    );
  }

  if (updates.transmission !== undefined) {
    updated = updateRentalField(
      updated,
      "transmission",
      updates.transmission,
      {
        ...options,
        strength:
          updates.transmission === "any"
            ? "flexible"
            : strengths.transmission ??
              (
                updated.transmission.value ===
                  updates.transmission
                  ? updated.transmission.strength
                  : "preferred"
              ),
      }
    );
  }

  if (updates.spacePreference !== undefined) {
    updated = updateRentalField(
      updated,
      "spacePreference",
      updates.spacePreference,
      {
        ...options,
        strength:
          updates.spacePreference === "any"
            ? "flexible"
            : strengths.spacePreference ??
              (
                updated.spacePreference.value ===
                  updates.spacePreference
                  ? updated.spacePreference.strength
                  : "preferred"
              ),
      }
    );
  }

  if (updates.comfortPreference !== undefined) {
    updated = updateRentalField(
      updated,
      "comfortPreference",
      updates.comfortPreference,
      {
        ...options,
        strength:
          updates.comfortPreference === "any"
            ? "flexible"
            : strengths.comfortPreference ??
              (
                updated.comfortPreference.value ===
                  updates.comfortPreference
                  ? updated.comfortPreference.strength
                  : "preferred"
              ),
      }
    );
  }

  if (updates.pricePriority !== undefined) {
    updated = updateRentalField(
      updated,
      "pricePriority",
      updates.pricePriority,
      {
        ...options,
        strength:
          updates.pricePriority === "any"
            ? "flexible"
            : strengths.pricePriority ??
              (
                updated.pricePriority.value ===
                  updates.pricePriority
                  ? updated.pricePriority.strength
                  : "preferred"
              ),
      }
    );
  }

  if (updates.estimatedDrivingDistance !== undefined) {
    updated = updateRentalField(
      updated,
      "estimatedDrivingDistance",
      updates.estimatedDrivingDistance,
      {
        ...options,
        strength: "unspecified",
      }
    );
  }

  if (updates.mileagePreference !== undefined) {
    updated = updateRentalField(
      updated,
      "mileagePreference",
      updates.mileagePreference,
      {
        ...options,
        strength:
          updates.mileagePreference === "any"
            ? "flexible"
            : strengths.mileagePreference ??
              (
                updated.mileagePreference.strength ===
                  "required"
                  ? "required"
                  : updated.mileagePreference.value ===
                      updates.mileagePreference
                    ? updated.mileagePreference.strength
                    : "preferred"
              ),
      }
    );
  }

  // ========================================
  // PROTECTION INTELLIGENCE
  // ========================================

  if (updates.protectionPreference !== undefined) {
    updated = updateRentalField(
      updated,
      "protectionPreference",
      updates.protectionPreference,
      {
        ...options,

        strength:
          updates.protectionPreference === "any"
            ? "flexible"
            : resolveProtectionStrength(
                updated.protectionPreference.strength,
                strengths.protectionPreference
              ),
      }
    );
  }

  if (updates.riskTolerance !== undefined) {
    updated = updateRentalField(
      updated,
      "riskTolerance",
      updates.riskTolerance,
      {
        ...options,

        strength: resolveProtectionStrength(
          updated.riskTolerance.strength,
          strengths.riskTolerance,
          "unspecified"
        ),
      }
    );
  }

  if (updates.maximumDeductible !== undefined) {
    updated = updateRentalField(
      updated,
      "maximumDeductible",
      updates.maximumDeductible,
      {
        ...options,

        strength:
          strengths.maximumDeductible ??
          "required",
      }
    );
  }

  if (updates.externalInsurance !== undefined) {
    updated = updateRentalField(
      updated,
      "externalInsurance",
      updates.externalInsurance,
      {
        ...options,

        strength: "unspecified",
      }
    );
  }

  if (
    updates.protectionCoverageUpdates !==
    undefined
  ) {
    updated = applyProtectionCoverageUpdates(
      updated,

      updates.protectionCoverageUpdates
    );
  }

  if (updates.destination !== undefined) {
    updated = updateRentalField(
      updated,
      "destination",
      updates.destination,
      options
    );
  }

  for (const preference of conversation.additionalPreferences) {
    updated = addRentalPreference(
      updated,
      preference.description,
      preference.strength,
      "conversation"
    );
  }

  const changed =
    updated.revision !== context.revision;

  const finalContext = RentalContextSchema.parse({
    ...updated,
    revision: changed
      ? context.revision + 1
      : context.revision,
  });

  const action = determineRentalAction(
    finalContext,
    offers
  );

  const intentLabels: string[] = [];
  if (updates.transmission && updates.transmission !== "any") {
    intentLabels.push(`${updates.transmission} transmission`);
  }
  if (updates.mileagePreference && updates.mileagePreference !== "any") {
    intentLabels.push(`${updates.mileagePreference} mileage`);
  }
  if (updates.protectionPreference && updates.protectionPreference !== "any") {
    intentLabels.push(`${updates.protectionPreference} protection`);
  }
  if (conversation.additionalPreferences.length > 0) {
    intentLabels.push("your requested extra changes");
  }
  const subject = intentLabels.length > 0 ? intentLabels.join(", ") : "the updated rental details";

  return {
    context: finalContext,
    action,
    // A context change is not a successful provider configuration.
    // Never display an LLM-generated success claim for a pending change.
    message: changed
      ? action.type === "ask_question"
        ? "I've updated your rental preferences. A few details are still needed."
        : `I'll check ${subject} and the total with SIXT.`
      : Object.keys(updates).length > 0 || conversation.additionalPreferences.length > 0
        ? "Those preferences are already recorded. No new SIXT change was applied."
        : conversation.message,
    changed,
  };
}