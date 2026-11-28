import assert from "node:assert/strict";

import {
  createEmptyContext,
} from "../src/features/intelligence/context";

import {
  updateRentalField,
} from "../src/features/intelligence/state";

import {
  RecommendationResultSchema,
} from "../src/types/recommendation";

let context = createEmptyContext();

context = updateRentalField(
  context,
  "pickupLocation",
  {
    name: "Munich Airport",
    stationId: null,
  }
);

context = updateRentalField(
  context,
  "returnLocation",
  {
    name: "Munich Airport",
    stationId: null,
  }
);

context = updateRentalField(
  context,
  "pickupDateTime",
  "2026-12-10T12:55:00"
);

context = updateRentalField(
  context,
  "returnDateTime",
  "2026-12-14T15:30:00"
);

context = updateRentalField(
  context,
  "passengerCount",
  2,
  { strength: "required" }
);

context = updateRentalField(
  context,
  "luggageCount",
  2,
  { strength: "required" }
);

context = updateRentalField(
  context,
  "budget",
  {
    amount: 400,
    currency: "EUR",
  },
  { strength: "required" }
);

context = updateRentalField(
  context,
  "transmission",
  "automatic",
  { strength: "preferred" }
);

async function requestRecommendation(
  rentalContext: typeof context
) {
  const response = await fetch(
    "http://localhost:3000/api/rental/recommend",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        context: rentalContext,
      }),
    }
  );

  const data = await response.json();

  assert.ok(
    response.ok && data.success,
    JSON.stringify(data)
  );

  return RecommendationResultSchema.parse(
    data.recommendation
  );
}

async function main() {
  console.log(
    "\nTEST 1 — Automatic airport recommendation"
  );

  const result =
    await requestRecommendation(context);

  console.log("Status:", result.status);

  assert.equal(
    result.status,
    "ready"
  );

  if (result.status !== "ready") {
    throw new Error(
      JSON.stringify(result)
    );
  }

  const recommended =
    result.matching.recommended;

  assert.ok(recommended);

  console.log(
    "\nRecommended:",
    recommended.offer.title
  );

  console.log(
    "Price:",
    recommended.offer.totalPrice
  );

  console.log(
    "Evaluated offers:",
    result.matching.evaluatedCount
  );

  console.log(
    "Total available:",
    result.search.pagination.totalOffers
  );

  console.log(
    "\nReasons:",
    recommended.reasons
  );

  console.log(
    "\nTEST 2 — Ambiguous city location"
  );

  const cityContext = updateRentalField(
    context,
    "pickupLocation",
    {
      name: "Munich",
      stationId: null,
    }
  );

  const cityResult =
    await requestRecommendation(cityContext);

  assert.equal(
    cityResult.status,
    "location_required"
  );

  if (
    cityResult.status === "location_required"
  ) {
    console.table(
      cityResult.stations.map(
        (station) => ({
          id: station.id,
          name: station.name,
        })
      )
    );
  }

  console.log(
    "\nTEST 3 — Missing rental information"
  );

  const emptyResult =
    await requestRecommendation(
      createEmptyContext()
    );

  assert.equal(
    emptyResult.status,
    "information_required"
  );

  console.log(
    "\nAll recommendation tests passed."
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});