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
  discoverStations,
  type LocationPurpose,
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

const defaultDependencies = {
  discover: (location: RentalLocation, purpose?: LocationPurpose) =>
    withSixtClient(client => discoverStations(client, {
      query: location.searchQuery ?? location.name,
      language: "en",
      purpose,
    })),
  searchOffers: searchSixtOffers,
};

type RecommendationDependencies = typeof defaultDependencies;

async function resolveStation(
  location: RentalLocation,
  purpose: LocationPurpose | undefined,
  dependencies: RecommendationDependencies
): Promise<StationResolution> {
  const { stations: candidates, broadLocation } = await dependencies.discover(location, purpose);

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

  if (exactMatches.length === 1 && !broadLocation) {
    return {
      station: exactMatches[0],
      candidates,
    };
  }

  if (candidates.length === 1 && !broadLocation) {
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
  context: RentalContext,
  dependencies: RecommendationDependencies = defaultDependencies
): Promise<RecommendationResult> {
  const base = {
    contextId: context.id,
    revision: context.revision,
  };

  const action = determineRentalAction(context);
  const pickupLocation = context.pickupLocation.value;
  const returnLocation = context.returnLocation.value;
  const pickupDateTime = context.pickupDateTime.value;
  const returnDateTime = context.returnDateTime.value;

  const informationRequired = (): RecommendationResult => ({
    ...base,
    status: "information_required",
    message: action.type === "ask_question"
      ? action.question.message
      : "A few rental details are still missing.",
  });

  if (!pickupLocation) return informationRequired();

  const sameLocation = !!returnLocation && (
    (pickupLocation.stationId && pickupLocation.stationId === returnLocation.stationId) ||
    (normalizeName(pickupLocation.name) === normalizeName(returnLocation.name) &&
      (!returnLocation.stationId || !pickupLocation.stationId ||
        pickupLocation.stationId === returnLocation.stationId))
  );

  // Resolve known locations before asking for dates. Do not search offers
  // until the rental period and both locations are valid.
  const pickup = await resolveStation(pickupLocation, returnLocation && !sameLocation ? 1 : undefined, dependencies);
  if (!pickup.station) {
    return {
      ...base, status: "location_required", field: "pickupLocation",
      query: pickupLocation.searchQuery ?? pickupLocation.name, stations: pickup.candidates,
      message: pickup.candidates.length
        ? "Choose your pickup station."
        : "No matching pickup stations. Try a more specific location.",
    };
  }

  if (!returnLocation) return informationRequired();
  const returnResolution = sameLocation && (!returnLocation.stationId || returnLocation.stationId === pickup.station.id)
    ? pickup
    : await resolveStation(returnLocation, 2, dependencies);
  if (!returnResolution.station) {
    return {
      ...base, status: "location_required", field: "returnLocation",
      query: returnLocation.searchQuery ?? returnLocation.name, stations: returnResolution.candidates,
      message: returnResolution.candidates.length
        ? "Choose your return station."
        : "No matching return stations. Try a more specific location.",
    };
  }

  if (action.type === "ask_question" || !pickupDateTime || !returnDateTime) {
    return informationRequired();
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

  const response = await dependencies.searchOffers({
    pickupQuery: pickupLocation.searchQuery ?? pickupLocation.name,
    pickupStationId: pickup.station.id,

    returnQuery: pickup.station.id === returnResolution.station.id
      ? (pickupLocation.searchQuery ?? pickupLocation.name)
      : (returnLocation.searchQuery ?? returnLocation.name),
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
      message:
        search.offers.length === 0 && search.excludedOffers > 0
          ? "The SIXT offers received could not be verified. Please try again later."
          : search.excludedOffers > 0
            ? "No suitable ride was found among the verified offers. Some SIXT offers could not be verified."
            : search.pagination.hasMore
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