import {
  callSixtTool,
  type SixtMCPClient,
} from "./client";

import {
  SixtLocationSearchResponseSchema,
  SixtStationSchema,
  type SixtStation,
} from "@/types/sixt";

export type LocationPurpose = 0 | 1 | 2;

interface SuggestLocationsInput {
  query: string;
  language?: string;
  purpose?: LocationPurpose;
}

interface SelectLocationInput {
  locationId: string;
  language?: string;
  purpose?: LocationPurpose;
}

export async function suggestLocations(
  client: SixtMCPClient,
  input: SuggestLocationsInput
): Promise<SixtStation[]> {
  const result = await callSixtTool(
    client,
    "SuggestLocations",
    {
      query: input.query,
      vehicle_type: 1,
      language: input.language ?? "en",

      ...(input.purpose !== undefined
        ? {
            location_purpose: input.purpose,
          }
        : {}),
    }
  );

  const parsed =
    SixtLocationSearchResponseSchema.parse(
      result.structuredContent
    );

  return parsed.suggestions.map(
    ({ location }) =>
      SixtStationSchema.parse({
        id: location.location_id,
        name: location.title,
        type: location.type,
        isBranch: location.is_sixt_branch,
        openingHours: location.opening_hours,
      })
  );
}

export async function selectLocation(
  client: SixtMCPClient,
  input: SelectLocationInput
) {
  return callSixtTool(
    client,
    "SelectLocation",
    {
      location_id: input.locationId,
      location_purpose: input.purpose ?? 0,
      vehicle_type: 1,
      language: input.language ?? "en",
    }
  );
}