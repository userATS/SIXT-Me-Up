"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  LoaderCircle,
  ScanLine,
} from "lucide-react";

import type { Trip } from "@/types/trip";
import type { RentalContext } from "@/types/rental";

import type {
  RentalAction,
  OfferSnapshot,
} from "@/types/action";

import type { SixtStation } from "@/types/sixt";

import {
  initializeRental,
} from "@/features/intelligence/client";

import {
  determineRentalAction,
} from "@/features/intelligence/actions";

import {
  updateRentalField,
} from "@/features/intelligence/state";

import AdaptiveRentalWorkspace
  from "@/features/intelligence/components/AdaptiveRentalWorkspace";

import RentalConversation
  from "@/features/intelligence/components/RentalConversation";

import PersonalizedRide
  from "@/features/intelligence/components/PersonalizedRide";

import {
  RealityCheck,
} from "@/features/reality-check/components/RealityCheck";

import {
  useRentalRecommendation,
} from "@/hooks/useRentalRecommendation";

interface LifeDropResultProps {
  trip: Trip;
}

interface RentalResult {
  context: RentalContext;
  action: RentalAction;
}

interface InitializationState {
  key: string;
  result: RentalResult | null;
  error: string | null;
}

export default function LifeDropResult({
  trip,
}: LifeDropResultProps) {
  const [state, setState] =
    useState<InitializationState | null>(null);

  const [attempt, setAttempt] = useState(0);

  const initializationKey =
    `${JSON.stringify(trip)}:${attempt}`;

  const current =
    state?.key === initializationKey
      ? state
      : null;

  const result = current?.result ?? null;
  const error = current?.error ?? null;

  const {
    recommendation,
    isLoading,
    error: recommendationError,
    retry,
  } = useRentalRecommendation(
    result?.context ?? null,
    result?.action ?? null
  );

  useEffect(() => {
    if (trip.intent === "unclear") {
      return;
    }

    let active = true;

    async function initialize() {
      try {
        const response =
          await initializeRental(trip);

        if (active) {
          setState({
            key: initializationKey,
            result: response,
            error: null,
          });
        }
      } catch (error) {
        if (active) {
          setState({
            key: initializationKey,
            result: null,
            error:
              error instanceof Error
                ? error.message
                : "Could not understand your plans.",
          });
        }
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [trip, initializationKey]);

  function handleConversationUpdate(
    update: RentalResult
  ) {
    setState((previous) => {
      if (
        !previous?.result ||
        previous.key !== initializationKey
      ) {
        return previous;
      }

      if (
        update.context.id !==
          previous.result.context.id ||
        update.context.revision <
          previous.result.context.revision
      ) {
        return previous;
      }

      return {
        ...previous,
        result: {
          context: update.context,
          action: update.action,
        },
      };
    });
  }

  function handleStationSelection(
    field: "pickupLocation" | "returnLocation",
    station: SixtStation
  ) {
    setState((previous) => {
      if (
        !previous?.result ||
        previous.key !== initializationKey
      ) {
        return previous;
      }

      const oldContext = previous.result.context;

      const previousPickup =
        oldContext.pickupLocation.value;

      const previousReturn =
        oldContext.returnLocation.value;

      const location = {
        name: station.name,
        stationId: station.id,
      };

      let context = updateRentalField(
        oldContext,
        field,
        location,
        {
          source: "sixt",
          status: "confirmed",
        }
      );

      if (
        field === "pickupLocation" &&
        oldContext.returnLocation.status === "suggested" &&
        previousPickup?.name === previousReturn?.name
      ) {
        context = updateRentalField(
          context,
          "returnLocation",
          location,
          {
            source: "system",
            status: "suggested",
          }
        );
      }

      return {
        ...previous,
        result: {
          context,
          action: determineRentalAction(context),
        },
      };
    });
  }

  if (trip.intent === "unclear") {
    return (
      <div className="rounded-2xl border border-[#333333] bg-[#1c1c1c] p-6">
        <ScanLine
          size={24}
          className="mb-3 text-[#ff5000]"
        />

        <h2 className="font-medium">
          Tell us a little more.
        </h2>

        <p className="mt-2 text-sm text-[#a3a3a3]">
          We couldn&apos;t identify enough rental-related
          information in your plans.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-[#333333] bg-[#1c1c1c] p-6">
        <p>{error}</p>

        <button
          type="button"
          onClick={() =>
            setAttempt((previous) => previous + 1)
          }
          className="mt-4 rounded-lg bg-[#ff5000] px-4 py-2 text-sm font-medium text-[#101010]"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-[#333333] bg-[#1c1c1c] p-6">
        <LoaderCircle
          size={22}
          className="animate-spin text-[#ff5000]"
        />

        <p className="text-sm">
          Preparing your rental context...
        </p>
      </div>
    );
  }

  let offers: OfferSnapshot | null = null;

  if (
    recommendation?.status === "ready" ||
    recommendation?.status === "no_match"
  ) {
    offers = {
      contextId: recommendation.contextId,
      revision: recommendation.revision,
      count: recommendation.matching.eligibleCount,
    };
  }

  const needsInformation =
    result.action.type === "ask_question";

  const recommendedOffer =
    recommendation?.status === "ready" &&
    recommendation.contextId === result.context.id &&
    recommendation.revision === result.context.revision &&
    recommendation.matching.recommended?.eligible
      ? recommendation.matching.recommended.offer
      : null;

  const showRealityCheck =
    !needsInformation &&
    !isLoading &&
    !recommendationError &&
    recommendedOffer !== null;

  return (
    <div className="space-y-5">
      {needsInformation ? (
        <AdaptiveRentalWorkspace
          context={result.context}
          action={result.action}
        />
      ) : (
        <div className="flex items-center gap-2 text-sm text-[#a3a3a3]">
          <ScanLine
            size={16}
            className="text-[#ff5000]"
          />

          Plans understood
        </div>
      )}

      {!needsInformation && (
        <PersonalizedRide
          recommendation={recommendation}
          isLoading={isLoading}
          error={recommendationError}
          onRetry={retry}
          onSelectStation={handleStationSelection}
        />
      )}

      {showRealityCheck && recommendedOffer && (
        <RealityCheck
          context={result.context}
          offer={recommendedOffer}
        />
      )}

     <RentalConversation
        key={result.context.id}
        context={result.context}
        offers={offers}
        originalTrip={trip}
        onUpdate={handleConversationUpdate}
        placeholder={
          needsInformation
            ? "Tell us here..."
            : "Anything you'd like to change?"
        }
     />
    </div>
  );
}