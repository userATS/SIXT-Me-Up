import {
  RentalContextSchema,
  type RentalContext,
  type RentalFieldStatus,
  type RentalFieldSource,
  type PreferenceStrength,
} from "@/types/rental";

import type { Trip } from "@/types/trip";

import {
  applyRentalSuggestions,
  getPreferenceStrength,
} from "./suggestions";

import {
  applyConversationUpdates,
} from "./conversation-state";

function unknownField() {
  return {
    value: null,
    status: "unknown" as const,
    source: null,
    strength: "unspecified" as const,
  };
}

function createField<T>(
  value: T | null,
  status: RentalFieldStatus = "extracted",
  source: RentalFieldSource = "lifedrop",
  strength: PreferenceStrength = "unspecified"
) {
  if (value === null) {
    return unknownField();
  }

  return {
    value,
    status,
    source,
    strength,
  };
}

export function createEmptyContext(): RentalContext {
  return RentalContextSchema.parse({
    id: crypto.randomUUID(),
    revision: 0,

    pickupLocation: unknownField(),
    returnLocation: unknownField(),

    pickupDateTime: unknownField(),
    returnDateTime: unknownField(),

    passengerCount: unknownField(),
    luggageCount: unknownField(),
    luggageSize: unknownField(),

    budget: unknownField(),

    vehiclePreference: unknownField(),
    transmission: unknownField(),

    spacePreference: unknownField(),
    comfortPreference: unknownField(),
    pricePriority: unknownField(),

    estimatedDrivingDistance: unknownField(),
    mileagePreference: unknownField(),

    protectionPreference: unknownField(),
    riskTolerance: unknownField(),
    maximumDeductible: unknownField(),
    externalInsurance: unknownField(),

    protectionCoveragePreferences: [],

    destination: unknownField(),

    additionalPreferences: [],
  });
}

function createLocation(name: string) {
  return {
    name,
    stationId: null,
  };
}

export function createContextFromTrip(
  trip: Trip
): RentalContext {
  const context = createEmptyContext();

  const suggestedPickup =
    trip.sourceType === "flight"
      ? trip.destination
      : trip.origin;

  const pickupLocation = trip.pickupLocation
    ? createField(
        createLocation(trip.pickupLocation)
      )
    : suggestedPickup
      ? createField(
          createLocation(suggestedPickup),
          "suggested",
          "system"
        )
      : unknownField();

  const rentalContext =
    RentalContextSchema.parse({
      ...context,

      pickupLocation,

      returnLocation: createField(
        trip.returnLocation
          ? createLocation(trip.returnLocation)
          : null
      ),

      pickupDateTime: createField(
        trip.pickupDateTime
      ),

      returnDateTime: createField(
        trip.returnDateTime
      ),

      passengerCount: createField(
        trip.passengerCount,
        "extracted",
        "lifedrop",
        "required"
      ),

      luggageCount: createField(
        trip.luggageCount
      ),

      budget: createField(
        trip.budget !== null
          ? {
              amount: trip.budget,
              currency: trip.currency,
            }
          : null,

        "extracted",

        "lifedrop",

        trip.rentalPreferences?.strengths.budget ??
          "unspecified"
      ),

      destination: createField(
        trip.destination
      ),

      additionalPreferences:
        trip.preferences.map((preference) => ({
          description: preference,

          strength:
            getPreferenceStrength(preference),

          source: "lifedrop",
        })),
    });

  const suggested = applyRentalSuggestions(
    rentalContext,
    trip
  );

  if (!trip.rentalPreferences) {
    return suggested;
  }

  const extracted = applyConversationUpdates(
    suggested,
    {
      message: "",

      updates:
        trip.rentalPreferences.updates,

      strengths:
        trip.rentalPreferences.strengths,

      additionalPreferences: [],
    }
  ).context;

  for (
    const key of Object.keys(extracted) as
      (keyof RentalContext)[]
  ) {
    const field = extracted[key];

    if (
      field &&
      typeof field === "object" &&
      "source" in field &&
      field.source === "conversation"
    ) {
      Object.assign(field, {
        source: "lifedrop",
        status: "extracted",
      });
    }
  }

  extracted.protectionCoveragePreferences =
    extracted.protectionCoveragePreferences.map(
      (preference) => ({
        ...preference,
        source: "lifedrop",
      })
    );

  return RentalContextSchema.parse({
    ...extracted,

    revision: 0,
  });
}