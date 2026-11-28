import assert from "node:assert/strict";

import {
  RentalOfferSearchResultSchema,
} from "../src/types/offer";

import {
  BookingDraftSchema,
} from "../src/types/booking";

const BASE_URL =
  process.env.TEST_BASE_URL ??
  "http://localhost:3000";

async function post(
  path: string,
  body: unknown
) {
  const response = await fetch(
    `${BASE_URL}${path}`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(body),
    }
  );

  const data = await response.json();

  assert.ok(
    response.ok,
    `${path} failed: ${JSON.stringify(data)}`
  );

  assert.equal(data.success, true);

  return data;
}

async function main() {
  console.log(
    "\n=== BOOKING FOUNDATION TEST ===\n"
  );

  console.log(
    "STEP 1: Searching for available offers..."
  );

  const pickupDate = new Date();
  pickupDate.setUTCDate(
    pickupDate.getUTCDate() + 14
  );

  const returnDate = new Date(pickupDate);
  returnDate.setUTCDate(
    returnDate.getUTCDate() + 4
  );

  const searchResponse = await post(
    "/api/sixt/offers",
    {
      pickupQuery: "Munich Airport",
      pickupStationId: "BRANCH:11",

      returnQuery: "Munich Airport",
      returnStationId: "BRANCH:11",

      pickupDate: pickupDate
        .toISOString()
        .slice(0, 10),

      returnDate: returnDate
        .toISOString()
        .slice(0, 10),

      pickupTime: "12:00",
      returnTime: "12:00",

      passengerCount: 2,
      luggageCount: 2,

      language: "en",
    }
  );

  const search =
    RentalOfferSearchResultSchema.parse(
      searchResponse.search
    );

  assert.ok(
    search.offers.length > 0,
    "No rental offers available."
  );

  console.log(
    `Found ${search.offers.length} offers.`
  );

  console.log(
    "\nSTEP 2: Selecting a test offer..."
  );

  const offer = search.offers[0];

  console.table([
    {
      vehicle: offer.title,
      offerId: offer.id,
      matrixId: offer.matrixId,
      price: offer.totalPrice.amount,
      currency: offer.totalPrice.currency,
    },
  ]);

  console.log(
    "\nSTEP 3: Creating booking draft..."
  );

  const bookingResponse = await post(
    "/api/sixt/booking",
    {
      matrixId: offer.matrixId,
      offerId: offer.id,
      currency: offer.totalPrice.currency,
      language: "en",
    }
  );

  const booking = BookingDraftSchema.parse(
    bookingResponse.booking
  );

  assert.equal(
    booking.status,
    "draft"
  );

  assert.equal(
    booking.offerId,
    offer.id
  );

  assert.equal(
    booking.matrixId,
    offer.matrixId
  );

  assert.equal(
    booking.provider,
    "sixt"
  );

  assert.ok(booking.bookingId);

  console.log(
    "\nBOOKING DRAFT"
  );

  console.log(
    JSON.stringify(booking, null, 2)
  );

  console.log(
    "\nBooking draft created successfully."
  );

  console.log(
    "No reservation has been confirmed."
  );

  console.log(
    "\nAll booking foundation tests passed."
  );
}

main().catch((error) => {
  console.error(
    "\nBooking foundation test failed:"
  );

  console.error(error);

  process.exitCode = 1;
});