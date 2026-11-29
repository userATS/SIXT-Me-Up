import {
  withSixtClient,
  type SixtMCPClient,
} from "./client";

import {
  discoverStations,
  selectLocation,
  type LocationPurpose,
} from "./locations";

import {
  fetchSixtFleet,
} from "./fleet";

import {
  SixtLocationSelectionSchema,
  type SixtOfferSearchInput,
} from "@/types/sixt";

interface ResolveStationInput {
  query: string;
  stationId: string;
  language: string;
  purpose?: LocationPurpose;
}

async function resolveStation(
  client: SixtMCPClient,
  input: ResolveStationInput
) {
  const { stations } = await discoverStations(
    client,
    {
      query: input.query,
      language: input.language,
      purpose: input.purpose,
    }
  );

  const station = stations.find(
    item =>
      item.id === input.stationId &&
      item.isBranch
  );

  if (!station) {
    throw new Error(
      `SIXT station not found: ${input.stationId}`
    );
  }

  const result = await selectLocation(
    client,
    {
      locationId: station.id,
      language: input.language,
      purpose: input.purpose,
    }
  );

  const selection =
    SixtLocationSelectionSchema.parse(
      result.structuredContent
    );

  if (
    !selection.is_branch ||
    !selection.is_serviceable ||
    selection.next_step !== "GetOffers"
  ) {
    throw new Error(
      `Station is not ready for offer search: ${station.name}`
    );
  }

  return {
    station,
    selection,
  };
}

export async function searchSixtOffers(
  input: SixtOfferSearchInput
) {
  return withSixtClient(async client => {
    const sameStation =
      input.pickupStationId ===
      input.returnStationId;

    const pickup = await resolveStation(
      client,
      {
        query: input.pickupQuery,
        stationId: input.pickupStationId,
        language: input.language,

        purpose:
          sameStation ? undefined : 1,
      }
    );

    const returnLocation = sameStation
      ? pickup
      : await resolveStation(client, {
          query: input.returnQuery,
          stationId: input.returnStationId,
          language: input.language,
          purpose: 2,
        });

    const args: Record<string, unknown> = {
      pickup_location_selection_id:
        pickup.selection.location_selection_id,

      return_location_selection_id:
        returnLocation.selection.location_selection_id,

      pickup_date: input.pickupDate,
      return_date: input.returnDate,

      pickup_time: input.pickupTime,
      return_time: input.returnTime,

      vehicle_type: 1,
      language: input.language,
    };

    if (input.passengerCount !== undefined) {
      args.min_passengers_count =
        input.passengerCount;
    }

    if (input.luggageCount !== undefined) {
      args.min_bags_count =
        input.luggageCount;
    }

    if (
      input.transmission &&
      input.transmission !== "any"
    ) {
      args.transmission_type =
        input.transmission;
    }

    if (input.carGroupTypes?.length) {
      args.car_group_types =
        input.carGroupTypes;
    }

    const { result } = await fetchSixtFleet(
      client,
      args
    );

    return {
      pickup,
      returnLocation,
      result,
    };
  });
}