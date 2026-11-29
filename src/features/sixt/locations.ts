import {
  callSixtTool,
  type SixtMCPClient,
} from "./client";

import {
  SixtLocationSearchResponseSchema,
  SixtLocationSchema,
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

// A city selection can return nearby branches instead of a branch selection.
// Read only explicitly identified provider branch objects, not arbitrary IDs.
export function readNearbyBranches(raw: unknown): SixtStation[] {
  const found = new Map<string, SixtStation>();

  function visit(value: unknown, depth: number) {
    if (!value || typeof value !== "object" || depth > 8) return;
    if (Array.isArray(value)) {
      value.forEach(item => visit(item, depth + 1));
      return;
    }
    const row = value as Record<string, unknown>;
    const rawLocation = SixtLocationSchema.safeParse(row);
    const candidate = rawLocation.success
      ? SixtStationSchema.safeParse({
          id: rawLocation.data.location_id,
          name: rawLocation.data.title,
          type: rawLocation.data.type,
          isBranch: rawLocation.data.is_sixt_branch,
          openingHours: rawLocation.data.opening_hours,
        })
      : SixtStationSchema.safeParse({
          id: row.location_id,
          name: row.title,
          type: typeof row.type === "string" ? row.type : "branch",
          isBranch: row.is_branch === true || row.is_sixt_branch === true,
          openingHours: row.opening_hours,
        });
    if (candidate.success && candidate.data.isBranch && row.is_serviceable !== false) {
      found.set(candidate.data.id, candidate.data);
    }
    Object.values(row).forEach(item => visit(item, depth + 1));
  }

  visit(raw, 0);
  return [...found.values()];
}

export async function discoverStations(
  client: SixtMCPClient,
  input: SuggestLocationsInput
): Promise<{ stations: SixtStation[]; broadLocation: boolean }> {
  const suggestions = await suggestLocations(client, input);
  const name = input.query.trim().toLowerCase();
  const exactAreas = suggestions.filter(item =>
    !item.isBranch && (item.name.trim().toLowerCase() === name ||
      item.name.split(",")[0].trim().toLowerCase() === name)
  );
  const branches = new Map(suggestions.filter(item => item.isBranch).map(item => [item.id, item]));

  // Never pick an ambiguous city/address. Expand a unique exact area only.
  if (exactAreas.length === 1) {
    try {
      const result = await selectLocation(client, {
        locationId: exactAreas[0].id,
        language: input.language,
        purpose: input.purpose,
      });
      for (const branch of readNearbyBranches(result.structuredContent)) {
        branches.set(branch.id, branch);
      }
      if (branches.size === 0) {
        console.warn("[SIXT] No recognized nearby branch objects in area selection");
      }
    } catch (error) {
      if (branches.size === 0) throw error;
      console.warn("[SIXT] Area expansion failed; using direct branch suggestions");
    }
  }

  return { stations: [...branches.values()], broadLocation: exactAreas.length > 0 };
}
