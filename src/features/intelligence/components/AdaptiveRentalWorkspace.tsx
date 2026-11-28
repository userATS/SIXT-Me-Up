"use client";

import {
  CalendarDays,
  Car,
  CheckCircle2,
  MapPin,
  Users,
  Wallet,
  Search,
  MessageCircle,
  Info,
  type LucideIcon,
} from "lucide-react";

import type { RentalContext } from "@/types/rental";
import type { RentalAction } from "@/types/action";

interface AdaptiveRentalWorkspaceProps {
  context: RentalContext;
  action: RentalAction;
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
      <Icon className="h-5 w-5 shrink-0 text-muted" />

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

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatBudget(
  amount: number,
  currency: string | null
) {
  if (!currency) {
    return amount.toString();
  }

  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export default function AdaptiveRentalWorkspace({
  context,
  action,
}: AdaptiveRentalWorkspaceProps) {
  const pickup = context.pickupLocation.value;
  const returnLocation = context.returnLocation.value;

  const pickupTime = context.pickupDateTime.value;
  const returnTime = context.returnDateTime.value;

  const passengers = context.passengerCount.value;
  const luggage = context.luggageCount.value;

  const budget = context.budget.value;
  const vehicle = context.vehiclePreference.value;
  const transmission = context.transmission.value;

  const capacity: string[] = [];

  if (passengers !== null) {
    capacity.push(
      `${passengers} ${passengers === 1 ? "passenger" : "passengers"}`
    );
  }

  if (luggage !== null) {
    capacity.push(
      `${luggage} ${luggage === 1 ? "bag" : "bags"}`
    );
  }

  const preferences = [
    vehicle?.toUpperCase(),
    transmission && transmission !== "any"
      ? transmission.charAt(0).toUpperCase() +
        transmission.slice(1)
      : null,
  ].filter(Boolean);

  const sameLocation =
    pickup &&
    returnLocation &&
    pickup.name === returnLocation.name;

  return (
    <section
      aria-label="Your rental"
      className="mt-10 space-y-5"
    >
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-5 w-5 text-sixt" />

        <span className="text-sm text-muted">
          Plans understood
        </span>
      </div>

      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Your ride is taking shape.
        </h2>

        <p className="mt-2 text-sm text-muted">
          A rental tailored to your plans.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="mb-2 flex items-center gap-2">
          <Car className="h-5 w-5 text-sixt" />

          <h3 className="text-xs font-medium uppercase tracking-widest text-muted">
            Your rental
          </h3>
        </div>

        <div className="divide-y divide-border">
          {pickup && (
            <RentalDetail
              icon={MapPin}
              label={
                sameLocation
                  ? "Pickup & return"
                  : "Pickup location"
              }
              value={pickup.name}
            />
          )}

          {returnLocation && !sameLocation && (
            <RentalDetail
              icon={MapPin}
              label="Return location"
              value={returnLocation.name}
            />
          )}

          {pickupTime && (
            <RentalDetail
              icon={CalendarDays}
              label="Pickup"
              value={formatDateTime(pickupTime)}
            />
          )}

          {returnTime && (
            <RentalDetail
              icon={CalendarDays}
              label="Return"
              value={formatDateTime(returnTime)}
            />
          )}

          {capacity.length > 0 && (
            <RentalDetail
              icon={Users}
              label="Space for your journey"
              value={capacity.join(" · ")}
            />
          )}

          {budget && (
            <RentalDetail
              icon={Wallet}
              label="Your budget"
              value={formatBudget(
                budget.amount,
                budget.currency
              )}
            />
          )}
        </div>

        {preferences.length > 0 && (
          <div className="border-t border-border pt-4">
            <div className="flex flex-wrap gap-2">
              {preferences.map((preference) => (
                <span
                  key={preference}
                  className="rounded-full border border-border bg-background px-3 py-2 text-xs"
                >
                  {preference}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {action.type === "ask_question" && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <MessageCircle className="h-5 w-5 text-sixt" />

          <h3 className="mt-3 font-medium">
            {action.question.message}
          </h3>

          <p className="mt-2 text-sm text-muted">
            A little more detail will help us find
            the right ride.
          </p>
        </div>
      )}

      {(action.type === "search_offers" ||
        action.type === "refresh_offers") && (
        <div className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-5">
          <Search className="h-6 w-6 shrink-0 text-sixt" />

          <div>
            <h3 className="font-medium">
              Ready to find your ride
            </h3>

            <p className="mt-1 text-sm text-muted">
              We have the details needed to search
              for suitable vehicles.
            </p>
          </div>
        </div>
      )}

      {action.type === "present_offer" && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <Car className="h-6 w-6 text-sixt" />

          <h3 className="mt-3 font-medium">
            Your matching vehicles
          </h3>
        </div>
      )}

      {action.type === "no_offers" && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <Info className="h-5 w-5 text-sixt" />

          <h3 className="mt-3 font-medium">
            Let&apos;s find another option.
          </h3>

          <p className="mt-2 text-sm text-muted">
            No vehicles matched your current
            rental details.
          </p>
        </div>
      )}

      <p className="text-center text-xs text-muted">
        Rental details are not yet confirmed.
      </p>
    </section>
  );
}