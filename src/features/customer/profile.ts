import {
  CustomerProfileSchema,
  CustomerPreferencesSchema,
  type CustomerProfile,
  type CustomerPreferences,
  type CustomerObservation,
} from "@/types/customer";

import {
  RentalContextSchema,
  type RentalContext,
} from "@/types/rental";

import type {
  BookingReviewSession,
} from "@/types/booking-review";

const STORAGE_KEY =
  "sixt-me-up.customer-profile.v2";

const LEGACY_KEY =
  "sixt-me-up.customer-profile.v1";

const DISABLED_KEY =
  "sixt-me-up.customer-memory-disabled";

export const PROFILE_EVENT =
  "sixt-me-up:profile-changed";

export function emptyPreferences():
  CustomerPreferences {
  return {
    transmission: null,
    mileagePreference: null,
    spacePreference: null,
    comfortPreference: null,
    protectionPreference: null,
    pricePriority: null,
  };
}

export function isCustomerMemoryEnabled():
  boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return (
      window.localStorage.getItem(
        DISABLED_KEY
      ) !== "true"
    );
  } catch {
    return false;
  }
}

export function setCustomerMemoryEnabled(
  enabled: boolean
) {
  window.localStorage.setItem(
    DISABLED_KEY,
    enabled ? "false" : "true"
  );

  window.dispatchEvent(
    new Event(PROFILE_EVENT)
  );
}

export function readCustomerProfile():
  CustomerProfile | null {
  if (!isCustomerMemoryEnabled()) {
    return null;
  }

  try {
    const raw =
      window.localStorage.getItem(
        STORAGE_KEY
      );

    if (raw) {
      const parsed =
        CustomerProfileSchema.safeParse(
          JSON.parse(raw)
        );

      return parsed.success
        ? parsed.data
        : null;
    }

    // Preserve preferences explicitly saved
    // using the previous profile version.

    const legacy =
      window.localStorage.getItem(
        LEGACY_KEY
      );

    if (!legacy) {
      return null;
    }

    const old = JSON.parse(legacy);

    const preferences =
      CustomerPreferencesSchema.safeParse(
        old.preferences
      );

    if (!preferences.success) {
      return null;
    }

    const updatedAt =
      new Date().toISOString();

    return CustomerProfileSchema.parse({
      version: 2,

      preferences: preferences.data,

      observations: [
        {
          rentalId: "legacy-profile",
          preferences: preferences.data,
          observedAt: updatedAt,
        },
      ],

      updatedAt,
    });
  } catch {
    return null;
  }
}

export function clearCustomerProfile() {
  window.localStorage.removeItem(
    STORAGE_KEY
  );

  window.localStorage.removeItem(
    LEGACY_KEY
  );

  window.dispatchEvent(
    new Event(PROFILE_EVENT)
  );
}

function isExplicitPreference(
  field: {
    source: string | null;
    strength: string;
    status: string;
  }
): boolean {
  return (
    (
      field.source === "lifedrop" ||
      field.source === "conversation"
    ) &&
    (
      field.strength === "required" ||
      field.strength === "preferred"
    ) &&
    (
      field.status === "extracted" ||
      field.status === "confirmed"
    )
  );
}

function explicitValue<T extends string>(
  field: {
    value: T | null;
    source: string | null;
    strength: string;
    status: string;
  }
): Exclude<T, "any"> | null {
  if (
    !isExplicitPreference(field) ||
    field.value === null ||
    field.value === "any"
  ) {
    return null;
  }

  return field.value as Exclude<T, "any">;
}

export function deriveCustomerPreferences(
  session: BookingReviewSession
): CustomerPreferences {
  const {
    context,
    configuration,
  } = session;

  const preferences =
    emptyPreferences();

  const transmission =
    explicitValue(context.transmission);

  if (
    transmission !== null &&
    transmission === configuration.offer.transmission
  ) {
    preferences.transmission =
      transmission;
  }

  preferences.spacePreference =
    explicitValue(
      context.spacePreference
    );

  preferences.comfortPreference =
    explicitValue(
      context.comfortPreference
    );

  preferences.pricePriority =
    explicitValue(
      context.pricePriority
    );

  const mileage =
    configuration.mileageConfiguration
      ?.selectedPlan;

  const requestedMileage =
    explicitValue(
      context.mileagePreference
    );

  if (mileage && requestedMileage) {
    const selectedMileage =
      mileage.unlimited
        ? "unlimited"
        : "limited";

    if (
      selectedMileage === requestedMileage
    ) {
      preferences.mileagePreference =
        selectedMileage;
    }
  }

  const protection =
    configuration.protection
      ?.configuration
      ?.selectedPackage;

  const requestedProtection =
    explicitValue(
      context.protectionPreference
    );

  if (
    protection &&
    requestedProtection
  ) {
    const selectedLevel =
      protection.iconId === "NoProtection"
        ? "none"
        : protection.iconId === "LightProtection"
          ? "basic"
          : protection.iconId === "MediumProtection" ||
              protection.iconId === "FullProtection"
            ? "comprehensive"
            : null;

    if (
      selectedLevel === requestedProtection
    ) {
      preferences.protectionPreference =
        selectedLevel;
    }
  }

  return preferences;
}

function resolveHabit<
  K extends keyof CustomerPreferences
>(
  observations: CustomerObservation[],
  key: K
): CustomerPreferences[K] {
  const counts = new Map<
    CustomerPreferences[K],
    number
  >();

  for (const observation of observations) {
    const value =
      observation.preferences[key];

    if (value === null) {
      continue;
    }

    counts.set(
      value,
      (counts.get(value) ?? 0) + 1
    );
  }

  const ranked =
    [...counts.entries()].sort(
      (a, b) => b[1] - a[1]
    );

  const first = ranked[0];
  const second = ranked[1];

  if (!first) {
    return null;
  }

  // Conflicting habits with equal evidence
  // are not treated as established preferences.

  if (
    second &&
    first[1] === second[1]
  ) {
    return null;
  }

  return first[0];
}

function resolvePreferences(
  observations: CustomerObservation[]
): CustomerPreferences {
  return {
    transmission:
      resolveHabit(
        observations,
        "transmission"
      ),

    mileagePreference:
      resolveHabit(
        observations,
        "mileagePreference"
      ),

    protectionPreference:
      resolveHabit(
        observations,
        "protectionPreference"
      ),

    spacePreference:
      resolveHabit(
        observations,
        "spacePreference"
      ),

    comfortPreference:
      resolveHabit(
        observations,
        "comfortPreference"
      ),

    pricePriority:
      resolveHabit(
        observations,
        "pricePriority"
      ),
  };
}

export function learnCustomerPreferences(
  session: BookingReviewSession,

  explicitChanges:
    Partial<CustomerPreferences> = {}
): CustomerProfile | null {
  if (!isCustomerMemoryEnabled()) {
    return null;
  }

  try {
    const preferences =
      CustomerPreferencesSchema.parse({
        ...deriveCustomerPreferences(
          session
        ),
        ...explicitChanges,
      });

    if (
      Object.values(preferences).every(
        value => value === null
      )
    ) {
      return readCustomerProfile();
    }

    const previous =
      readCustomerProfile();

    const rentalId =
      session.context.id;

    const existing =
      previous?.observations.find(
        item => item.rentalId === rentalId
      );

    if (
      existing &&
      JSON.stringify(
        existing.preferences
      ) === JSON.stringify(preferences)
    ) {
      return previous;
    }

    const updatedAt =
      new Date().toISOString();

    const observations = [
      ...(
        previous?.observations ?? []
      ).filter(
        item => item.rentalId !== rentalId
      ),

      {
        rentalId,
        preferences,
        observedAt: updatedAt,
      },
    ].slice(-30);

    const profile =
      CustomerProfileSchema.parse({
        version: 2,

        preferences:
          resolvePreferences(
            observations
          ),

        observations,

        updatedAt,
      });

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(profile)
    );

    window.localStorage.removeItem(
      LEGACY_KEY
    );

    window.dispatchEvent(
      new Event(PROFILE_EVENT)
    );

    return profile;
  } catch {
    // Memory must never interrupt
    // a working rental flow.

    return null;
  }
}

function profileField<T>(value: T) {
  return {
    value,
    status: "suggested" as const,
    source: "profile" as const,
    strength: "preferred" as const,
  };
}

export function applyCustomerProfile(
  context: RentalContext,
  profile: CustomerProfile
): RentalContext {
  const preferences =
    profile.preferences;

  const next = {
    ...context,
  };

  if (
    context.transmission.value === null &&
    preferences.transmission !== null
  ) {
    next.transmission =
      profileField(
        preferences.transmission
      );
  }

  if (
    context.spacePreference.value === null &&
    preferences.spacePreference !== null
  ) {
    next.spacePreference =
      profileField(
        preferences.spacePreference
      );
  }

  if (
    context.comfortPreference.value === null &&
    preferences.comfortPreference !== null
  ) {
    next.comfortPreference =
      profileField(
        preferences.comfortPreference
      );
  }

  if (
    context.pricePriority.value === null &&
    preferences.pricePriority !== null
  ) {
    next.pricePriority =
      profileField(
        preferences.pricePriority
      );
  }

  if (
    context.mileagePreference.value === null &&
    preferences.mileagePreference !== null
  ) {
    next.mileagePreference =
      profileField(
        preferences.mileagePreference
      );
  }

  const hasProtectionRequirements =
    context.maximumDeductible.value !== null ||
    context.externalInsurance.value !== null ||
    context.riskTolerance.value !== null ||
    context.protectionCoveragePreferences.length > 0;

  if (
    context.protectionPreference.value === null &&
    !hasProtectionRequirements &&
    preferences.protectionPreference !== null
  ) {
    next.protectionPreference =
      profileField(
        preferences.protectionPreference
      );
  }

  return RentalContextSchema.parse(next);
}