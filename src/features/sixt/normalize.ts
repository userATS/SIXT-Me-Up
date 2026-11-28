import { z } from "zod";

import {
  RentalOfferSchema,
  RentalOfferSearchResultSchema,
  type RentalOffer,
  type RentalOfferSearchResult,
} from "@/types/offer";

const SixtPriceSchema = z.object({
  display_amount: z.object({
    currency_code: z.string().length(3),
    value: z.number().nonnegative(),
  }),
});

const SixtImageSchema = z.object({
  small_url: z.url().optional(),
  medium_url: z.url().optional(),
  large_url: z.url().optional(),
});

const SixtImageGroupSchema = z.object({
  key: z.string(),
  images: z.array(SixtImageSchema),
});

const SixtRawOfferSchema = z.object({
  offer_id: z.string().min(1),
  offer_matrix_id: z.string().min(1),

  title: z.string().min(1),
  subtitle: z.string(),
  group_type: z.string(),
  body_style: z.string(),

  vehicle_images_v2: z.array(
    SixtImageGroupSchema
  ).optional(),

  transmission_type: z.string(),

  passengers_count: z.number()
    .int().nonnegative(),

  bags_count: z.number()
    .int().nonnegative(),

  is_electric: z.boolean(),
  is_hybrid: z.boolean(),

  price_total: SixtPriceSchema,
  price_per_day: SixtPriceSchema,
});

const SixtRawOfferResponseSchema = z.object({
  offers: z.array(SixtRawOfferSchema),

  offer_matrix_id: z.string().min(1),

  pickup_location: z.string(),
  return_location: z.string(),

  pickup_date_time: z.string(),
  return_date_time: z.string(),

  total_offers: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive(),
  total_pages: z.number().int().nonnegative(),
  has_more: z.boolean(),

  next_step: z.string(),
});

type SixtRawOffer = z.infer<
  typeof SixtRawOfferSchema
>;

function getVehicleImage(
  offer: SixtRawOffer
): string | null {
  const groups = offer.vehicle_images_v2 ?? [];

  const sideview = groups.find(
    (group) => group.key === "sideview"
  );

  const image =
    sideview?.images[0] ??
    groups.find(
      (group) => group.images.length > 0
    )?.images[0];

  return (
    image?.medium_url ??
    image?.large_url ??
    image?.small_url ??
    null
  );
}

function normalizeTransmission(
  value: string
): RentalOffer["transmission"] {
  const normalized = value.toLowerCase().trim();

  if (normalized === "automatic") {
    return "automatic";
  }

  if (normalized === "manual") {
    return "manual";
  }

  return "unknown";
}

function normalizeOffer(
  offer: SixtRawOffer
): RentalOffer {
  return RentalOfferSchema.parse({
    id: offer.offer_id,
    matrixId: offer.offer_matrix_id,

    title: offer.title,
    subtitle: offer.subtitle,

    category: offer.group_type,
    bodyStyle: offer.body_style,

    imageUrl: getVehicleImage(offer),

    transmission: normalizeTransmission(
      offer.transmission_type
    ),

    passengerCount: offer.passengers_count,
    luggageCount: offer.bags_count,

    isElectric: offer.is_electric,
    isHybrid: offer.is_hybrid,

    totalPrice: {
      amount:
        offer.price_total.display_amount.value,

      currency:
        offer.price_total.display_amount.currency_code,
    },

    dailyPrice: {
      amount:
        offer.price_per_day.display_amount.value,

      currency:
        offer.price_per_day.display_amount.currency_code,
    },

    provider: "sixt",
  });
}

export function normalizeSixtOffers(
  raw: unknown
): RentalOfferSearchResult {
  const response =
    SixtRawOfferResponseSchema.parse(raw);

  const offers = response.offers.map(
    normalizeOffer
  );

  if (
    offers.some(
      (offer) =>
        offer.matrixId !== response.offer_matrix_id
    )
  ) {
    throw new Error(
      "Inconsistent SIXT offer matrix."
    );
  }

  return RentalOfferSearchResultSchema.parse({
    matrixId: response.offer_matrix_id,

    pickupLocation: response.pickup_location,
    returnLocation: response.return_location,

    pickupDateTime: response.pickup_date_time,
    returnDateTime: response.return_date_time,

    offers,

    pagination: {
      totalOffers: response.total_offers,
      page: response.page,
      pageSize: response.page_size,
      totalPages: response.total_pages,
      hasMore: response.has_more,
    },

    retrievedAt: new Date().toISOString(),
  });
}