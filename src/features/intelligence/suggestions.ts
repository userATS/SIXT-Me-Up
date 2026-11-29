import {
  RentalContextSchema,
  type RentalContext,
  type PreferenceStrength,
} from "@/types/rental";

import type { Trip } from "@/types/trip";

const ARRIVAL_BUFFER_MINUTES = 60;
const DEPARTURE_BUFFER_MINUTES = 180;
const ROAD_TRIP_BUFFER_MINUTES = 30;

const DEFAULT_PICKUP_TIME = "09:00";
const DEFAULT_RETURN_TIME = "18:00";

function suggestedField<T>(value: T) {
  return {
    value,
    status: "suggested" as const,
    source: "system" as const,
    strength: "unspecified" as const,
  };
}

function shiftDateTime(
  date: string,
  time: string,
  minutes: number
): string | null {
  const value = new Date(
    `${date}T${time}:00Z`
  );

  if (Number.isNaN(value.getTime())) {
    return null;
  }

  value.setUTCMinutes(
    value.getUTCMinutes() + minutes
  );

  return value.toISOString().slice(0, 19);
}

export function getPreferenceStrength(
  preference: string
): PreferenceStrength {
  const text = preference.toLowerCase();

  if (
    /\b(must|required|require|requirement|mandatory|only|maximum)\b/.test(
      text
    )
  ) {
    return "required";
  }

  if (
    /\b(prefer|preferred|preference|preferably|ideally)\b/.test(
      text
    )
  ) {
    return "preferred";
  }

  return "unspecified";
}

export function applyRentalSuggestions(
  context: RentalContext,
  trip: Trip
): RentalContext {
  const updated = structuredClone(context);

  const isFlight =
    trip.sourceType === "flight";

  const hasRentalIntent =
    trip.intent === "planned_trip" ||
    trip.intent === "rental_request";

  const isRoadTrip =
    !isFlight &&
    hasRentalIntent &&
    Boolean(
      trip.origin ||
      trip.pickupLocation
    ) &&
    Boolean(
      trip.destination ||
      trip.intent === "rental_request"
    ) &&
    [
      "conversation",
      "text",
      "map",
    ].includes(trip.sourceType);

  // Flight-based pickup suggestion.

  if (
    updated.pickupDateTime.status === "unknown" &&
    isFlight &&
    trip.arrivalDate &&
    trip.arrivalTime
  ) {
    const pickup = shiftDateTime(
      trip.arrivalDate,
      trip.arrivalTime,
      ARRIVAL_BUFFER_MINUTES
    );

    if (pickup) {
      updated.pickupDateTime =
        suggestedField(pickup);
    }
  }

  // Flight-based return suggestion.

  if (
    updated.returnDateTime.status === "unknown" &&
    isFlight &&
    trip.departureDate &&
    trip.departureTime
  ) {
    const returnTime = shiftDateTime(
      trip.departureDate,
      trip.departureTime,
      -DEPARTURE_BUFFER_MINUTES
    );

    if (returnTime) {
      updated.returnDateTime =
        suggestedField(returnTime);
    }
  }

  // Road-trip pickup suggestion.

  if (
    updated.pickupDateTime.status === "unknown" &&
    isRoadTrip &&
    trip.tripStartDate
  ) {
    const departureTime =
      trip.departureDate === trip.tripStartDate
        ? trip.departureTime
        : null;

    const pickup = shiftDateTime(
      trip.tripStartDate,

      departureTime ??
        DEFAULT_PICKUP_TIME,

      departureTime
        ? -ROAD_TRIP_BUFFER_MINUTES
        : 0
    );

    if (pickup) {
      updated.pickupDateTime =
        suggestedField(pickup);
    }
  }

  // Road-trip return suggestion.

  if (
    updated.returnDateTime.status === "unknown" &&
    isRoadTrip &&
    trip.tripEndDate
  ) {
    const returnTime = shiftDateTime(
      trip.tripEndDate,
      DEFAULT_RETURN_TIME,
      0
    );

    if (returnTime) {
      updated.returnDateTime =
        suggestedField(returnTime);
    }
  }

  // Suggest returning to the pickup location.

  if (
    updated.returnLocation.status === "unknown" &&
    updated.pickupLocation.value &&
    (
      isFlight ||
      isRoadTrip ||
      trip.intent === "rental_request"
    )
  ) {
    updated.returnLocation =
      suggestedField({
        ...updated.pickupLocation.value,
      });
  }

  // Reject invalid suggested rental periods.

  const pickupTime =
    updated.pickupDateTime.value;

  const returnTime =
    updated.returnDateTime.value;

  if (
    pickupTime &&
    returnTime &&
    updated.returnDateTime.status === "suggested"
  ) {
    const pickup = Date.parse(pickupTime);

    const end = Date.parse(returnTime);

    if (
      !Number.isFinite(pickup) ||
      !Number.isFinite(end) ||
      end <= pickup
    ) {
      updated.returnDateTime = {
        value: null,
        status: "unknown",
        source: null,
        strength: "unspecified",
      };
    }
  }

  // Interpret extracted vehicle preferences.

  for (const preference of trip.preferences) {
    const text = preference.toLowerCase();

    const strength =
      getPreferenceStrength(preference);

    const negated =
      /\b(not|no|avoid|without|never)\b/.test(
        text
      );

    if (
      updated.transmission.status === "unknown"
    ) {
      const automatic =
        /\bautomatic\b/.test(text);

      const manual =
        /\bmanual\b/.test(text);

      if (
        !negated &&
        automatic !== manual
      ) {
        updated.transmission = {
          value: automatic
            ? "automatic"
            : "manual",

          status: "extracted",

          source: "lifedrop",

          strength,
        };
      }
    }

    if (
      updated.vehiclePreference.status === "unknown"
    ) {
      const vehicle = text.match(
        /\b(suv|sedan|hatchback|convertible|minivan|station wagon)\b/
      );

      if (vehicle && !negated) {
        updated.vehiclePreference = {
          value: vehicle[0],

          status: "extracted",

          source: "lifedrop",

          strength,
        };
      }
    }
  }

  return RentalContextSchema.parse(updated);
}