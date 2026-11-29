"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  ArrowRight,
  CalendarDays,
  Plane,
  BriefcaseBusiness,
  CarFront,
  Mountain,
  Truck,
  X,
} from "lucide-react";

import {
  getProactiveSuggestions,
} from "@/features/proactive/client";

import type {
  ProactiveSuggestion,
} from "@/types/proactive";

interface Props {
  disabled: boolean;

  onSelect: (
    suggestion: ProactiveSuggestion
  ) => void;
}

const ICONS = {
  travel: Plane,
  business: BriefcaseBusiness,
  road_trip: CarFront,
  leisure: Mountain,
  transport: Truck,
  other: CarFront,
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Europe/Berlin",
    }
  ).format(new Date(value));
}

export default function ProactiveSuggestions({
  disabled,
  onSelect,
}: Props) {
  const [suggestions, setSuggestions] =
    useState<ProactiveSuggestion[]>([]);

  const [dismissed, setDismissed] =
    useState<string[]>([]);

  useEffect(() => {
    const controller =
      new AbortController();

    void getProactiveSuggestions(
      controller.signal
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setSuggestions(result);
        }
      })
      .catch(() => {
        // Suggestions are optional.
      });

    return () => controller.abort();
  }, []);

  const visible = suggestions.filter(
    (suggestion) =>
      !dismissed.includes(suggestion.id)
  );

  if (visible.length === 0) {
    return null;
  }

  return (
    <div className="mb-5 space-y-3">
      {visible.map((suggestion) => {
        const Icon = ICONS[suggestion.type];

        return (
          <section
            key={suggestion.id}
            className="overflow-hidden rounded-2xl border border-border bg-surface"
          >
            <div className="p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-sixt">
                  <CalendarDays size={16} />

                  Calendar suggestion
                </div>

                <button
                  type="button"
                  aria-label="Dismiss suggestion"
                  onClick={() =>
                    setDismissed(
                      (previous) => [
                        ...previous,
                        suggestion.id,
                      ]
                    )
                  }
                  className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-4 flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-background text-sixt">
                  <Icon size={23} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-muted">
                    Upcoming plans
                  </p>

                  <h3 className="mt-1 font-semibold text-foreground">
                    {suggestion.title}
                  </h3>

                  <p className="mt-1 text-xs text-muted">
                    {formatDate(
                      suggestion.startsAt
                    )}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-muted">
                {suggestion.description}
              </p>

              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  onSelect(suggestion)
                }
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-sixt px-5 py-3 text-sm font-medium text-background transition-colors hover:bg-sixt-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                Plan my ride

                <ArrowRight size={17} />
              </button>
            </div>

            <div className="border-t border-border bg-background px-5 py-3">
              <p className="text-xs text-muted">
                Personalized from your upcoming plans.
              </p>
            </div>
          </section>
        );
      })}
    </div>
  );
}