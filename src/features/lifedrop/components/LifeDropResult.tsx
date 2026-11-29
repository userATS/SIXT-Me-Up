"use client";

import {
  useCallback,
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

import type {
  ProactiveSuggestion,
} from "@/types/proactive";

import type {
  ConversationRentalSnapshot,
} from "@/types/conversation-memory";

import type {
  RentalConfigurationResult,
} from "@/types/rental-configuration";

import type {
  OfferPrice,
} from "@/types/offer";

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

  calendarSuggestion?: ProactiveSuggestion | null;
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

interface ConfigurationSnapshot {
  contextId: string;

  revision: number;

  offerId: string;

  matrixId: string;

  configuration: RentalConfigurationResult | null;

  verifiedTotal: OfferPrice | null;

  isConfiguring: boolean;
}

export default function LifeDropResult({
  trip,

  calendarSuggestion = null,
}: LifeDropResultProps) {
  const [state, setState] =
    useState<InitializationState | null>(null);

  const [attempt, setAttempt] =
    useState(0);

  const [configurationSnapshot, setConfigurationSnapshot] =
    useState<ConfigurationSnapshot | null>(null);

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

  const handleConfigurationSnapshot =
    useCallback(
      (snapshot: ConfigurationSnapshot) => {
        setConfigurationSnapshot(
          (previous) =>
            JSON.stringify(previous) ===
            JSON.stringify(snapshot)
              ? previous
              : snapshot
        );
      },
      []
    );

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
    station: SixtStation,
    query: string
  ) {
    setState((previous) => {
      if (
        !previous?.result ||
        previous.key !== initializationKey
      ) {
        return previous;
      }

      const oldContext =
        previous.result.context;

      const previousPickup =
        oldContext.pickupLocation.value;

      const previousReturn =
        oldContext.returnLocation.value;

      const location = {
        name: station.name,
        stationId: station.id,
        searchQuery: query,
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
        previousReturn &&
        !previousReturn.stationId &&
        previousPickup?.name.trim().toLowerCase() === previousReturn.name.trim().toLowerCase()
      ) {
        context = updateRentalField(
          context,
          "returnLocation",
          location,
          {
            source: oldContext.returnLocation.status === "suggested" ? "system" : "sixt",
            status: oldContext.returnLocation.status === "suggested" ? "suggested" : "confirmed",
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

  const context = result.context;

  const currentRecommendation =
    recommendation?.contextId === context.id &&
    recommendation.revision === context.revision &&
    !isLoading &&
    !recommendationError
      ? recommendation
      : null;

  let offers: OfferSnapshot | null = null;

  if (
    currentRecommendation?.status === "ready" ||
    currentRecommendation?.status === "no_match"
  ) {
    offers = {
      contextId:
        currentRecommendation.contextId,

      revision:
        currentRecommendation.revision,

      count:
        currentRecommendation.matching.eligibleCount,
    };
  }

  const needsInformation =
    result.action.type === "ask_question";

  const stationSelectionPending = currentRecommendation?.status === "location_required";
  const nextQuestion = result.action.type === "ask_question" && !stationSelectionPending && !isLoading
    ? result.action.question.message
    : null;

  const recommendedOffer =
    currentRecommendation?.status === "ready" &&
    currentRecommendation.matching.recommended?.eligible
      ? currentRecommendation.matching.recommended.offer
      : null;

  const showRealityCheck =
    !needsInformation &&
    !isLoading &&
    !recommendationError &&
    recommendedOffer !== null;

  const activeConfiguration =
    configurationSnapshot?.contextId === context.id &&
    configurationSnapshot.revision === context.revision &&
    configurationSnapshot.offerId === recommendedOffer?.id &&
    configurationSnapshot.matrixId === recommendedOffer?.matrixId
      ? configurationSnapshot
      : null;

  const matching =
    currentRecommendation?.status === "ready" ||
    currentRecommendation?.status === "no_match"
      ? currentRecommendation.matching
      : null;

  const rentalSnapshot:
    ConversationRentalSnapshot = {
      contextId: context.id,

      revision: context.revision,

      recommended:
        matching?.recommended ?? null,

      alternatives:
        matching?.alternatives.slice(0, 15) ?? [],

      configuration:
        activeConfiguration?.configuration ?? null,

      verifiedTotal:
        activeConfiguration?.verifiedTotal ?? null,

      isConfiguring:
        isLoading ||
        (
          showRealityCheck &&
          (
            activeConfiguration === null ||
            activeConfiguration.isConfiguring
          )
        ),
    };

  return (
    <div className="space-y-5">
      {needsInformation ? (
        <AdaptiveRentalWorkspace
          context={context}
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

      {(!needsInformation || stationSelectionPending || isLoading || recommendationError) && (
        <PersonalizedRide
          recommendation={recommendation}

          isLoading={isLoading}

          error={recommendationError}

          onRetry={retry}

          onSelectStation={handleStationSelection}
          locationOnly={needsInformation}
        />
      )}

      {showRealityCheck && recommendedOffer && (
        <RealityCheck
          context={context}

          offer={recommendedOffer}

          onSnapshot={handleConfigurationSnapshot}
        />
      )}

      <RentalConversation
        key={context.id}

        context={context}

        offers={offers}

        originalTrip={trip}

        calendarSuggestion={calendarSuggestion}

        rentalSnapshot={rentalSnapshot}

        onUpdate={handleConversationUpdate}
        nextQuestion={nextQuestion}

        placeholder={
          needsInformation
            ? "Tell us here..."
            : "Ask anything about your rental..."
        }
      />
    </div>
  );
}