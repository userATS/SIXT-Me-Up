import {
  CalendarDays,
  Car,
  CheckCircle2,
  Info,
  MapPin,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { Trip } from "@/types/trip";

interface LifeDropResultProps {
  trip: Trip;
}

interface RentalDetailProps {
  icon: LucideIcon;
  label: string;
  value: string;
}

function RentalDetail({
  icon: Icon,
  label,
  value,
}: RentalDetailProps) {
  return (
    <div className="flex items-center gap-4 py-4">
      <Icon
        aria-hidden="true"
        className="h-5 w-5 shrink-0 text-muted"
      />

      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-medium sm:text-base">
          {value}
        </p>

        <p className="mt-1 text-xs text-muted">
          {label}
        </p>
      </div>
    </div>
  );
}

function formatDateRange(
  start: string | null,
  end: string | null
): string | null {
  const format = (value: string) => {
    const date = new Date(`${value}T00:00:00Z`);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  };

  if (start && end) {
    return `${format(start)} – ${format(end)}`;
  }

  if (start) return `From ${format(start)}`;
  if (end) return `Until ${format(end)}`;

  return null;
}

function formatBudget(
  budget: number,
  currency: string | null
): string {
  if (!currency) return budget.toString();

  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(budget);
  } catch {
    return `${budget} ${currency}`;
  }
}

function getSuggestedPickup(trip: Trip): string | null {
  if (trip.pickupLocation) {
    return trip.pickupLocation;
  }

  if (trip.sourceType === "flight") {
    if (trip.destination === "MUC") {
      return "Munich Airport";
    }

    return trip.destination;
  }

  return trip.origin;
}

export default function LifeDropResult({
  trip,
}: LifeDropResultProps) {
  const pickup = getSuggestedPickup(trip);

  const rentalStart =
    trip.pickupDateTime?.slice(0, 10) ??
    trip.tripStartDate ??
    trip.arrivalDate;

  const rentalEnd =
    trip.returnDateTime?.slice(0, 10) ??
    trip.tripEndDate ??
    trip.departureDate;

  const rentalPeriod = formatDateRange(
    rentalStart,
    rentalEnd
  );

  const capacity: string[] = [];

  if (trip.passengerCount !== null) {
    capacity.push(
      `${trip.passengerCount} ${
        trip.passengerCount === 1
          ? "passenger"
          : "passengers"
      }`
    );
  }

  if (trip.luggageCount !== null) {
    capacity.push(
      `${trip.luggageCount} ${
        trip.luggageCount === 1 ? "bag" : "bags"
      }`
    );
  }

  const details: RentalDetailProps[] = [];

  if (pickup) {
    details.push({
      icon: MapPin,
      label: trip.pickupLocation
        ? "Requested pickup"
        : "Suggested pickup",
      value: pickup,
    });
  }

  if (trip.returnLocation) {
    details.push({
      icon: MapPin,
      label: "Requested return",
      value: trip.returnLocation,
    });
  }

  if (rentalPeriod) {
    details.push({
      icon: CalendarDays,
      label:
        trip.pickupDateTime && trip.returnDateTime
          ? "Requested rental period"
          : "Suggested rental period",
      value: rentalPeriod,
    });
  }

  if (capacity.length > 0) {
    details.push({
      icon: Users,
      label: "Space for your journey",
      value: capacity.join(" · "),
    });
  }

  if (trip.budget !== null) {
    details.push({
      icon: Wallet,
      label: "Your budget",
      value: formatBudget(
        trip.budget,
        trip.currency
      ),
    });
  }

  if (trip.intent === "unclear") {
    return (
      <section className="mt-8 rounded-2xl border
        border-border bg-surface p-6"
      >
        <Info className="h-6 w-6 text-sixt" />

        <h2 className="mt-4 text-xl font-semibold">
          Need a ride?
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-muted">
          Share your travel plans or tell us what
          kind of car you need.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Your rental plan"
      className="mt-10 space-y-5"
    >
      <div className="flex items-center gap-2">
        <CheckCircle2
          className="h-5 w-5 text-sixt"
        />

        <span className="text-sm text-muted">
          Plans understood
        </span>
      </div>

      <div>
        <h2 className="text-2xl font-semibold
          tracking-tight sm:text-3xl"
        >
          Let&apos;s get you on the road.
        </h2>

        <p className="mt-2 text-sm text-muted">
          A ride tailored to your plans.
        </p>
      </div>

      <div className="rounded-2xl border
        border-border bg-surface p-5 sm:p-6"
      >
        <div className="mb-2 flex items-center gap-2">
          <Car className="h-5 w-5 text-sixt" />

          <h3 className="text-xs font-medium
            uppercase tracking-widest text-muted"
          >
            Your rental plan
          </h3>
        </div>

        {details.length > 0 && (
          <div className="divide-y divide-border">
            {details.map((detail) => (
              <RentalDetail
                key={detail.label}
                {...detail}
              />
            ))}
          </div>
        )}

        {trip.preferences.length > 0 && (
          <div className={
            details.length > 0
              ? "border-t border-border pt-4"
              : "pt-4"
          }>
            <p className="mb-3 text-xs text-muted">
              Your preferences
            </p>

            <div className="flex flex-wrap gap-2">
              {trip.preferences.map((preference, index) => (
                <span
                  key={`${preference}-${index}`}
                  className="rounded-full border
                    border-border bg-background
                    px-3 py-2 text-xs text-foreground"
                >
                  {preference}
                </span>
              ))}
            </div>
          </div>
        )}

        {details.length === 0 &&
          trip.preferences.length === 0 && (
            <p className="py-4 text-sm text-muted">
              Tell us a little more about the ride
              you have in mind.
            </p>
          )}
      </div>

      <p className="text-center text-xs text-muted">
        Your rental details and availability
        are not yet confirmed.
      </p>
    </section>
  );
}