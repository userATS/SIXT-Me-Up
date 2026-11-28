"use client";

import {
  useState,
  useCallback,
  useMemo,
} from "react";

import type { Trip } from "@/types/trip";

import type {
  RentalContext,
  PreferenceStrength,
  RentalFieldSource,
} from "@/types/rental";

import type {
  OfferSnapshot,
} from "@/types/action";

import {
  createEmptyContext,
  createContextFromTrip,
} from "@/features/intelligence/context";

import {
  updateRentalField,
  addRentalPreference,
  removeRentalPreference,
  type RentalFieldKey,
  type RentalFieldValue,
  type RentalUpdateOptions,
} from "@/features/intelligence/state";

import {
  determineRentalAction,
} from "@/features/intelligence/actions";

export function useRentalContext() {
  const [context, setContext] =
    useState<RentalContext>(
      createEmptyContext
    );

  const [offers, setOffers] =
    useState<OfferSnapshot | null>(null);

  const initializeFromTrip = useCallback(
    (trip: Trip) => {
      setContext(createContextFromTrip(trip));
      setOffers(null);
    },
    []
  );

  const updateField = useCallback(
    <K extends RentalFieldKey>(
      field: K,
      value: RentalFieldValue<K>,
      options?: RentalUpdateOptions
    ) => {
      setContext((previous) =>
        updateRentalField(
          previous,
          field,
          value,
          options
        )
      );
    },
    []
  );

  const addPreference = useCallback(
    (
      description: string,
      strength?: PreferenceStrength,
      source?: RentalFieldSource
    ) => {
      setContext((previous) =>
        addRentalPreference(
          previous,
          description,
          strength,
          source
        )
      );
    },
    []
  );

  const removePreference = useCallback(
    (description: string) => {
      setContext((previous) =>
        removeRentalPreference(
          previous,
          description
        )
      );
    },
    []
  );

  const reset = useCallback(() => {
    setContext(createEmptyContext());
    setOffers(null);
  }, []);

  const action = useMemo(
    () => determineRentalAction(
      context,
      offers
    ),
    [context, offers]
  );

  return {
    context,
    offers,
    action,

    initializeFromTrip,
    updateField,
    addPreference,
    removePreference,
    setOffers,
    reset,
  };
}