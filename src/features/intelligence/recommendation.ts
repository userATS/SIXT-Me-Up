import type {
  RentalContext,
  RentalLocation,
} from "@/types/rental";

import type {
  SixtStation,
} from "@/types/sixt";

import type {
  RecommendationResult,
} from "@/types/recommendation";

import {
  withSixtClient,
} from "@/features/sixt/client";

import {
  suggestLocations,
} from "@/features/sixt/locations";

import {
  searchSixtOffers,
} from "@/features/sixt/offers";

import {
  normalizeSixtOffers,
} from "@/features/sixt/normalize";

import {
  determineRentalAction,
} from "./actions";

import {
  matchRentalOffers,
} from "./matching";

interface StationResolution {
  station: SixtStation | null;
  candidates: SixtStation[];
}

function normalizeName(value: string) {
  return value.trim().toLowerCase();
}

async function resolveStation(
  location: RentalLocation
): Promise<StationResolution> {
  const stations = await withSixtClient(
    (client) =>
      suggestLocations(client, {
        query: location.name,
        language: "en",
      })
  );

  const candidates = stations.filter(
    (station) => station.isBranch
  );

  if (location.stationId) {
    const selected = candidates.find(
      (station) =>
        station.id === location.stationId
    );

    return {
      station: selected ?? null,
      candidates,
    };
  }

  const exactMatches = candidates.filter(
    (station) =>
      normalizeName(station.name) ===
      normalizeName(location.name)
  );

  if (exactMatches.length === 1) {
    return {
      station: exactMatches[0],
      candidates,
    };
  }

  if (candidates.length === 1) {
    return {
      station: candidates[0],
      candidates,
    };
  }

  return {
    station: null,
    candidates,
  };
}

function splitDateTime(value: string) {
  const match = value.match(
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/
  );

  if (!match) {
    throw new Error(
      "Invalid rental date and time."
    );
  }

  return {
    date: match[1],
    time: match[2],
  };
}

export async function recommendRental(
  context: RentalContext
): Promise<RecommendationResult> {
  const base = {
    contextId: context.id,
    revision: context.revision,
  };

  const action = determineRentalAction(
    context
  );

  if (action.type === "ask_question") {
    return {
      ...base,
      status: "information_required",
      message: action.question.message,
    };
  }

  const pickupLocation =
    context.pickupLocation.value;

  const returnLocation =
    context.returnLocation.value;

  const pickupDateTime =
    context.pickupDateTime.value;

  const returnDateTime =
    context.returnDateTime.value;

  if (
    !pickupLocation ||
    !returnLocation ||
    !pickupDateTime ||
    !returnDateTime
  ) {
    return {
      ...base,
      status: "information_required",
      message:
        "A few rental details are still missing.",
    };
  }

  const pickup = await resolveStation(
    pickupLocation
  );

  if (!pickup.station) {
    return {
      ...base,
      status: "location_required",
      field: "pickupLocation",
      query: pickupLocation.name,
      stations: pickup.candidates,

      message: pickup.candidates.length
        ? "Where should your ride be waiting?"
        : "Could you specify another pickup location?",
    };
  }

  const sameLocation =
    normalizeName(pickupLocation.name) ===
      normalizeName(returnLocation.name) &&
    (
      !returnLocation.stationId ||
      returnLocation.stationId ===
        pickup.station.id
    );

  const returnResolution = sameLocation
    ? pickup
    : await resolveStation(returnLocation);

  if (!returnResolution.station) {
    return {
      ...base,
      status: "location_required",
      field: "returnLocation",
      query: returnLocation.name,
      stations: returnResolution.candidates,

      message: returnResolution.candidates.length
        ? "Where would you like to return your ride?"
        : "Could you specify another return location?",
    };
  }

  const pickupTime = splitDateTime(
    pickupDateTime
  );

  const returnTime = splitDateTime(
    returnDateTime
  );

  const transmission =
    context.transmission.strength === "required"
      ? context.transmission.value ?? undefined
      : undefined;

  const response = await searchSixtOffers({
    pickupQuery: pickup.station.name,
    pickupStationId: pickup.station.id,

    returnQuery: returnResolution.station.name,
    returnStationId: returnResolution.station.id,

    pickupDate: pickupTime.date,
    pickupTime: pickupTime.time,

    returnDate: returnTime.date,
    returnTime: returnTime.time,

    passengerCount:
      context.passengerCount.value ?? undefined,

    luggageCount:
      context.luggageCount.value ?? undefined,

    transmission,

    language: "en",
  });

  const search = normalizeSixtOffers(
    response.result.structuredContent
  );

  const matching = matchRentalOffers(
    context,
    search.offers
  );

  if (!matching.recommended) {
    return {
      ...base,
      status: "no_match",
      search,
      matching,
      message: search.pagination.hasMore
        ? "No suitable ride was found among the offers checked so far."
        : "No available ride matches all your current requirements.",
    };
  }

  return {
    ...base,
    status: "ready",
    search,
    matching,
  };
}