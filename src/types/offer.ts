import { z } from "zod";

export const OfferPriceSchema = z.object({
  amount: z.number().nonnegative(),
  currency: z.string().length(3),
});

export const RentalOfferSchema = z.object({
  id: z.string().min(1),
  matrixId: z.string().min(1),

  title: z.string().min(1),
  subtitle: z.string(),
  category: z.string(),
  bodyStyle: z.string(),

  imageUrl: z.url().nullable(),

  transmission: z.enum([
    "automatic",
    "manual",
    "unknown",
  ]),

  passengerCount: z.number().int().nonnegative(),
  luggageCount: z.number().int().nonnegative(),

  isElectric: z.boolean(),
  isHybrid: z.boolean(),

  totalPrice: OfferPriceSchema,
  dailyPrice: OfferPriceSchema,

  provider: z.literal("sixt"),
});

export const RentalOfferSearchResultSchema = z.object({
  matrixId: z.string().min(1),

  pickupLocation: z.string(),
  returnLocation: z.string(),

  pickupDateTime: z.string(),
  returnDateTime: z.string(),

  offers: z.array(RentalOfferSchema),
  excludedOffers: z.number().int().nonnegative().default(0),

  pagination: z.object({
    totalOffers: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalPages: z.number().int().nonnegative(),
    hasMore: z.boolean(),
  }),

  retrievedAt: z.iso.datetime(),
});

export type OfferPrice = z.infer<
  typeof OfferPriceSchema
>;

export type RentalOffer = z.infer<
  typeof RentalOfferSchema
>;

export type RentalOfferSearchResult = z.infer<
  typeof RentalOfferSearchResultSchema
>;