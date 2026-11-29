"use client";

import {
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";

import type { RentalContext } from "@/types/rental";
import type { RentalAction } from "@/types/action";
import type { RecommendationResult } from "@/types/recommendation";

import {
  requestRentalRecommendation,
} from "@/features/intelligence/recommendation-client";

import {
  matchRentalOffers,
} from "@/features/intelligence/matching";

export function offerSearchKey(
  context: RentalContext
) {
  return JSON.stringify([
    context.id,

    context.pickupLocation.value,
    context.returnLocation.value,

    context.pickupDateTime.value,
    context.returnDateTime.value,

    context.passengerCount.value,
    context.luggageCount.value,

    context.transmission.strength === "required"
      ? context.transmission.value
      : null,
  ]);
}

function rematch(
  context: RentalContext,
  result: RecommendationResult
): RecommendationResult {
  const base = {
    contextId: context.id,
    revision: context.revision,
  };

  if (
    result.status !== "ready" &&
    result.status !== "no_match"
  ) {
    return {
      ...result,
      ...base,
    };
  }

  const matching = matchRentalOffers(
    context,
    result.search.offers
  );

  if (matching.recommended) {
    return {
      ...base,

      status: "ready",

      search: result.search,

      matching,
    };
  }

  return {
    ...base,

    status: "no_match",

    search: result.search,

    matching,

    message:
      result.search.offers.length === 0 &&
      result.search.excludedOffers > 0
        ? "The SIXT offers received could not be verified. Please try again later."
        : result.search.excludedOffers > 0
          ? "No suitable ride was found among the verified offers. Some SIXT offers could not be verified."
          : result.search.pagination.hasMore
            ? "No suitable ride was found among the offers checked so far."
            : "No available ride matches all your current requirements.",
  };
}

export function useRentalRecommendation(
  context: RentalContext | null,
  action: RentalAction | null
) {
  const [state, setState] = useState<{
    key: string;
    result: RecommendationResult | null;
    error: string | null;
  } | null>(null);

  const [attempt, setAttempt] = useState(0);

  const needsInformation = action?.type === "ask_question";
  const needsStation = !!context?.pickupLocation.value && (
    !context.pickupLocation.value.stationId ||
    (!!context.returnLocation.value && !context.returnLocation.value.stationId)
  );
  const enabled = !!context && !!action && (!needsInformation || needsStation);

  // Early branch lookups are independent of date/vehicle preference changes.
  const key = enabled && context
    ? needsInformation
      ? `stations:${JSON.stringify([context.id, context.pickupLocation.value, context.returnLocation.value])}:${attempt}`
      : `offers:${offerSearchKey(context)}:${attempt}`
    : "";

  const latest = useRef(context);

  useEffect(() => {
    latest.current = context;
  }, [context]);

  useEffect(() => {
    if (!key) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      const currentContext = latest.current;

      if (!currentContext) return;

      try {
        const result =
          await requestRentalRecommendation(
            currentContext,
            controller.signal
          );

        if (!controller.signal.aborted) {
          setState({
            key,
            result,
            error: null,
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            key,

            result: null,

            error:
              error instanceof Error
                ? error.message
                : "Could not find your ride.",
          });
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  const retry = useCallback(() => {
    setAttempt((previous) => previous + 1);
  }, []);

  const current =
    key && state?.key === key
      ? state
      : null;

  return {
    recommendation:
      current?.result && context
        ? rematch(context, current.result)
        : null,

    isLoading: enabled && !current,

    error: current?.error ?? null,

    retry,
  };
}