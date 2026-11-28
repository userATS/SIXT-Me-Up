"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Paperclip,
  X,
  ImagePlus,
  LoaderCircle,
} from "lucide-react";
import {
  readImage,
  type LifeDropImage,
} from "@/features/lifedrop/image";
import { analyzeTrip } from "@/features/lifedrop/client";
import type { Trip } from "@/types/trip";
import LifeDropLoading from "./LifeDropLoading";
import LifeDropResult from "./LifeDropResult";
import RentalOffers from "./RentalOffers";

const MAX_TEXT_LENGTH = 10000;

type CalendarFlight = {
  title: string;
  startsAt: string;
  location: string | null;
};
export default function LifeDropInput() {
  const [text, setText] = useState("");
  const [image, setImage] = useState<LifeDropImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [calendarFlight, setCalendarFlight] = useState<CalendarFlight | null>(null);
const [calendarError, setCalendarError] = useState("");

useEffect(() => {
  const controller = new AbortController();

  async function loadCalendarFlight() {
    try {
      const response = await fetch("/api/lifedrop/calendar", {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await response.json();

      if (!response.ok || !("flight" in data)) {
        throw new Error("Calendar request failed.");
      }

      setCalendarFlight(data.flight);
    } catch {
      if (!controller.signal.aborted) {
        setCalendarError("Could not load the demo calendar.");
      }
    }
  }

  void loadCalendarFlight();
  return () => controller.abort();
}, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const canSubmit =
    !isReading &&
    !isAnalyzing &&
    (text.trim().length > 0 || image !== null);

  async function handleImage(file: File) {
    setError(null);
    setIsReading(true);

    try {
      const result = await readImage(file);
      setImage(result);
      setTrip(null);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not read the image."
      );
    } finally {
      setIsReading(false);
    }
  }

  function removeImage() {
    setImage(null);
    setError(null);
    setTrip(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(calendarText?: string) {
    if (isReading || isAnalyzing || (!calendarText && !canSubmit)) return;

    setError(null);
    setTrip(null);
    setIsAnalyzing(true);

    try {
      const result = await analyzeTrip(
        calendarText
          ? { text: calendarText }
          : { text: text.trim() || undefined, image: image?.dataUrl }
      );

      setTrip(result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="w-full">
      {calendarError && <p className="mb-3 text-sm text-muted">{calendarError}</p>}

{calendarFlight && (
  <section className="mb-4 space-y-2 rounded-2xl border border-current/20 p-4">
    <h2 className="font-semibold">Upcoming flight · Demo calendar</h2>
    <p>{calendarFlight.title}</p>
    <p className="text-sm text-muted">
      {new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Berlin",
      }).format(new Date(calendarFlight.startsAt))}
      {" · Munich time"}
      {calendarFlight.location ? ` · ${calendarFlight.location}` : ""}
    </p>

    <button
      type="button"
      disabled={isReading || isAnalyzing}
      className="rounded-lg bg-sixt px-4 py-2 font-semibold text-black disabled:opacity-50"
      onClick={() => {
        const eventText = [
          "Create a mobility plan based on this upcoming calendar flight.",
          `Flight: ${calendarFlight.title}`,
          `Start: ${calendarFlight.startsAt}`,
          `Location: ${calendarFlight.location ?? "Not specified"}`,
        ].join("\n");

        void handleSubmit(eventText);
      }}
    >
      Plan from this flight
    </button>
  </section>
)}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        onDragEnter={(event) => {
          event.preventDefault();

          if (isReading || isAnalyzing || !event.dataTransfer.types.includes("Files")
          ) {
            return;
          }

          dragCounter.current += 1;
          setIsDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
        }}
        onDragLeave={(event) => {
          event.preventDefault();

          dragCounter.current = Math.max(
            0,
            dragCounter.current - 1
          );

          if (dragCounter.current === 0) {
            setIsDragging(false);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();

          dragCounter.current = 0;
          setIsDragging(false);

          const file = event.dataTransfer.files[0];

          if (file && !isReading && !isAnalyzing) {
            void handleImage(file);
          }
        }}
        onPaste={(event) => {
          const file = Array.from(event.clipboardData.files)
            .find((file) => file.type.startsWith("image/"));

          if (file) {
            event.preventDefault();

            if (!isReading && !isAnalyzing) {
              void handleImage(file);
            }
          }
        }}
        className={`relative rounded-2xl border bg-surface
          p-5 transition-colors ${
            isDragging
              ? "border-sixt"
              : "border-border focus-within:border-muted/50"
          }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          disabled={isReading || isAnalyzing}
          onChange={(event) => {
            const file = event.target.files?.[0];

            if (file && !isReading && !isAnalyzing) {
              void handleImage(file);
            }

            event.target.value = "";
          }}
        />

        <textarea
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setTrip(null);
          }}
          maxLength={MAX_TEXT_LENGTH}
          placeholder="Tell us what life has planned for you..."
          aria-label="Describe your travel plans"
          rows={5}
          className="w-full resize-none bg-transparent
            text-base leading-relaxed text-foreground
            placeholder:text-muted focus:outline-none"
          disabled={isAnalyzing}
        />

        {image && (
          <div className="mt-4 flex items-center gap-4
            rounded-xl border border-border bg-background p-3"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.dataUrl}
              alt="Attached travel screenshot"
              className="h-20 w-20 shrink-0 rounded-lg
                border border-border object-contain"
            />

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {image.name}
              </p>

              <p className="mt-1 text-xs text-muted">
                {(image.size / 1024).toFixed(0)} KB
                {" · "}
                Screenshot attached
              </p>

              <p className="mt-1 text-xs text-muted">
                Ready to analyze
              </p>
            </div>

            <button
              type="button"
              onClick={removeImage}
              disabled={isReading || isAnalyzing}
              aria-label="Remove screenshot"
              className="rounded-lg p-2 text-muted
                transition-colors hover:bg-surface-hover
                hover:text-foreground disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 text-sm text-sixt"
          >
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center
          justify-between gap-4 border-t border-border pt-4"
        >
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isReading || isAnalyzing}
            className="flex items-center gap-2 text-sm
              text-muted transition-colors hover:text-foreground
              disabled:opacity-50"
          >
            <Paperclip className="h-5 w-5" />

            <span>
              {isReading
                ? "Reading screenshot..."
                : image
                  ? "Replace screenshot"
                  : "Attach a screenshot"}
            </span>
          </button>

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex w-full items-center justify-center gap-2
              rounded-xl bg-sixt px-5 py-3 font-medium
              text-background transition-colors
              hover:bg-sixt-hover disabled:cursor-not-allowed
              disabled:bg-border disabled:text-muted sm:w-auto"
          >
            {isAnalyzing ? "Analyzing your plans..." : "Find my ride"}
            {isAnalyzing ? (
              <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" />
            ) : (
              <ArrowRight className="h-5 w-5" />
            )}
          </button>
        </div>

        {isDragging && (
          <div className="pointer-events-none absolute inset-0
            flex flex-col items-center justify-center gap-3
            rounded-2xl border-2 border-dashed border-sixt
            bg-background/95"
          >
            <ImagePlus className="h-10 w-10 text-sixt" />

            <p className="font-medium text-foreground">
              Drop your plans here
            </p>

            <p className="text-sm text-muted">
              PNG, JPEG or WebP
            </p>
          </div>
        )}
      </form>

      <p className="mt-4 text-center text-xs text-muted">
        Drop, paste or attach your plans.
      </p>

      {isAnalyzing && <LifeDropLoading />}

      {trip && (
       <>
         <LifeDropResult trip={trip} />
         <RentalOffers
          key={JSON.stringify(trip)}
          initialLocation={trip.pickupLocation || trip.origin || ""}
         />
         <p className="mt-6">
  <a href="/replay/index.html" className="font-semibold text-sixt underline">
    Open Route Replay
  </a>
</p>
       </>
      )}
    </div>
  );
}