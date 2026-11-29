import {
  RentalContextSchema,
  type RentalContext,
  type RentalFieldSource,
  type RentalFieldStatus,
  type PreferenceStrength,
} from "@/types/rental";

type RentalFieldShape = {
  value: unknown;
  status: RentalFieldStatus;
  source: RentalFieldSource | null;
  strength: PreferenceStrength;
};

export type RentalFieldKey = {
  [K in keyof RentalContext]:
    RentalContext[K] extends RentalFieldShape
      ? K
      : never;
}[keyof RentalContext];

export type RentalFieldValue<
  K extends RentalFieldKey
> = RentalContext[K]["value"];

export interface RentalUpdateOptions {
  source?: RentalFieldSource;
  status?: Exclude<RentalFieldStatus, "unknown">;
  strength?: PreferenceStrength;
}

export function updateRentalField<
  K extends RentalFieldKey
>(
  context: RentalContext,
  field: K,
  value: RentalFieldValue<K>,
  options: RentalUpdateOptions = {}
): RentalContext {
  const previous = context[field];

  const nextField =
    value === null
      ? {
          value: null,
          status: "unknown",
          source: null,
          strength: "unspecified",
        }
      : {
          value,
          status: options.status ?? "confirmed",
          source: options.source ?? "conversation",
          strength:
            options.strength ?? previous.strength,
        };

  if (
    JSON.stringify(previous) ===
    JSON.stringify(nextField)
  ) {
    return context;
  }

  return RentalContextSchema.parse({
    ...context,
    [field]: nextField,
    revision: context.revision + 1,
  });
}

export function addRentalPreference(
  context: RentalContext,
  description: string,
  strength: PreferenceStrength = "preferred",
  source: RentalFieldSource = "conversation"
): RentalContext {
  const normalized = description.trim();

  if (!normalized) {
    return context;
  }

  const last = context.additionalPreferences.at(-1);
  if (last?.description.toLowerCase() === normalized.toLowerCase() &&
      last.strength === strength && last.source === source) {
    return context;
  }
  // Repeated explicit intents after an intervening change must be retained
  // so the chronological preference resolver can apply the latest intent.

  return RentalContextSchema.parse({
    ...context,

    revision: context.revision + 1,

    additionalPreferences: [
      ...context.additionalPreferences,
      {
        description: normalized,
        strength,
        source,
      },
    ],
  });
}

export function removeRentalPreference(
  context: RentalContext,
  description: string
): RentalContext {
  const preferences =
    context.additionalPreferences.filter(
      (preference) =>
        preference.description.toLowerCase() !==
        description.trim().toLowerCase()
    );

  if (
    preferences.length ===
    context.additionalPreferences.length
  ) {
    return context;
  }

  return RentalContextSchema.parse({
    ...context,
    revision: context.revision + 1,
    additionalPreferences: preferences,
  });
}