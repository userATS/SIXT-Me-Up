import {
  callSixtTool,
  withSixtClient,
} from "./client";

import {
  ProtectionRequestSchema,
  ProtectionOptionsSchema,
  SixtRawProtectionResponseSchema,

  type ProtectionRequest,
  type ProtectionOptions,
  type ProtectionPackage,
  type ProtectionCoverage,
  type ProtectionDeductible,
  type SixtRawProtectionPackage,
} from "@/types/protection";

import type {
  OfferPrice,
} from "@/types/offer";

function roundMoney(amount: number): number {
  return Math.round(
    (amount + Number.EPSILON) * 100
  ) / 100;
}

function parseTotalPrice(
  value: string
): OfferPrice | null {
  const match = value.trim().match(
    /^(\d+(?:\.\d{1,2})?)\s+([A-Z]{3})$/i
  );

  if (!match) {
    return null;
  }

  const amount = Number(match[1]);

  if (
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    return null;
  }

  return {
    amount,

    currency: match[2].toUpperCase(),
  };
}

function parseDailyPrice(
  raw: SixtRawProtectionPackage,
  currency: string
): OfferPrice | null {
  if (!raw.price_label) {
    return null;
  }

  const match = raw.price_label.trim().match(
    /^(\d+(?:\.\d{1,2})?)\s+([A-Z]{3})\s*\/\s*day$/i
  );

  if (!match) {
    return null;
  }

  const amount = Number(match[1]);

  const priceCurrency =
    match[2].toUpperCase();

  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    priceCurrency !== currency
  ) {
    return null;
  }

  // Verify the displayed price against
  // the provider's numeric price.

  if (
    roundMoney(raw.price) !==
    roundMoney(amount)
  ) {
    return null;
  }

  return {
    amount: roundMoney(amount),

    currency: priceCurrency,
  };
}

function parseDeductible(
  text: string | undefined,
  currency: string
): ProtectionDeductible {
  if (!text) {
    return {
      type: "unknown",

      amount: null,
    };
  }

  const normalized = text.trim();

  if (
    /^no deductible$/i.test(normalized)
  ) {
    return {
      type: "none",

      amount: {
        amount: 0,

        currency,
      },
    };
  }

  if (
    /^deductible:\s*up to full vehicle value$/i
      .test(normalized)
  ) {
    return {
      type: "full_vehicle_value",

      amount: null,
    };
  }

  // Currently verified against the
  // English EUR response format.

  const euroMatch = normalized.match(
    /^deductible:\s*up to\s*€\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?$/i
  );

  if (
    euroMatch &&
    currency === "EUR"
  ) {
    const wholeAmount =
      euroMatch[1].replace(/,/g, "");

    const decimals =
      euroMatch[2] ?? "00";

    const amount = Number(
      `${wholeAmount}.${decimals}`
    );

    if (
      Number.isFinite(amount) &&
      amount >= 0
    ) {
      return {
        type: amount === 0
          ? "none"
          : "fixed",

        amount: {
          amount,

          currency,
        },
      };
    }
  }

  return {
    type: "unknown",

    amount: null,
  };
}

function normalizeCoverage(
  features: string[]
): ProtectionCoverage[] {
  const coverage =
    new Set<ProtectionCoverage>();

  for (const feature of features) {
    const normalized = feature
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    if (
      normalized ===
      "collision damages, scratches, bumps & theft"
    ) {
      coverage.add(
        "collision_and_theft"
      );
    }

    if (
      normalized ===
      "tire, windshield & windows"
    ) {
      coverage.add(
        "tire_and_glass"
      );
    }

    if (
      normalized ===
      "interior damage (e.g. spills)"
    ) {
      coverage.add(
        "interior_damage"
      );
    }

    if (
      normalized ===
      "roadside help for common mobility issues (e.g. loss of keys)"
    ) {
      coverage.add(
        "roadside_assistance"
      );
    }
  }

  return Array.from(coverage);
}

function normalizeProtectionPackage(
  raw: SixtRawProtectionPackage,
  currency: string
): ProtectionPackage {
  const features = raw.features ?? [];

  return {
    id: raw.id,

    name: raw.name,

    features,

    coverage:
      normalizeCoverage(features),

    dailyPrice:
      parseDailyPrice(raw, currency),

    priceLabel:
      raw.price_label ?? null,

    deductible:
      parseDeductible(
        raw.deductible_text,
        currency
      ),

    deductibleText:
      raw.deductible_text ?? null,

    isSelected:
      raw.is_selected,

    stars:
      raw.stars ?? null,

    iconId:
      raw.icon_id ?? null,

    iconUrl:
      raw.icon_url ?? null,
  };
}

export function normalizeProtectionOptions(
  raw: unknown
): ProtectionOptions {
  const parsed =
    SixtRawProtectionResponseSchema.parse(raw);

  const currency =
    parsed.currency.toUpperCase();

  const currentTotalPrice =
    parseTotalPrice(parsed.total_price);

  if (!currentTotalPrice) {
    throw new Error(
      "Unable to parse protection booking total."
    );
  }

  if (
    currentTotalPrice.currency !== currency
  ) {
    throw new Error(
      "Protection response currency mismatch."
    );
  }

  const packages = parsed.packages.map(
    (item) =>
      normalizeProtectionPackage(
        item,
        currency
      )
  );

  const packageIds = new Set(
    packages.map((item) => item.id)
  );

  if (
    packageIds.size !== packages.length
  ) {
    throw new Error(
      "Duplicate protection package IDs."
    );
  }

  const selectedPackages =
    packages.filter(
      (item) => item.isSelected
    );

  if (selectedPackages.length > 1) {
    throw new Error(
      "Multiple protection packages are selected."
    );
  }

  return ProtectionOptionsSchema.parse({
    bookingId: parsed.booking_id,

    currency,

    currentTotalPrice,

    packages,

    selectedPackageId:
      selectedPackages[0]?.id ?? null,

    nextStep:
      parsed.next_step ?? null,

    retrievedAt:
      new Date().toISOString(),
  });
}

export async function getSixtProtectionPackages(
  input: ProtectionRequest
): Promise<ProtectionOptions> {
  const validated =
    ProtectionRequestSchema.parse(input);

  return withSixtClient(async (client) => {
    const args: Record<string, unknown> = {
      booking_id: validated.bookingId,

      language: validated.language,
    };

    if (validated.currency) {
      args.currency = validated.currency;
    }

    const response = await callSixtTool(
      client,

      "GetProtectionPackages",

      args
    );

    const options =
      normalizeProtectionOptions(
        response.structuredContent
      );

    if (
      options.bookingId !==
      validated.bookingId
    ) {
      throw new Error(
        "Protection booking ID mismatch."
      );
    }

    if (
      validated.currency &&
      options.currency !== validated.currency
    ) {
      throw new Error(
        "Protection currency mismatch."
      );
    }

    return options;
  });
}