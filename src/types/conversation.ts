import { z } from "zod";

import {
  RentalLocationSchema,
  RentalBudgetSchema,
  TransmissionSchema,
  LuggageSizeSchema,
  SpacePreferenceSchema,
  ComfortPreferenceSchema,
  PricePrioritySchema,
  DrivingDistanceSchema,
  MileagePreferenceSchema,
  PreferenceStrengthSchema,
  ProtectionPreferenceSchema,
  RiskToleranceSchema,
  MaximumDeductibleSchema,
} from "@/types/rental";

import {
  ProtectionCoverageSchema,
} from "@/types/protection";

export const ProtectionCoverageUpdateSchema =
  z.object({
    coverage: ProtectionCoverageSchema,

    strength: PreferenceStrengthSchema.nullable(),
  }).strict();

export const ConversationUpdatesSchema = z.object({
  pickupLocation: RentalLocationSchema.optional(),
  returnLocation: RentalLocationSchema.optional(),

  pickupDateTime: z.iso.datetime({
    local: true,
    offset: true,
  }).optional(),

  returnDateTime: z.iso.datetime({
    local: true,
    offset: true,
  }).optional(),

  passengerCount: z.number()
    .int()
    .positive()
    .optional(),

  luggageCount: z.number()
    .int()
    .nonnegative()
    .optional(),

  luggageSize: LuggageSizeSchema
    .nullable()
    .optional(),

  budget: RentalBudgetSchema.optional(),

  vehiclePreference: z.string()
    .min(1)
    .nullable()
    .optional(),

  transmission: TransmissionSchema.optional(),

  spacePreference: SpacePreferenceSchema.optional(),

  comfortPreference: ComfortPreferenceSchema.optional(),

  pricePriority: PricePrioritySchema.optional(),

  estimatedDrivingDistance: DrivingDistanceSchema
    .nullable()
    .optional(),

  mileagePreference: MileagePreferenceSchema
    .optional(),

  protectionPreference: ProtectionPreferenceSchema
    .nullable()
    .optional(),

  riskTolerance: RiskToleranceSchema
    .nullable()
    .optional(),

  maximumDeductible: MaximumDeductibleSchema
    .nullable()
    .optional(),

  externalInsurance: z.boolean()
    .nullable()
    .optional(),

  protectionCoverageUpdates: z.array(
    ProtectionCoverageUpdateSchema
  ).refine(
    (updates) =>
      new Set(
        updates.map((item) => item.coverage)
      ).size === updates.length,
    {
      message: "Duplicate protection coverage updates.",
    }
  ).optional(),

  destination: z.string()
    .min(1)
    .optional(),
}).strict();

export const ConversationStrengthsSchema = z.object({
  luggageCount: PreferenceStrengthSchema.optional(),

  luggageSize: PreferenceStrengthSchema.optional(),

  budget: PreferenceStrengthSchema.optional(),

  vehiclePreference: PreferenceStrengthSchema.optional(),

  transmission: PreferenceStrengthSchema.optional(),

  spacePreference: PreferenceStrengthSchema.optional(),

  comfortPreference: PreferenceStrengthSchema.optional(),

  pricePriority: PreferenceStrengthSchema.optional(),

  estimatedDrivingDistance:
    PreferenceStrengthSchema.optional(),

  mileagePreference:
    PreferenceStrengthSchema.optional(),

  protectionPreference:
    PreferenceStrengthSchema.optional(),

  riskTolerance:
    PreferenceStrengthSchema.optional(),

  maximumDeductible:
    PreferenceStrengthSchema.optional(),

  externalInsurance:
    PreferenceStrengthSchema.optional(),
}).strict();

export const ConversationResultSchema = z.object({
  message: z.string(),

  updates: ConversationUpdatesSchema,

  strengths: ConversationStrengthsSchema.default({}),

  additionalPreferences: z.array(
    z.object({
      description: z.string().min(1),
      strength: PreferenceStrengthSchema,
    })
  ),
});

export type ProtectionCoverageUpdate = z.infer<
  typeof ProtectionCoverageUpdateSchema
>;

export type ConversationUpdates = z.infer<
  typeof ConversationUpdatesSchema
>;

export type ConversationStrengths = z.infer<
  typeof ConversationStrengthsSchema
>;

export type ConversationResult = z.infer<
  typeof ConversationResultSchema
>;