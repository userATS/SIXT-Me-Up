import {
  TripSchema,
  type Trip,
} from "@/types/trip";

import type {
  PreferenceStrength,
} from "@/types/rental";

export function recoverExplicitPreferences(
  trip: Trip,
  text?: string
): Trip {
  if (
    trip.intent === "unclear" ||
    !text?.trim()
  ) {
    return trip;
  }

  const updates = {
    ...trip.rentalPreferences?.updates,
  };

  const strengths = {
    ...trip.rentalPreferences?.strengths,
  };

  const clauses = text
    .split(/(?<=[.!?;])\s+|\n+/)
    .map((clause) =>
      clause.trim().toLowerCase()
    )
    .filter(Boolean);

  function detectStrength(
    clause: string
  ): PreferenceStrength {
    if (
      /\b(must|required|require|need|mandatory|maximum|only|essential)\b/.test(
        clause
      )
    ) {
      return "required";
    }

    return "preferred";
  }

  function isAmbiguous(
    clause: string
  ): boolean {
    return /\b(maybe|might|unless|instead|either|or|if|optional)\b/.test(
      clause
    );
  }

  function isNegated(
    clause: string
  ): boolean {
    return /\b(not|no|without|avoid|never|don't|doesn't|do not)\b/.test(
      clause
    );
  }

  for (const clause of clauses) {
    const strength =
      detectStrength(clause);

    if (isAmbiguous(clause)) {
      continue;
    }

    if (
      updates.estimatedDrivingDistance === undefined &&
      !isNegated(clause) &&
      !/\b(per day|daily|each day|one way|one-way)\b/.test(
        clause
      )
    ) {
      const distance = clause.match(
        /\b(?:drive|driving|distance(?: of)?|travel)\s+(?:(?:about|around|approximately)\s+)?(\d+(?:,\d{3})*(?:\.\d+)?)\s*(km|kilomet(?:er|re)s?|miles?)\b/
      );

      if (distance) {
        const amount = Number(
          distance[1].replaceAll(",", "")
        );

        const kilometers =
          /^miles?$/.test(distance[2])
            ? amount * 1.609344
            : amount;

        if (
          Number.isFinite(kilometers) &&
          kilometers >= 0
        ) {
          updates.estimatedDrivingDistance =
            Math.round(kilometers * 100) / 100;

          strengths.estimatedDrivingDistance =
            "unspecified";
        }
      }
    }

    if (
      !isNegated(clause) &&
      /\bunlimited\s+(?:mileage|kilomet(?:er|re)s?|km)\b/.test(
        clause
      ) &&
      !/\blimited\b/.test(clause)
    ) {
      if (
        updates.mileagePreference === undefined
      ) {
        updates.mileagePreference =
          "unlimited";
      }

      if (
        updates.mileagePreference === "unlimited" &&
        (
          strengths.mileagePreference === undefined ||
          strength === "required"
        )
      ) {
        strengths.mileagePreference =
          strength;
      }
    }

    if (
      !isNegated(clause) &&
      /\bzero\s+deductible\b/.test(clause)
    ) {
      if (
        updates.maximumDeductible === undefined
      ) {
        updates.maximumDeductible = {
          amount: 0,

          currency:
            trip.currency &&
            /^[A-Z]{3}$/.test(trip.currency)
              ? trip.currency
              : null,
        };
      }

      if (
        updates.maximumDeductible?.amount === 0 &&
        (
          strengths.maximumDeductible === undefined ||
          strength === "required"
        )
      ) {
        strengths.maximumDeductible =
          strength;
      }
    }

    if (
      !isNegated(clause) &&
      /\b(?:windshield|windscreen|glass)\s+(?:protection|coverage)\b/.test(
        clause
      )
    ) {
      const coverage = [
        ...(
          updates.protectionCoverageUpdates ??
          []
        ),
      ];

      const existing = coverage.find(
        (item) =>
          item.coverage === "tire_and_glass"
      );

      if (!existing) {
        coverage.push({
          coverage: "tire_and_glass",
          strength,
        });
      } else if (
        existing.strength !== null &&
        existing.strength !== "flexible" &&
        strength === "required"
      ) {
        existing.strength = "required";
      }

      updates.protectionCoverageUpdates =
        coverage;
    }

    if (
      updates.luggageSize === undefined &&
      !isNegated(clause) &&
      /\b(?:small\s+(?:bags|luggage|suitcases)|backpacks)\b/.test(
        clause
      ) &&
      !/\b(?:medium|large|mixed)\b/.test(
        clause
      )
    ) {
      updates.luggageSize = "small";

      strengths.luggageSize =
        "preferred";
    }

    if (
      trip.budget !== null &&
      !isNegated(clause) &&
      /\b(?:maximum|max|strict)\s+(?:rental\s+)?budget\b/.test(
        clause
      )
    ) {
      strengths.budget = "required";
    }
  }

  return TripSchema.parse({
    ...trip,

    rentalPreferences: {
      updates,
      strengths,
    },
  });
}