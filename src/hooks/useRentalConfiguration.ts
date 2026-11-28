"use client";

import {
  useEffect,
  useState,
  useCallback,
} from "react";

import type {
  RentalContext,
} from "@/types/rental";

import type {
  RentalOffer,
} from "@/types/offer";

import type {
  BookingDraft,
} from "@/types/booking";

import type {
  RentalConfigurationResult,
} from "@/types/rental-configuration";

import type {
  RentalSummary,
} from "@/types/booking-summary";

import {
  requestRentalConfiguration,
  requestRentalSummary,
} from "@/features/reality-check/client";

type State = {
  configuration: RentalConfigurationResult | null;
  summary: RentalSummary | null;
  error: string | null;
};

const EMPTY_STATE: State = {
  configuration: null,
  summary: null,
  error: null,
};

const drafts =
  new Map<string, BookingDraft>();

const queues =
  new Map<string, Promise<State>>();

const activeJobs =
  new Map<string, Promise<State>>();

const completedJobs =
  new Map<string, State>();

const latestRequests =
  new Map<string, string>();

const blockedDrafts =
  new Set<string>();

let retrySequence = 0;

function estimateBillableDays(
  context: RentalContext
): number | null {
  const start = context.pickupDateTime.value;

  const end = context.returnDateTime.value;

  if (!start || !end) {
    return null;
  }

  const normalize = (value: string) =>
    /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
      ? value
      : `${value}Z`;

  const milliseconds =
    Date.parse(normalize(end)) -
    Date.parse(normalize(start));

  if (
    !Number.isFinite(milliseconds) ||
    milliseconds <= 0
  ) {
    return null;
  }

  return Math.max(
    1,
    Math.ceil(milliseconds / 86400000)
  );
}

function createDraftKey(
  context: RentalContext,
  offer: RentalOffer
): string {
  return JSON.stringify([
    context.id,
    offer.matrixId,
    offer.id,
  ]);
}

function configureRental(
  context: RentalContext,
  offer: RentalOffer,
  key: string,
  draftKey: string
): Promise<State> {
  const completed =
    completedJobs.get(key);

  if (completed) {
    return Promise.resolve(completed);
  }

  const active = activeJobs.get(key);

  if (active) {
    return active;
  }

  const previous =
    queues.get(context.id) ??
    Promise.resolve(EMPTY_STATE);

  const job = previous
    .catch(() => EMPTY_STATE)
    .then(async (): Promise<State> => {
      if (
        latestRequests.get(context.id) !== key
      ) {
        return EMPTY_STATE;
      }

      if (blockedDrafts.has(draftKey)) {
        return {
          ...EMPTY_STATE,

          error:
            "The previous SIXT draft could not be verified. Start a fresh vehicle search.",
        };
      }

      let configuration:
        RentalConfigurationResult | null = null;

      try {
        configuration =
          await requestRentalConfiguration({
            context,

            offer,

            existingDraft:
              drafts.get(draftKey),

            language: "en",

            billableDays:
              estimateBillableDays(context),

            addOnPreferences: [],
          });

        if (
          configuration.contextId !== context.id ||
          configuration.revision !== context.revision ||
          configuration.offer.id !== offer.id ||
          configuration.offer.matrixId !== offer.matrixId
        ) {
          blockedDrafts.add(draftKey);

          throw new Error(
            "Outdated or inconsistent rental configuration."
          );
        }

        if (configuration.draft) {
          if (
            configuration.draft.offerId !== offer.id ||
            configuration.draft.matrixId !== offer.matrixId
          ) {
            blockedDrafts.add(draftKey);

            throw new Error(
              "Rental draft identity mismatch."
            );
          }

          drafts.set(
            draftKey,
            configuration.draft
          );
        }

        if (
          configuration.status === "provider_error"
        ) {
          blockedDrafts.add(draftKey);
        }

        if (
          configuration.status !== "ready" ||
          !configuration.canContinue
        ) {
          return {
            ...EMPTY_STATE,
            configuration,
          };
        }

        if (
          latestRequests.get(context.id) !== key
        ) {
          return EMPTY_STATE;
        }

        const summary =
          await requestRentalSummary({
            context,
            configuration,
            language: "en",
          });

        if (
          summary.contextId !== context.id ||
          summary.revision !== context.revision ||
          summary.bookingId !==
            configuration.draft?.bookingId
        ) {
          throw new Error(
            "Outdated or inconsistent rental summary."
          );
        }

        if (
          latestRequests.get(context.id) !== key
        ) {
          return EMPTY_STATE;
        }

        const result: State = {
          configuration,
          summary,
          error: null,
        };

        completedJobs.set(key, result);

        if (completedJobs.size > 50) {
          const oldest =
            completedJobs.keys().next().value;

          if (oldest !== undefined) {
            completedJobs.delete(oldest);
          }
        }

        return result;
      } catch (error) {
        if (!configuration) {
          blockedDrafts.add(draftKey);
        }

        return {
          configuration:
            blockedDrafts.has(draftKey)
              ? null
              : configuration,

          summary: null,

          error:
            error instanceof Error
              ? error.message
              : "Unable to prepare your rental.",
        };
      }
    });

  activeJobs.set(key, job);

  queues.set(context.id, job);

  void job.finally(() => {
    if (activeJobs.get(key) === job) {
      activeJobs.delete(key);
    }

    if (queues.get(context.id) === job) {
      queues.delete(context.id);
    }
  });

  return job;
}

export function useRentalConfiguration(
  context: RentalContext,
  offer: RentalOffer
) {
  const [attempt, setAttempt] =
    useState(0);

  const [state, setState] =
    useState<{
      key: string;
      value: State;
    } | null>(null);

  const draftKey = createDraftKey(
    context,
    offer
  );

  const key = JSON.stringify([
    draftKey,
    context.revision,
    attempt,
  ]);

  const serialized = JSON.stringify({
    context,
    offer,
  });

  useEffect(() => {
    let active = true;

    const input = JSON.parse(serialized) as {
      context: RentalContext;
      offer: RentalOffer;
    };

    latestRequests.set(
      input.context.id,
      key
    );

    const timer = setTimeout(() => {
      void configureRental(
        input.context,
        input.offer,
        key,
        draftKey
      ).then((value) => {
        if (
          active &&
          latestRequests.get(
            input.context.id
          ) === key
        ) {
          setState({
            key,
            value,
          });
        }
      });
    }, 250);

    return () => {
      active = false;

      clearTimeout(timer);

      if (
        latestRequests.get(
          input.context.id
        ) === key
      ) {
        latestRequests.delete(
          input.context.id
        );
      }
    };
  }, [
    key,
    draftKey,
    serialized,
  ]);

  const current =
    state?.key === key
      ? state.value
      : null;

  const configure = useCallback(() => {
    retrySequence += 1;

    setAttempt(retrySequence);
  }, []);

  return {
    ...(current ?? EMPTY_STATE),

    isConfiguring: current === null,

    configure,
  };
}