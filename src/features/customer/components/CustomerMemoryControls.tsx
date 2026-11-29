"use client";

import {
  useState,
  useSyncExternalStore,
} from "react";

import { Brain } from "lucide-react";

import {
  PROFILE_EVENT,
  isCustomerMemoryEnabled,
  setCustomerMemoryEnabled,
  clearCustomerProfile,
} from "@/features/customer/profile";

function subscribe(callback: () => void) {
  window.addEventListener(PROFILE_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(PROFILE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getServerSnapshot(): boolean | null {
  return null;
}

type Props = {
  disabled?: boolean;
};

export default function CustomerMemoryControls({
  disabled = false,
}: Props) {
  const enabled = useSyncExternalStore(
    subscribe,
    isCustomerMemoryEnabled,
    getServerSnapshot
  );

  const [status, setStatus] =
    useState<string | null>(null);

  function toggleMemory() {
    if (enabled === null || disabled) return;

    try {
      setCustomerMemoryEnabled(!enabled);

      setStatus(
        enabled
          ? "Memory paused for future rentals."
          : "Memory enabled for future rentals."
      );
    } catch {
      setStatus("Memory settings could not be updated.");
    }
  }

  function clearMemory() {
    if (disabled) return;

    try {
      clearCustomerProfile();
      setStatus("Saved rental preferences cleared.");
    } catch {
      setStatus("Rental memory could not be cleared.");
    }
  }

  return (
    <section
      aria-label="Rental memory settings"
      className="mt-4 rounded-xl border border-border bg-surface px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Brain
            size={16}
            className={
              enabled ? "text-sixt" : "text-muted"
            }
          />

          <span className="text-xs font-medium text-foreground">
            {enabled === null
              ? "Rental memory"
              : enabled
                ? "Rental memory is on"
                : "Rental memory is paused"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={toggleMemory}
            disabled={disabled || enabled === null}
            className="text-xs text-muted transition-colors hover:text-foreground disabled:opacity-40"
          >
            {enabled ? "Pause memory" : "Enable memory"}
          </button>

          <button
            type="button"
            onClick={clearMemory}
            disabled={disabled || enabled === null}
            className="text-xs text-muted transition-colors hover:text-foreground disabled:opacity-40"
          >
            Clear memory
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-muted">
        {disabled
          ? "Memory settings are available before starting a rental."
          : "Preferences are stored on this device and used for future rentals."}
      </p>

      {status && (
        <p
          role="status"
          className="mt-2 text-xs text-muted"
        >
          {status}
        </p>
      )}
    </section>
  );
}