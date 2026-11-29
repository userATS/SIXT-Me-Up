"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Brain,
} from "lucide-react";

import type {
  BookingReviewSession,
} from "@/types/booking-review";

import type {
  CustomerPreferences as Preferences,
} from "@/types/customer";

import {
  isCustomerMemoryEnabled,
  setCustomerMemoryEnabled,
  learnCustomerPreferences,
  clearCustomerProfile,
} from "@/features/customer/profile";

type Props = {
  session: BookingReviewSession;
  finished: boolean;
};

function getProtectionLevel(
  session: BookingReviewSession
): Preferences["protectionPreference"] {
  const icon =
    session.configuration.protection
      ?.configuration
      ?.selectedPackage.iconId;

  switch (icon) {
    case "NoProtection":
      return "none";

    case "LightProtection":
      return "basic";

    case "MediumProtection":
    case "FullProtection":
      return "comprehensive";

    default:
      return null;
  }
}

export default function CustomerPreferences({
  session,
  finished,
}: Props) {
  const [enabled, setEnabled] =
    useState(
      isCustomerMemoryEnabled
    );

  const [status, setStatus] =
    useState<string | null>(null);

  const previousSession =
    useRef(session);

  const explicitChanges =
    useRef<Partial<Preferences>>({});

  const learningCompleted =
    useRef(false);

  useEffect(() => {
    const previous =
      previousSession.current;

    if (
      previous.context.id !==
      session.context.id
    ) {
      explicitChanges.current = {};

      learningCompleted.current = false;

      previousSession.current =
        session;

      return;
    }

    const oldMileage =
      previous.configuration
        .mileageConfiguration
        ?.selectedPlan;

    const newMileage =
      session.configuration
        .mileageConfiguration
        ?.selectedPlan;

    if (
      enabled &&
      oldMileage &&
      newMileage &&
      oldMileage.id !== newMileage.id
    ) {
      explicitChanges.current
        .mileagePreference =
          newMileage.unlimited
            ? "unlimited"
            : "limited";
    }

    const oldProtection =
      previous.configuration
        .protection
        ?.configuration
        ?.selectedPackage;

    const newProtection =
      session.configuration
        .protection
        ?.configuration
        ?.selectedPackage;

    if (
      enabled &&
      oldProtection &&
      newProtection &&
      oldProtection.id !== newProtection.id
    ) {
      explicitChanges.current
        .protectionPreference =
          getProtectionLevel(session);
    }

    previousSession.current =
      session;
  }, [session, enabled]);

  useEffect(() => {
    if (
      !finished ||
      !enabled ||
      learningCompleted.current
    ) {
      return;
    }

    learningCompleted.current = true;

    learnCustomerPreferences(
      session,
      explicitChanges.current
    );
  }, [session, finished, enabled]);

  function toggleMemory() {
    try {
      const next = !enabled;

      setCustomerMemoryEnabled(next);

      setEnabled(next);

      explicitChanges.current = {};

      setStatus(null);
    } catch {
      setStatus(
        "Memory settings could not be updated."
      );
    }
  }

  function clearMemory() {
    try {
      clearCustomerProfile();

      explicitChanges.current = {};

      learningCompleted.current = true;

      setStatus("Rental memory cleared.");
    } catch {
      setStatus(
        "Rental memory could not be cleared."
      );
    }
  }

  return (
    <section className="rounded-2xl border border-[#333333] bg-[#1c1c1c] px-4 py-4">

      <div className="flex items-start gap-3">

        <Brain
          size={18}
          className="mt-0.5 shrink-0 text-[#ff5000]"
        />

        <div className="min-w-0 flex-1">

          <p className="text-sm font-medium text-white">
            {enabled
              ? "Personalized for your next ride."
              : "Rental memory is paused."}
          </p>

          <p className="mt-1 text-xs leading-relaxed text-[#a3a3a3]">
            {enabled
              ? "Your rental preferences are learned automatically on this device."
              : "Your preferences will not be learned or applied."}
          </p>

          <div className="mt-3 flex flex-wrap gap-4">

            <button
              type="button"
              onClick={toggleMemory}
              className="text-xs text-[#a3a3a3] hover:text-white"
            >
              {enabled
                ? "Pause memory"
                : "Enable memory"}
            </button>

            <button
              type="button"
              onClick={clearMemory}
              className="text-xs text-[#a3a3a3] hover:text-white"
            >
              Clear memory
            </button>

          </div>

          {status && (
            <p
              role="status"
              className="mt-2 text-xs text-[#a3a3a3]"
            >
              {status}
            </p>
          )}

        </div>

      </div>

    </section>
  );
}