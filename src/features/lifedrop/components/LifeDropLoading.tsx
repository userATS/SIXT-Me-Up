"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";

const MESSAGES = [
  "Looking for the details that matter.",
  "Understanding your travel preferences.",
  "Connecting the dots in your plans.",
  "Preparing your travel summary.",
];

export default function LifeDropLoading() {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setMessageIndex((previous) =>
        Math.min(previous + 1, MESSAGES.length - 1)
      );
    }, 3000);

    return () => window.clearInterval(interval);
  }, []);

  return (
    <section
      role="status"
      aria-live="polite"
      className="mt-8 rounded-2xl border border-border
        bg-surface px-6 py-10 text-center"
    >
      <div className="mx-auto flex h-16 w-16
        items-center justify-center rounded-full
        border border-border bg-background"
      >
        <LoaderCircle
          aria-hidden="true"
          className="h-8 w-8 animate-spin text-sixt
            motion-reduce:animate-none"
        />
      </div>

      <h2 className="mt-6 text-xl font-semibold
        tracking-tight sm:text-2xl"
      >
        Understanding your plans.
      </h2>

      <p className="mt-3 text-sm leading-relaxed text-muted">
        {MESSAGES[messageIndex]}
      </p>

      <div
        aria-hidden="true"
        className="mx-auto mt-8 h-1 w-40
          overflow-hidden rounded-full bg-border"
      >
        <div className="h-full w-full animate-pulse
          rounded-full bg-sixt
          motion-reduce:animate-none"
        />
      </div>

      <p className="mt-6 text-xs text-muted">
        Less planning. More living.
      </p>
    </section>
  );
}