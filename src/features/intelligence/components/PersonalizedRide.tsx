"use client";

import { useState } from "react";

import {
  ArrowRight,
  Briefcase,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  Info,
  LoaderCircle,
  MapPin,
  Settings2,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

import type {
  RecommendationResult,
} from "@/types/recommendation";

import type {
  SixtStation,
} from "@/types/sixt";

import type {
  MatchedOffer,
} from "@/types/matching";

import type {
  RentalOfferSearchResult,
} from "@/types/offer";

interface PersonalizedRideProps {
  recommendation: RecommendationResult | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  locationOnly?: boolean;

  onSelectStation: (
    field: "pickupLocation" | "returnLocation",
    station: SixtStation,
    query: string
  ) => void;
}

function formatPrice(
  amount: number,
  currency: string
) {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency,
  }).format(amount);
}

function formatRentalDate(value: string) {
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})/
  );

  if (!match) {
    return value;
  }

  const date = new Date(
    Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3])
    )
  );

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

function formatRentalTime(value: string) {
  const match = value.match(
    /[T ](\d{2}:\d{2})/
  );

  return match?.[1] ?? "";
}

function formatRentalPeriod(
  pickup: string,
  returnDate: string
) {
  const pickupYear = pickup.slice(0, 4);
  const returnYear = returnDate.slice(0, 4);

  const start = formatRentalDate(pickup);
  const end = formatRentalDate(returnDate);

  if (pickupYear !== returnYear) {
    return `${start} ${pickupYear} – ${end} ${returnYear}`;
  }

  return `${start} – ${end}`;
}

function VehicleImage({
  offer,
  compact = false,
}: {
  offer: MatchedOffer["offer"];
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  const size = compact
    ? "h-24 w-32 sm:h-28 sm:w-40"
    : "h-40 w-full sm:h-48";

  if (!offer.imageUrl || failed) {
    return (
      <div
        className={`flex items-center justify-center ${size}`}
      >
        <CarFront
          size={compact ? 42 : 72}
          className="text-[#a3a3a3]"
        />
      </div>
    );
  }

  return (
    <img
      src={offer.imageUrl}
      alt={offer.title}
      onError={() => setFailed(true)}
      className={`${size} object-contain`}
    />
  );
}

function VehicleSpecifications({
  offer,
}: {
  offer: MatchedOffer["offer"];
}) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">

      <div className="flex items-center gap-1.5">
        <Users
          size={16}
          className="text-[#a3a3a3]"
        />
        {offer.passengerCount} seats
      </div>

      <div className="flex items-center gap-1.5">
        <Briefcase
          size={16}
          className="text-[#a3a3a3]"
        />
        {offer.luggageCount} bags
      </div>

      <div className="flex items-center gap-1.5 capitalize">
        <Settings2
          size={16}
          className="text-[#a3a3a3]"
        />

        {offer.transmission === "unknown"
          ? "Transmission unverified"
          : offer.transmission}
      </div>

      {offer.isElectric && (
        <div className="flex items-center gap-1.5">
          <Zap
            size={16}
            className="text-[#a3a3a3]"
          />
          Electric
        </div>
      )}

      {!offer.isElectric && offer.isHybrid && (
        <div className="flex items-center gap-1.5">
          <Zap
            size={16}
            className="text-[#a3a3a3]"
          />
          Hybrid
        </div>
      )}

    </div>
  );
}

function RentalDetails({
  search,
}: {
  search: RentalOfferSearchResult;
}) {
  const sameStation =
    search.pickupLocation === search.returnLocation;

  const pickupTime = formatRentalTime(
    search.pickupDateTime
  );

  const returnTime = formatRentalTime(
    search.returnDateTime
  );

  return (
    <div className="space-y-4 border-t border-[#333333] pt-4">

      {sameStation ? (
        <div className="flex items-start gap-3">

          <MapPin
            size={18}
            className="mt-0.5 shrink-0 text-[#ff5000]"
          />

          <div>
            <p className="text-sm font-medium">
              {search.pickupLocation}
            </p>

            <p className="mt-0.5 text-xs text-[#a3a3a3]">
              Pickup &amp; return
            </p>
          </div>

        </div>
      ) : (
        <>
          <div className="flex items-start gap-3">

            <MapPin
              size={18}
              className="mt-0.5 shrink-0 text-[#ff5000]"
            />

            <div>
              <p className="text-sm font-medium">
                {search.pickupLocation}
              </p>

              <p className="mt-0.5 text-xs text-[#a3a3a3]">
                Pickup
              </p>
            </div>

          </div>

          <div className="flex items-start gap-3">

            <MapPin
              size={18}
              className="mt-0.5 shrink-0 text-[#ff5000]"
            />

            <div>
              <p className="text-sm font-medium">
                {search.returnLocation}
              </p>

              <p className="mt-0.5 text-xs text-[#a3a3a3]">
                Return
              </p>
            </div>

          </div>
        </>
      )}

      <div className="flex items-start gap-3">

        <CalendarDays
          size={18}
          className="mt-0.5 shrink-0 text-[#ff5000]"
        />

        <div>
          <p className="text-sm font-medium">
            {formatRentalPeriod(
              search.pickupDateTime,
              search.returnDateTime
            )}
          </p>

          <p className="mt-0.5 text-xs text-[#a3a3a3]">
            {pickupTime} pickup
            {" · "}
            {returnTime} return
          </p>
        </div>

      </div>

    </div>
  );
}

// ========================================
// DYNAMIC MATCH EXPLANATIONS
// ========================================

const PERSONALIZED_REASON_CODES = [
  "extra_luggage_capacity",
  "extra_space",
  "compact_vehicle",
  "comfort_candidate",
] as const;

function getPersonalizedReasons(
  match: MatchedOffer
): string[] {
  return PERSONALIZED_REASON_CODES.flatMap(
    (code) => {
      const reason = match.reasons.find(
        (item) =>
          item.code === code &&
          item.type === "match"
      );

      return reason
        ? [reason.message]
        : [];
    }
  );
}

function getMatchSummary(
  match: MatchedOffer
): string | null {
  const codes = new Set(
    match.reasons
      .filter((reason) => reason.type === "match")
      .map((reason) => reason.code)
  );

  const highlights: string[] = [];

  if (
    codes.has("passenger_capacity") &&
    codes.has("luggage_capacity")
  ) {
    highlights.push(
      "your passenger and listed luggage capacity needs"
    );
  } else {
    if (codes.has("passenger_capacity")) {
      highlights.push(
        "your passenger requirements"
      );
    }

    if (codes.has("luggage_capacity")) {
      highlights.push(
        "your listed luggage capacity needs"
      );
    }
  }

  if (
    codes.has("transmission_match") ||
    codes.has("category_match")
  ) {
    highlights.push(
      "your vehicle preferences"
    );
  }

  if (codes.has("within_budget")) {
    highlights.push(
      "your rental budget"
    );
  }

  if (highlights.length === 0) {
    return null;
  }

  const summary = new Intl.ListFormat("en", {
    style: "long",
    type: "conjunction",
  }).format(highlights);

  return `Matches ${summary}.`;
}

function getTradeoffMessages(
  match: MatchedOffer
): string[] {
  return [
    ...new Set(
      match.reasons
        .filter(
          (reason) =>
            reason.type === "tradeoff"
        )
        .map(
          (reason) => reason.message
        )
    ),
  ];
}

function MatchExplanation({
  match,
}: {
  match: MatchedOffer;
}) {
  const personalizedReasons =
    getPersonalizedReasons(match);

  const summary =
    getMatchSummary(match);

  const tradeoffs =
    getTradeoffMessages(match);

  const primaryReason =
    personalizedReasons[0] ??
    summary;

  const secondaryReasons =
    personalizedReasons.slice(1);

  if (
    !primaryReason &&
    tradeoffs.length === 0
  ) {
    return null;
  }

  return (
    <div className="space-y-3 border-t border-[#333333] pt-4">

      {primaryReason && (
        <div className="flex items-start gap-2">

          {personalizedReasons.length > 0 ? (
            <Sparkles
              size={16}
              className="mt-0.5 shrink-0 text-[#ff5000]"
            />
          ) : (
            <Check
              size={16}
              className="mt-0.5 shrink-0 text-[#ff5000]"
            />
          )}

          <p className="text-sm leading-relaxed">
            {primaryReason}
          </p>

        </div>
      )}

      {secondaryReasons.map((reason) => (
        <div
          key={reason}
          className="flex items-start gap-2"
        >
          <Sparkles
            size={16}
            className="mt-0.5 shrink-0 text-[#ff5000]"
          />

          <p className="text-sm leading-relaxed text-[#a3a3a3]">
            {reason}
          </p>
        </div>
      ))}

      {personalizedReasons.length > 0 &&
        summary && (
          <p className="text-xs leading-relaxed text-[#a3a3a3]">
            {summary}
          </p>
        )}

      {tradeoffs.length > 0 && (
        <div className="space-y-2 rounded-xl bg-[#262626] p-3">

          {tradeoffs.map((message) => (
            <div
              key={message}
              className="flex items-start gap-2"
            >
              <Info
                size={15}
                className="mt-0.5 shrink-0 text-[#a3a3a3]"
              />

              <p className="text-xs leading-relaxed text-[#a3a3a3]">
                {message}
              </p>
            </div>
          ))}

        </div>
      )}

    </div>
  );
}

// ========================================
// RECOMMENDED RIDE
// ========================================

function RideCard({
  match,
  search,
}: {
  match: MatchedOffer;
  search: RentalOfferSearchResult;
}) {
  const offer = match.offer;

  return (
    <div className="space-y-4 rounded-2xl border border-[#333333] bg-[#1c1c1c] p-5 sm:p-6">

      <div className="flex items-center gap-2 text-[#ff5000]">

        <Sparkles size={16} />

        <span className="text-xs font-medium uppercase tracking-wider">
          Matched to your plans
        </span>

      </div>

      <VehicleImage
        key={`${offer.id}:${offer.imageUrl}`}
        offer={offer}
      />

      <div className="flex flex-wrap items-start justify-between gap-3">

        <div>
          <h2 className="text-2xl font-semibold">
            {offer.title}
          </h2>

          <p className="mt-1 text-sm text-[#a3a3a3]">
            or similar
          </p>
        </div>

        <div className="text-right">

          <p className="text-2xl font-semibold sm:text-3xl">
            {formatPrice(
              offer.totalPrice.amount,
              offer.totalPrice.currency
            )}
          </p>

          <p className="mt-1 text-xs text-[#a3a3a3]">
            Rental offer total
          </p>

        </div>

      </div>

      <VehicleSpecifications offer={offer} />

      <RentalDetails search={search} />

      <MatchExplanation match={match} />

      <p className="text-xs leading-relaxed text-[#a3a3a3]">
        Final price depends on rental configuration
        and booking conditions.
      </p>

    </div>
  );
}

// ========================================
// ALTERNATIVE RIDES
// ========================================

function AlternativeRide({
  match,
}: {
  match: MatchedOffer;
}) {
  const offer = match.offer;

  const personalizedReasons =
    getPersonalizedReasons(match);

  const tradeoffs =
    getTradeoffMessages(match);

  return (
    <div className="space-y-3 rounded-xl bg-[#1c1c1c] p-3">

      <div className="flex items-center gap-3">

        <div className="shrink-0">
          <VehicleImage
            key={`${offer.id}:${offer.imageUrl}`}
            offer={offer}
            compact
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2">

          <p className="text-sm font-medium sm:text-base">
            {offer.title}
          </p>

          <p className="text-xs text-[#a3a3a3]">
            or similar
          </p>

          <p className="text-xs text-[#a3a3a3]">
            {offer.passengerCount} seats
            {" · "}
            {offer.luggageCount} bags
            {" · "}

            <span className="capitalize">
              {offer.transmission === "unknown"
                ? "Transmission unverified"
                : offer.transmission}
            </span>
          </p>

          <p className="font-semibold">
            {formatPrice(
              offer.totalPrice.amount,
              offer.totalPrice.currency
            )}
          </p>

          <p className="text-xs text-[#a3a3a3]">
            Rental offer total
          </p>

        </div>

      </div>

      {personalizedReasons[0] && (
        <div className="flex items-start gap-2">

          <Sparkles
            size={14}
            className="mt-0.5 shrink-0 text-[#ff5000]"
          />

          <p className="text-xs leading-relaxed text-[#a3a3a3]">
            {personalizedReasons[0]}
          </p>

        </div>
      )}

      {tradeoffs.map((message) => (
        <div
          key={message}
          className="flex items-start gap-2"
        >
          <Info
            size={14}
            className="mt-0.5 shrink-0 text-[#a3a3a3]"
          />

          <p className="text-xs leading-relaxed text-[#a3a3a3]">
            {message}
          </p>
        </div>
      ))}

    </div>
  );
}

// ========================================
// NO MATCH EXPLANATIONS
// ========================================

const REJECTION_EXPLANATIONS: Record<
  string,
  string
> = {
  insufficient_seats:
    "Some vehicles have too few seats.",

  insufficient_luggage:
    "Some vehicles have insufficient listed luggage capacity.",

  transmission_mismatch:
    "Some vehicles do not match your required transmission.",

  category_mismatch:
    "Some vehicles do not match your required vehicle category.",

  over_budget:
    "Some rental offers exceed your budget.",

  budget_currency_unknown:
    "Your budget could not be compared with the offer currency.",

  luggage_size_unverified:
    "Exact suitcase dimensions and fit cannot be verified.",

  compact_preference_mismatch:
    "Some vehicles do not match your required compact category.",

  space_requirement_unverified:
    "Exact cabin and luggage space cannot be verified.",

  comfort_requirement_unverified:
    "Your required comfort features cannot be verified.",
};

function getRejectionExplanations(
  rejected: MatchedOffer[]
): string[] {
  const codes = new Set(
    rejected.flatMap((item) =>
      item.reasons
        .filter(
          (reason) =>
            reason.type === "requirement"
        )
        .map(
          (reason) => reason.code
        )
    )
  );

  return Object.entries(
    REJECTION_EXPLANATIONS
  )
    .filter(([code]) => codes.has(code))
    .map(([, message]) => message);
}

function NoMatchCard({
  recommendation,
}: {
  recommendation: Extract<
    RecommendationResult,
    { status: "no_match" }
  >;
}) {
  const explanations =
    getRejectionExplanations(
      recommendation.matching.rejected
    );

  return (
    <div className="space-y-3 rounded-2xl border border-[#333333] bg-[#1c1c1c] p-5">

      <p className="font-medium">
        Let&apos;s find another option.
      </p>

      <p className="text-sm leading-relaxed text-[#a3a3a3]">
        {recommendation.message}
      </p>

      {explanations.length > 0 && (
        <div className="space-y-2 rounded-xl bg-[#262626] p-3">

          <p className="text-xs font-medium">
            What limited the offers we checked
          </p>

          {explanations.map((message) => (
            <div
              key={message}
              className="flex items-start gap-2"
            >
              <Info
                size={15}
                className="mt-0.5 shrink-0 text-[#a3a3a3]"
              />

              <p className="text-xs leading-relaxed text-[#a3a3a3]">
                {message}
              </p>
            </div>
          ))}

        </div>
      )}

      <p className="text-sm leading-relaxed text-[#a3a3a3]">
        Tell us if any of your preferences are flexible,
        or if there is anything else we should consider.
      </p>

    </div>
  );
}

// ========================================
// PERSONALIZED RIDE WORKSPACE
// ========================================

export default function PersonalizedRide({
  recommendation,
  isLoading,
  error,
  onRetry,
  onSelectStation,
  locationOnly = false,
}: PersonalizedRideProps) {
  if (isLoading) {
    return (
      <div className="flex items-center gap-4 rounded-2xl border border-[#333333] bg-[#1c1c1c] p-5">

        <LoaderCircle
          size={24}
          className="shrink-0 animate-spin text-[#ff5000]"
        />

        <div>
          <p className="font-medium">
            {locationOnly ? "Finding SIXT stations." : "Finding your ride."}
          </p>

          <p className="mt-1 text-sm text-[#a3a3a3]">
            {locationOnly ? "Checking real pickup and return locations." : "Matching available vehicles to your plans."}
          </p>
        </div>

      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-[#333333] bg-[#1c1c1c] p-5">

        <p className="font-medium">
          We couldn&apos;t prepare your ride.
        </p>

        <p className="mt-2 text-sm text-[#a3a3a3]">
          {error}
        </p>

        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg bg-[#ff5000] px-4 py-2 text-sm font-medium text-[#101010] transition-colors hover:bg-[#e64800]"
        >
          Try again
        </button>

      </div>
    );
  }

  if (!recommendation) {
    return null;
  }

  if (
    recommendation.status === "information_required"
  ) {
    if (locationOnly) return null;
    return (
      <div className="rounded-2xl border border-[#333333] bg-[#1c1c1c] p-5">
        <p className="text-sm">
          {recommendation.message}
        </p>
      </div>
    );
  }

  if (
    recommendation.status === "location_required"
  ) {
    return (
      <div className="rounded-2xl border border-[#333333] bg-[#1c1c1c] p-5">

        <div className="flex items-center gap-2">

          <MapPin
            size={20}
            className="shrink-0 text-[#ff5000]"
          />

          <h2 className="font-medium">
            {recommendation.message}
          </h2>

        </div>

        <div className="mt-4 space-y-2">

          {recommendation.stations.map((station) => (
            <button
              type="button"
              key={station.id}
              onClick={() =>
                onSelectStation(
                  recommendation.field,
                  station,
                  recommendation.query
                )
              }
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#333333] px-4 py-3 text-left text-sm transition-colors hover:bg-[#262626]"
            >
              <span>{station.name}</span>

              <ArrowRight
                size={16}
                className="shrink-0 text-[#a3a3a3]"
              />
            </button>
          ))}

        </div>

      </div>
    );
  }

  if (recommendation.status === "no_match") {
    return (
      <NoMatchCard
        recommendation={recommendation}
      />
    );
  }

  const recommended =
    recommendation.matching.recommended;

  if (!recommended) {
    return null;
  }

  const alternatives =
    recommendation.matching.alternatives;

  return (
    <div className="space-y-4">

      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Your ride, sorted.
      </h2>

      <RideCard
        match={recommended}
        search={recommendation.search}
      />

      {recommendation.search.excludedOffers > 0 && (
        <p className="text-xs text-[#a3a3a3]">
          Some offers were excluded because their SIXT data could not be verified.
        </p>
      )}

      {alternatives.length > 0 && (
        <details
          key={`${recommendation.contextId}:${recommendation.revision}`}
          className="group rounded-xl border border-[#333333]"
        >

          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm text-[#a3a3a3] transition-colors hover:text-white">

            Explore other rides

            <ChevronDown
              size={17}
              className="transition-transform group-open:rotate-180"
            />

          </summary>

          <div className="space-y-2 p-3">

            {alternatives.slice(0, 3).map((match) => (
              <AlternativeRide
                key={match.offer.id}
                match={match}
              />
            ))}

          </div>

        </details>
      )}

    </div>
  );
}