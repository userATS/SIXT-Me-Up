import type {
  RentalContext,
  PreferenceStrength,
} from "@/types/rental";

import type {
  AddOnCategory,
} from "@/types/addon";

import {
  AddOnPreferenceSchema,
  type AddOnPreference,
} from "@/types/addon-matching";

type PreferenceResolution = {
  preferences: AddOnPreference[];
  warnings: string[];
  requiresReview: boolean;
};

const COUNTRY_ALIASES: Record<string, string[]> = {
  DE: [
    "germany",
    "deutschland",
    "munich",
    "münchen",
    "berlin",
    "hamburg",
    "frankfurt",
    "stuttgart",
    "cologne",
    "düsseldorf",
  ],

  IT: [
    "italy",
    "italien",
    "lake garda",
    "gardasee",
    "milan",
    "milano",
    "rome",
    "venice",
    "verona",
    "bolzano",
  ],

  AT: [
    "austria",
    "österreich",
    "vienna",
    "wien",
    "salzburg",
    "innsbruck",
  ],

  CH: [
    "switzerland",
    "schweiz",
    "zurich",
    "zürich",
    "geneva",
    "basel",
  ],

  FR: [
    "france",
    "frankreich",
    "paris",
    "lyon",
    "nice",
    "strasbourg",
  ],

  NL: [
    "netherlands",
    "niederlande",
    "amsterdam",
    "rotterdam",
  ],

  BE: [
    "belgium",
    "belgien",
    "brussels",
    "brüssel",
  ],

  CZ: [
    "czech republic",
    "czechia",
    "prague",
    "prag",
  ],

  ES: [
    "spain",
    "spanien",
    "barcelona",
    "madrid",
  ],
};

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\badd\.\s*/g, "additional ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function identifyCountry(
  location: string | null
): string | null {
  if (!location) return null;

  const normalized = normalize(location);

  const matches = Object.entries(
    COUNTRY_ALIASES
  ).filter(([, aliases]) =>
    aliases.some((alias) =>
      new RegExp(
        `(?:^|[^\\p{L}])${escapeRegex(alias)}(?:$|[^\\p{L}])`,
        "u"
      ).test(normalized)
    )
  );

  return matches.length === 1
    ? matches[0][0]
    : null;
}

function readQuantity(
  text: string
): number | null {
  const match = text.match(
    /\b(\d+|one|two|three|four|five)\s+(?:additional\s+|extra\s+)?(?:drivers?|baby seats?|infant seats?|child seats?|toddler seats?|booster seats?)\b/
  );

  if (!match) return null;

  const numbers: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
  };

  const quantity =
    numbers[match[1]] ??
    Number(match[1]);

  return Number.isSafeInteger(quantity) &&
    quantity >= 0
    ? quantity
    : null;
}

export function identifyAddOnCategory(
  description: string
): AddOnCategory | null {
  const text = normalize(description);

  const categories: Array<{
    category: AddOnCategory;
    pattern: RegExp;
  }> = [
    {
      category: "cross_border",
      pattern:
        /cross.border|international driving/,
    },

    {
      category: "additional_driver",
      pattern:
        /additional drivers?|extra drivers?|second driver|also drive|both drive|another driver/,
    },

    {
      category: "baby_seat",
      pattern:
        /baby seats?|infant seats?/,
    },

    {
      category: "child_seat",
      pattern:
        /child seats?|toddler seats?/,
    },

    {
      category: "booster_seat",
      pattern:
        /booster seats?/,
    },

    {
      category: "snow_chains",
      pattern:
        /snow chains?/,
    },

    {
      category: "ski_rack",
      pattern:
        /ski racks?/,
    },

    {
      category: "navigation",
      pattern:
        /navigation|gps|apple carplay|android auto/,
    },

    {
      category: "pet_travel",
      pattern:
        /pet travel|pet pass|travelling with a dog|traveling with a dog|bringing (?:our|my|a) dog/,
    },

    {
      category: "refueling",
      pattern:
        /refueling service|refuelling service/,
    },

    {
      category: "priority_service",
      pattern:
        /priority service/,
    },

    {
      category: "terminal_drop_off",
      pattern:
        /terminal drop.off/,
    },
  ];

  const matches = categories.filter(
    (item) => item.pattern.test(text)
  );

  return matches.length === 1
    ? matches[0].category
    : null;
}

function isRemoval(text: string): boolean {
  return /\b(no|without|remove|cancel|delete|exclude|skip|no longer|not needed|not required|don't need|do not need|don't want|do not want|not necessary|unnecessary)\b/.test(
    text
  );
}

function isUncertain(text: string): boolean {
  return /\b(maybe|not sure|might|possibly|optional|if needed)\b/.test(
    text
  );
}

function resolveStrength(
  text: string,
  strength: PreferenceStrength
): PreferenceStrength {
  if (isRemoval(text)) {
    return "required";
  }

  if (
    /\b(need|must|required|require|mandatory|add|include)\b/.test(
      text
    )
  ) {
    return "required";
  }

  return strength === "unspecified"
    ? "preferred"
    : strength;
}

export function resolveConfigurationPreferences(
  context: RentalContext,
  explicitPreferences: AddOnPreference[] = []
): PreferenceResolution {
  const preferences =
    new Map<AddOnCategory, AddOnPreference>();

  const warnings: string[] = [];

  let requiresReview = false;

  function addPreference(
    preference: AddOnPreference
  ) {
    const parsed =
      AddOnPreferenceSchema.parse(preference);

    const previous =
      preferences.get(parsed.category);

    if (
      previous &&
      previous.quantity !== parsed.quantity &&
      previous.strength === "required" &&
      parsed.strength === "required"
    ) {
      requiresReview = true;

      warnings.push(
        `Conflicting required preferences: ${parsed.category}.`
      );

      return;
    }

    if (
      previous?.strength === "required" &&
      parsed.strength !== "required"
    ) {
      return;
    }

    preferences.set(
      parsed.category,
      parsed
    );
  }

  // ========================================
  // JOURNEY REQUIREMENTS
  // ========================================

  const pickupCountry = identifyCountry(
    context.pickupLocation.value?.name ?? null
  );

  const destinationCountry = identifyCountry(
    context.destination.value
  );

  const returnCountry = identifyCountry(
    context.returnLocation.value?.name ?? null
  );

  const crossesBorder =
    pickupCountry !== null &&
    (
      (
        destinationCountry !== null &&
        destinationCountry !== pickupCountry
      ) ||
      (
        returnCountry !== null &&
        returnCountry !== pickupCountry
      )
    );

  if (crossesBorder) {
    addPreference({
      category: "cross_border",

      quantity: 1,

      strength: "required",

      reason:
        "The planned rental journey crosses a national border.",
    });

    warnings.push(
      "Destination-specific cross-border permissions must be verified before booking."
    );
  }

  // ========================================
  // CURRENT CUSTOMER INTENT
  // ========================================

  const currentIntent =
    new Map<
      AddOnCategory,
      AddOnPreference
    >();

  for (
    const preference of
    context.additionalPreferences
  ) {
    const text = normalize(
      preference.description
    );

    const category =
      identifyAddOnCategory(text);

    if (!category) {
      if (
        /\b(child|infant|toddler|baby)\b/.test(text) &&
        preference.strength === "required"
      ) {
        requiresReview = true;

        warnings.push(
          "Child restraint requirements need clarification."
        );
      }

      continue;
    }

    if (isUncertain(text)) {
      warnings.push(
        `Uncertain add-on preference: ${preference.description}`
      );

      if (
        preference.strength === "required"
      ) {
        requiresReview = true;
      }

      continue;
    }

    const removal = isRemoval(text);

    if (
      preference.strength === "flexible" &&
      !removal
    ) {
      continue;
    }

    const quantity = removal
      ? 0
      : readQuantity(text) ?? 1;

    const strength = resolveStrength(
      text,
      preference.strength
    );

    // A newer explicit conversation request
    // replaces the previous request for the
    // same add-on category.

    currentIntent.set(category, {
      category,

      quantity,

      strength,

      reason: preference.description,
    });
  }

  for (const preference of currentIntent.values()) {
    addPreference(preference);
  }

  // ========================================
  // EXPLICIT STRUCTURED REQUIREMENTS
  // ========================================

  for (
    const preference of explicitPreferences
  ) {
    addPreference(preference);
  }

  return {
    preferences: [
      ...preferences.values(),
    ],

    warnings,

    requiresReview,
  };
}