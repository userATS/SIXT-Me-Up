import { z } from "zod";

import {
  ProtectionCoverageSchema,
} from "@/types/protection";

export const RentalFieldStatusSchema = z.enum([
  "unknown",
  "extracted",
  "suggested",
  "confirmed",
]);

export const RentalFieldSourceSchema = z.enum([
  "lifedrop",
  "conversation",
  "profile",
  "calendar",
  "system",
  "sixt",
]);

export const PreferenceStrengthSchema = z.enum([
  "required",
  "preferred",
  "flexible",
  "unspecified",
]);

function rentalField<T extends z.ZodType>(schema: T) {
  return z.object({
    value: schema.nullable(),
    status: RentalFieldStatusSchema,
    source: RentalFieldSourceSchema.nullable(),
    strength: PreferenceStrengthSchema,
  }).refine(
    (field) => {
      const value = "value" in field
        ? field.value
        : undefined;

      if (field.status === "unknown") {
        return value === null && field.source === null;
      }

      return (
        value !== null &&
        value !== undefined &&
        field.source !== null
      );
    },
    {
      message: "Invalid rental field state.",
    }
  );
}

export const RentalLocationSchema = z.object({
  name: z.string().min(1),
  stationId: z.string().nullable(),
  // Original provider lookup used to discover a selected branch.
  searchQuery: z.string().trim().min(1).max(200).optional(),
});

export const RentalBudgetSchema = z.object({
  amount: z.number().positive(),
  currency: z.string().nullable(),
});

export const TransmissionSchema = z.enum([
  "automatic",
  "manual",
  "any",
]);

export const LuggageSizeSchema = z.enum([
  "small",
  "medium",
  "large",
  "mixed",
]);

export const SpacePreferenceSchema = z.enum([
  "compact",
  "spacious",
  "any",
]);

export const ComfortPreferenceSchema = z.enum([
  "standard",
  "enhanced",
  "any",
]);

export const PricePrioritySchema = z.enum([
  "cheapest",
  "balanced",
  "any",
]);

export const DrivingDistanceSchema = z.number()
  .finite()
  .nonnegative();

export const MileagePreferenceSchema = z.enum([
  "limited",
  "unlimited",
  "any",
]);

// ========================================
// PROTECTION INTELLIGENCE
// ========================================

export const ProtectionPreferenceSchema = z.enum([
  "none",
  "basic",
  "comprehensive",
  "any",
]);

export const RiskToleranceSchema = z.enum([
  "low",
  "medium",
  "high",
]);

export const MaximumDeductibleSchema = z.object({
  amount: z.number()
    .finite()
    .nonnegative(),

  currency: z.string()
    .regex(/^[A-Z]{3}$/)
    .nullable(),
});

export const ProtectionCoveragePreferenceSchema =
  z.object({
    coverage: ProtectionCoverageSchema,

    strength: PreferenceStrengthSchema,

    source: RentalFieldSourceSchema,
  });

export const RentalContextSchema = z.object({
  id: z.string().min(1),

  revision: z.number().int().nonnegative(),

  pickupLocation: rentalField(RentalLocationSchema),

  returnLocation: rentalField(RentalLocationSchema),

  pickupDateTime: rentalField(
    z.iso.datetime({
      local: true,
      offset: true,
    })
  ),

  returnDateTime: rentalField(
    z.iso.datetime({
      local: true,
      offset: true,
    })
  ),

  passengerCount: rentalField(
    z.number().int().positive()
  ),

  luggageCount: rentalField(
    z.number().int().nonnegative()
  ),

  luggageSize: rentalField(LuggageSizeSchema),

  budget: rentalField(RentalBudgetSchema),

  vehiclePreference: rentalField(z.string().min(1)),

  transmission: rentalField(TransmissionSchema),

  spacePreference: rentalField(SpacePreferenceSchema),

  comfortPreference: rentalField(
    ComfortPreferenceSchema
  ),

  pricePriority: rentalField(PricePrioritySchema),

  estimatedDrivingDistance: rentalField(
    DrivingDistanceSchema
  ),

  mileagePreference: rentalField(
    MileagePreferenceSchema
  ),

  protectionPreference: rentalField(
    ProtectionPreferenceSchema
  ),

  riskTolerance: rentalField(
    RiskToleranceSchema
  ),

  maximumDeductible: rentalField(
    MaximumDeductibleSchema
  ),

  externalInsurance: rentalField(
    z.boolean()
  ),

  protectionCoveragePreferences: z.array(
    ProtectionCoveragePreferenceSchema
  ).refine(
    (preferences) =>
      new Set(
        preferences.map(
          (preference) => preference.coverage
        )
      ).size === preferences.length,
    {
      message: "Duplicate protection coverage preferences.",
    }
  ),

  destination: rentalField(z.string().min(1)),

  additionalPreferences: z.array(
    z.object({
      description: z.string().min(1),
      strength: PreferenceStrengthSchema,
      source: RentalFieldSourceSchema,
    })
  ),
});

export type RentalContext = z.infer<
  typeof RentalContextSchema
>;

export type RentalFieldStatus = z.infer<
  typeof RentalFieldStatusSchema
>;

export type RentalFieldSource = z.infer<
  typeof RentalFieldSourceSchema
>;

export type PreferenceStrength = z.infer<
  typeof PreferenceStrengthSchema
>;

export type RentalLocation = z.infer<
  typeof RentalLocationSchema
>;

export type RentalBudget = z.infer<
  typeof RentalBudgetSchema
>;

export type Transmission = z.infer<
  typeof TransmissionSchema
>;

export type LuggageSize = z.infer<
  typeof LuggageSizeSchema
>;

export type SpacePreference = z.infer<
  typeof SpacePreferenceSchema
>;

export type ComfortPreference = z.infer<
  typeof ComfortPreferenceSchema
>;

export type PricePriority = z.infer<
  typeof PricePrioritySchema
>;

export type DrivingDistance = z.infer<
  typeof DrivingDistanceSchema
>;

export type MileagePreference = z.infer<
  typeof MileagePreferenceSchema
>;

export type ProtectionPreference = z.infer<
  typeof ProtectionPreferenceSchema
>;

export type RiskTolerance = z.infer<
  typeof RiskToleranceSchema
>;

export type MaximumDeductible = z.infer<
  typeof MaximumDeductibleSchema
>;

export type ProtectionCoveragePreference = z.infer<
  typeof ProtectionCoveragePreferenceSchema
>;