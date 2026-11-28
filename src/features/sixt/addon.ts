import { z } from "zod";

import {
  callSixtTool,
  withSixtClient,
} from "@/features/sixt/client";

import {
  AddOnRequestSchema,
  AddOnOptionsSchema,
  type AddOnRequest,
  type AddOnOptions,
  type AddOnCategory,
  type AddOnPricing,
  type RentalAddOn,
} from "@/types/addon";

const CATEGORY_MAP: Record<string, AddOnCategory> = {
  UF: "cross_border",
  AD: "additional_driver",
  BS: "baby_seat",
  CS: "child_seat",
  BO: "booster_seat",
  SC: "snow_chains",
  SR: "ski_rack",
  NG: "navigation",
  VB: "pet_travel",
  FF: "refueling",
  M1: "priority_service",
  C2: "terminal_drop_off",
  LD: "protection",
  BQ: "protection",
  TG: "protection",
  BF: "protection",
  BE: "protection",
  BC: "protection",
};

const RawAddOnSchema = z.object({
  charge_code: z.string().min(1),

  name: z.string().optional(),

  title: z.string().optional(),

  description: z.string().nullish(),

  price: z.number()
    .finite()
    .nonnegative()
    .optional(),

  price_label: z.string().nullish(),

  is_selected: z.boolean(),

  is_protection: z.boolean().optional(),

  quantity: z.number()
    .int()
    .nonnegative()
    .nullish(),

  min_quantity: z.number()
    .int()
    .nonnegative()
    .nullish(),

  max_quantity: z.number()
    .int()
    .nonnegative()
    .nullish(),

  icon_id: z.string().nullish(),

  icon_url: z.string().nullish(),
}).passthrough();

const RawResponseSchema = z.object({
  booking_id: z.string().min(1),

  currency: z.string().length(3),

  total_price: z.string(),

  add_ons:
    z.array(RawAddOnSchema).optional(),

  addons:
    z.array(RawAddOnSchema).optional(),

  product_options:
    z.array(RawAddOnSchema).optional(),

  next_step: z.string().nullish(),
}).passthrough();

const SummaryQuantitySchema = z.object({
  booking_id: z.string().min(1),

  currency: z.string().length(3),

  total_price: z.string(),

  add_ons: z.array(
    z.object({
      charge_code: z.string().min(1),

      quantity: z.number()
        .int()
        .positive()
        .nullish(),
    }).passthrough()
  ),

  next_step: z.string().nullish(),
}).passthrough();

type RawAddOn = z.infer<typeof RawAddOnSchema>;

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeSelectedQuantity(
  item: RawAddOn
): number | null {
  if (!item.is_selected) {
    if (
      item.quantity !== undefined &&
      item.quantity !== null &&
      item.quantity > 0
    ) {
      throw new Error(
        `Inconsistent add-on selection: ${item.charge_code}`
      );
    }

    return 0;
  }

  if (
    item.quantity !== undefined &&
    item.quantity !== null
  ) {
    if (item.quantity === 0) {
      throw new Error(
        `Selected add-on has zero quantity: ${item.charge_code}`
      );
    }

    return item.quantity;
  }

  // Single-unit extras have an unambiguous
  // quantity when selected.

  if (item.max_quantity === 1) {
    return 1;
  }

  // Multi-unit quantities must be verified
  // through the provider booking summary.

  return null;
}

function normalizePricing(
  label: string | null,
  rawPrice: number | undefined,
  currency: string
): AddOnPricing {
  const unknown: AddOnPricing = {
    amount: null,
    unit: "unknown",
    label,
  };

  if (!label) return unknown;

  const match = label.trim().match(
    /^(\d+(?:\.\d{1,2})?)\s+([A-Z]{3})\s*\/\s*(.+)$/i
  );

  if (!match) return unknown;

  const amount = Number(match[1]);

  const labelCurrency =
    match[2].toUpperCase();

  const suffix =
    match[3].trim().toLowerCase();

  if (labelCurrency !== currency) {
    return unknown;
  }

  if (
    rawPrice !== undefined &&
    roundMoney(rawPrice) !== roundMoney(amount)
  ) {
    return unknown;
  }

  let unit: AddOnPricing["unit"] =
    "unknown";

  if (suffix === "day") {
    unit = "per_day";
  } else if (suffix === "one-time") {
    unit = "one_time";
  } else if (suffix === "day & driver") {
    unit = "per_day_per_driver";
  }

  return {
    amount: {
      amount,
      currency,
    },

    unit,

    label,
  };
}

export function normalizeAddOnOptions(
  raw: unknown
): AddOnOptions {
  const response =
    RawResponseSchema.parse(raw);

  const currency =
    response.currency.toUpperCase();

  const totalMatch =
    response.total_price.trim().match(
      /^(\d+(?:\.\d{1,2})?)\s+([A-Z]{3})$/i
    );

  if (
    !totalMatch ||
    totalMatch[2].toUpperCase() !== currency
  ) {
    throw new Error(
      "Unable to verify add-on booking total."
    );
  }

  const rawAddOns =
    response.add_ons ??
    response.addons ??
    response.product_options;

  if (!rawAddOns) {
    throw new Error(
      "SIXT response contains no recognized add-on collection."
    );
  }

  const addOns: RentalAddOn[] =
    rawAddOns.map((item) => {
      const mappedCategory =
        CATEGORY_MAP[item.charge_code] ??
        "other";

      const isProtection =
        item.is_protection === true ||
        mappedCategory === "protection";

      const name =
        item.name ?? item.title;

      if (!name) {
        throw new Error(
          `Missing add-on name: ${item.charge_code}`
        );
      }

      return {
        id: item.charge_code,

        name,

        description:
          item.description ?? null,

        category: isProtection
          ? "protection"
          : mappedCategory,

        pricing: normalizePricing(
          item.price_label ?? null,
          item.price,
          currency
        ),

        isSelected:
          item.is_selected,

        selectedQuantity:
          normalizeSelectedQuantity(item),

        minimumQuantity:
          item.min_quantity ?? null,

        maximumQuantity:
          item.max_quantity ?? null,

        isProtection,

        iconId:
          item.icon_id ?? null,

        iconUrl:
          item.icon_url ?? null,
      };
    });

  return AddOnOptionsSchema.parse({
    bookingId: response.booking_id,

    currency,

    currentTotalPrice: {
      amount: Number(totalMatch[1]),
      currency,
    },

    addOns,

    selectedAddOns: addOns
      .filter((item) => item.isSelected)
      .map((item) => ({
        addOnId: item.id,

        quantity: item.selectedQuantity,
      })),

    nextStep:
      response.next_step ?? null,

    retrievedAt:
      new Date().toISOString(),
  });
}

// ========================================
// AUTHORITATIVE QUANTITY RECONCILIATION
// ========================================

export function reconcileAddOnQuantities(
  options: AddOnOptions,
  rawSummary: unknown
): AddOnOptions {
  const summary =
    SummaryQuantitySchema.parse(rawSummary);

  if (
    summary.booking_id !== options.bookingId
  ) {
    throw new Error(
      "Booking summary identity mismatch."
    );
  }

  const summaryCurrency =
    summary.currency.toUpperCase();

  if (
    summaryCurrency !== options.currency
  ) {
    throw new Error(
      "Booking summary currency mismatch."
    );
  }

  const totalMatch =
    summary.total_price.trim().match(
      /^(\d+(?:\.\d{1,2})?)\s+([A-Z]{3})$/i
    );

  if (
    !totalMatch ||
    totalMatch[2].toUpperCase() !== options.currency
  ) {
    throw new Error(
      "Unable to verify booking summary total."
    );
  }

  const summaryTotal =
    Number(totalMatch[1]);

  if (
    roundMoney(summaryTotal) !==
    roundMoney(options.currentTotalPrice.amount)
  ) {
    throw new Error(
      "Booking total changed during add-on verification."
    );
  }

  const summaryAddOns =
    new Map<string, number | null>();

  for (const item of summary.add_ons) {
    if (
      summaryAddOns.has(item.charge_code)
    ) {
      throw new Error(
        `Duplicate summary add-on: ${item.charge_code}`
      );
    }

    summaryAddOns.set(
      item.charge_code,
      item.quantity ?? null
    );
  }

  const addOns = options.addOns.map(
    (addon): RentalAddOn => {
      if (addon.isProtection) {
        return addon;
      }

      const existsInSummary =
        summaryAddOns.has(addon.id);

      const summaryQuantity =
        summaryAddOns.get(addon.id);

      if (!addon.isSelected) {
        if (existsInSummary) {
          throw new Error(
            `Inconsistent add-on selection: ${addon.id}`
          );
        }

        return addon;
      }

      if (!existsInSummary) {
        throw new Error(
          `Selected add-on missing from booking summary: ${addon.id}`
        );
      }

      if (
        summaryQuantity === undefined ||
        summaryQuantity === null
      ) {
        // Preserve existing verified quantities.
        // Never invent a missing multi-unit quantity.

        return addon;
      }

      if (
        addon.selectedQuantity !== null &&
        addon.selectedQuantity !== summaryQuantity
      ) {
        throw new Error(
          `Conflicting add-on quantity: ${addon.id}`
        );
      }

      if (
        addon.maximumQuantity !== null &&
        summaryQuantity > addon.maximumQuantity
      ) {
        throw new Error(
          `Summary quantity exceeds maximum: ${addon.id}`
        );
      }

      if (
        addon.minimumQuantity !== null &&
        summaryQuantity < addon.minimumQuantity
      ) {
        throw new Error(
          `Summary quantity below minimum: ${addon.id}`
        );
      }

      return {
        ...addon,

        selectedQuantity:
          summaryQuantity,
      };
    }
  );

  // Reject unexpected non-protection extras.

  for (const id of summaryAddOns.keys()) {
    const addon = addOns.find(
      (item) => item.id === id
    );

    if (
      !addon &&
      CATEGORY_MAP[id] !== "protection"
    ) {
      throw new Error(
        `Unexpected booking summary add-on: ${id}`
      );
    }
  }

  return AddOnOptionsSchema.parse({
    ...options,

    addOns,

    selectedAddOns: addOns
      .filter((item) => item.isSelected)
      .map((item) => ({
        addOnId: item.id,

        quantity: item.selectedQuantity,
      })),

    currentTotalPrice: {
      amount: summaryTotal,

      currency: options.currency,
    },

    nextStep:
      summary.next_step ??
      options.nextStep,

    retrievedAt:
      new Date().toISOString(),
  });
}

// ========================================
// LIVE SIXT ADD-ON DISCOVERY
// ========================================

export async function getSixtAddOns(
  input: AddOnRequest
): Promise<AddOnOptions> {
  const request =
    AddOnRequestSchema.parse(input);

  return withSixtClient(async (client) => {
    const args: Record<string, unknown> = {
      booking_id: request.bookingId,

      language: request.language,
    };

    if (request.currency) {
      args.currency = request.currency;
    }

    const response = await callSixtTool(
      client,
      "GetAddOns",
      args
    );

    const options =
      normalizeAddOnOptions(
        response.structuredContent
      );

    if (
      options.bookingId !== request.bookingId
    ) {
      throw new Error(
        "Add-on booking ID mismatch."
      );
    }

    if (
      request.currency &&
      options.currency !== request.currency
    ) {
      throw new Error(
        "Add-on currency mismatch."
      );
    }

    const requiresQuantityVerification =
      options.addOns.some(
        (addon) =>
          addon.isSelected &&
          !addon.isProtection &&
          addon.selectedQuantity === null
      );

    // Avoid unnecessary provider calls when
    // all selected quantities are already known.

    if (!requiresQuantityVerification) {
      return options;
    }

    // GetAddOns may omit quantities for
    // multi-unit extras such as additional drivers
    // and child seats.
    //
    // GetBookingSummary exposes the actual
    // configured quantities.

    const summary = await callSixtTool(
      client,
      "GetBookingSummary",
      {
        booking_id: options.bookingId,

        currency: options.currency,

        language: request.language,
      }
    );

    return reconcileAddOnQuantities(
      options,
      summary.structuredContent
    );
  });
}