import { z } from "zod";

import {
  OfferPriceSchema,
} from "@/types/offer";

// ========================================
// ADD-ON REQUEST
// ========================================

export const AddOnRequestSchema =
  z.object({
    bookingId:
      z.string().trim().min(1),

    currency:
      z.string()
        .regex(/^[A-Z]{3}$/)
        .optional(),

    language:
      z.string()
        .min(2)
        .max(20)
        .default("en"),
  }).strict();

// ========================================
// ADD-ON CATEGORY
// ========================================

export const AddOnCategorySchema =
  z.enum([
    "cross_border",
    "additional_driver",
    "baby_seat",
    "child_seat",
    "booster_seat",
    "snow_chains",
    "ski_rack",
    "navigation",
    "pet_travel",
    "refueling",
    "priority_service",
    "terminal_drop_off",
    "protection",
    "other",
  ]);

// ========================================
// ADD-ON PRICING
// ========================================

export const AddOnPricingUnitSchema =
  z.enum([
    "per_day",
    "one_time",
    "per_day_per_driver",
    "unknown",
  ]);

export const AddOnPricingSchema =
  z.object({
    amount:
      OfferPriceSchema.nullable(),

    unit:
      AddOnPricingUnitSchema,

    label:
      z.string().nullable(),
  });

// ========================================
// NORMALIZED ADD-ON
// ========================================

export const RentalAddOnSchema =
  z.object({
    id:
      z.string().min(1),

    name:
      z.string().min(1),

    description:
      z.string().nullable(),

    category:
      AddOnCategorySchema,

    pricing:
      AddOnPricingSchema,

    isSelected:
      z.boolean(),

    selectedQuantity:
      z.number()
        .int()
        .nonnegative()
        .nullable(),

    minimumQuantity:
      z.number()
        .int()
        .nonnegative()
        .nullable(),

    maximumQuantity:
      z.number()
        .int()
        .nonnegative()
        .nullable(),

    isProtection:
      z.boolean(),

    iconId:
      z.string().nullable(),

    iconUrl:
      z.url().nullable(),
  }).superRefine((addon, ctx) => {
    if (
      addon.minimumQuantity !== null &&
      addon.maximumQuantity !== null &&
      addon.minimumQuantity >
        addon.maximumQuantity
    ) {
      ctx.addIssue({
        code: "custom",

        path: ["maximumQuantity"],

        message:
          "Maximum quantity cannot be lower than minimum quantity.",
      });
    }

    if (
      addon.selectedQuantity !== null
    ) {
      if (
        addon.isSelected &&
        addon.selectedQuantity === 0
      ) {
        ctx.addIssue({
          code: "custom",

          path: ["selectedQuantity"],

          message:
            "A selected add-on must have a positive quantity.",
        });
      }

      if (
        !addon.isSelected &&
        addon.selectedQuantity > 0
      ) {
        ctx.addIssue({
          code: "custom",

          path: ["selectedQuantity"],

          message:
            "An unselected add-on cannot have a positive quantity.",
        });
      }

      if (
        addon.maximumQuantity !== null &&
        addon.selectedQuantity >
          addon.maximumQuantity
      ) {
        ctx.addIssue({
          code: "custom",

          path: ["selectedQuantity"],

          message:
            "Selected quantity exceeds the maximum quantity.",
        });
      }
    }

    if (
      addon.isProtection &&
      addon.category !== "protection"
    ) {
      ctx.addIssue({
        code: "custom",

        path: ["category"],

        message:
          "Protection add-ons must use the protection category.",
      });
    }
  });

// ========================================
// SELECTED ADD-ON
// ========================================

export const SelectedAddOnSchema =
  z.object({
    addOnId:
      z.string().min(1),

    quantity:
      z.number()
        .int()
        .positive()
        .nullable(),
  });

// ========================================
// NORMALIZED ADD-ON OPTIONS
// ========================================

export const AddOnOptionsSchema =
  z.object({
    bookingId:
      z.string().min(1),

    currency:
      z.string().regex(/^[A-Z]{3}$/),

    currentTotalPrice:
      OfferPriceSchema,

    addOns:
      z.array(RentalAddOnSchema),

    selectedAddOns:
      z.array(SelectedAddOnSchema),

    nextStep:
      z.string().nullable(),

    retrievedAt:
      z.iso.datetime(),
  }).superRefine((options, ctx) => {
    const ids =
      options.addOns.map(
        (addon) => addon.id
      );

    if (
      new Set(ids).size !== ids.length
    ) {
      ctx.addIssue({
        code: "custom",

        path: ["addOns"],

        message:
          "Duplicate add-on IDs are not allowed.",
      });
    }

    if (
      options.currentTotalPrice.currency !==
      options.currency
    ) {
      ctx.addIssue({
        code: "custom",

        path: ["currentTotalPrice"],

        message:
          "Booking total currency does not match the booking currency.",
      });
    }

    const selectedIds =
      new Set<string>();

    for (
      const selected of
      options.selectedAddOns
    ) {
      if (
        selectedIds.has(
          selected.addOnId
        )
      ) {
        ctx.addIssue({
          code: "custom",

          path: ["selectedAddOns"],

          message:
            "Duplicate selected add-ons are not allowed.",
        });
      }

      selectedIds.add(
        selected.addOnId
      );

      const addon =
        options.addOns.find(
          (item) =>
            item.id ===
            selected.addOnId
        );

      if (
        !addon ||
        !addon.isSelected
      ) {
        ctx.addIssue({
          code: "custom",

          path: ["selectedAddOns"],

          message:
            "Selected add-on does not match the available options.",
        });

        continue;
      }

      if (
        addon.selectedQuantity !==
        selected.quantity
      ) {
        ctx.addIssue({
          code: "custom",

          path: ["selectedAddOns"],

          message:
            "Selected add-on quantity does not match the available options.",
        });
      }
    }

    for (
      const addon of options.addOns
    ) {
      if (
        addon.isSelected &&
        !selectedIds.has(addon.id)
      ) {
        ctx.addIssue({
          code: "custom",

          path: ["selectedAddOns"],

          message:
            "A selected add-on is missing from the selection list.",
        });
      }

      if (
        addon.pricing.amount !== null &&
        addon.pricing.amount.currency !==
          options.currency
      ) {
        ctx.addIssue({
          code: "custom",

          path: ["addOns"],

          message:
            "Add-on price currency does not match the booking currency.",
        });
      }
    }
  });

// ========================================
// EXPORTED TYPES
// ========================================

export type AddOnRequest =
  z.infer<
    typeof AddOnRequestSchema
  >;

export type AddOnCategory =
  z.infer<
    typeof AddOnCategorySchema
  >;

export type AddOnPricingUnit =
  z.infer<
    typeof AddOnPricingUnitSchema
  >;

export type AddOnPricing =
  z.infer<
    typeof AddOnPricingSchema
  >;

export type RentalAddOn =
  z.infer<
    typeof RentalAddOnSchema
  >;

export type SelectedAddOn =
  z.infer<
    typeof SelectedAddOnSchema
  >;

export type AddOnOptions =
  z.infer<
    typeof AddOnOptionsSchema
  >;