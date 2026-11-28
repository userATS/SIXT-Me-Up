"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowRight,
  Paperclip,
  X,
  ImagePlus,
  LoaderCircle,
  CalendarDays,
  Plane,
} from "lucide-react";

import {
  readImage,
  type LifeDropImage,
} from "@/features/lifedrop/image";

import {
  analyzeTrip,
} from "@/features/lifedrop/client";

import type {
  Trip,
} from "@/types/trip";

import LifeDropLoading from "./LifeDropLoading";
import LifeDropResult from "./LifeDropResult";

const MAX_TEXT_LENGTH = 10000;

type CalendarFlight = {
  title: string;
  startsAt: string;
  location: string | null;
};

function formatCalendarDate(
  value: string
): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(value));
}

function createCalendarInput(
  flight: CalendarFlight
): string {
  return [
    "I would like to plan a rental car for my upcoming flight.",
    "",
    `Flight information: ${flight.title}`,
    `Calendar event starts at: ${flight.startsAt}`,
    `Calendar event location: ${flight.location ?? "Not specified"}`,
    "",
    "Use the flight destination as the suggested rental pickup location when identifiable.",
    "The calendar start time is not a confirmed arrival or rental pickup time.",
    "Do not invent flight arrival times, return flights, rental dates, passenger counts, luggage counts or budgets.",
    "Ask for essential missing rental information through the normal rental planning flow.",
  ].join("\n");
}

export default function LifeDropInput() {
  const [text, setText] = useState("");

  const [image, setImage] =
    useState<LifeDropImage | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const [isDragging, setIsDragging] =
    useState(false);

  const [isReading, setIsReading] =
    useState(false);

  const [isAnalyzing, setIsAnalyzing] =
    useState(false);

  const [trip, setTrip] =
    useState<Trip | null>(null);

  const [calendarFlight, setCalendarFlight] =
    useState<CalendarFlight | null>(null);

  const [calendarError, setCalendarError] =
    useState("");

  const [activeSource, setActiveSource] =
    useState<"calendar" | "manual" | null>(
      null
    );

  const fileInputRef =
    useRef<HTMLInputElement>(null);

  const dragCounter =
    useRef(0);

  const analysisInProgress =
    useRef(false);

  // ========================================
  // CALENDAR DISCOVERY
  // ========================================

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadCalendarFlight() {
      try {
        const response = await fetch(
          "/api/lifedrop/calendar",
          {
            cache: "no-store",

            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (
          !response.ok ||
          !data ||
          typeof data !== "object" ||
          !("flight" in data)
        ) {
          throw new Error(
            "Calendar request failed."
          );
        }

        if (controller.signal.aborted) {
          return;
        }

        if (data.flight === null) {
          setCalendarFlight(null);

          return;
        }

        const flight = data.flight;

        if (
          !flight ||
          typeof flight.title !== "string" ||
          typeof flight.startsAt !== "string" ||
          !Number.isFinite(
            Date.parse(flight.startsAt)
          )
        ) {
          throw new Error(
            "Invalid calendar flight."
          );
        }

        setCalendarFlight({
          title: flight.title,

          startsAt: flight.startsAt,

          location:
            typeof flight.location === "string"
              ? flight.location
              : null,
        });

        setCalendarError("");
      } catch {
        if (!controller.signal.aborted) {
          setCalendarError(
            "Calendar suggestions are currently unavailable."
          );
        }
      }
    }

    void loadCalendarFlight();

    return () => controller.abort();
  }, []);

  const canSubmit =
    !isReading &&
    !isAnalyzing &&
    (
      text.trim().length > 0 ||
      image !== null
    );

  // ========================================
  // SCREENSHOT HANDLING
  // ========================================

  async function handleImage(file: File) {
    if (
      isReading ||
      analysisInProgress.current
    ) {
      return;
    }

    setError(null);
    setIsReading(true);

    try {
      const result =
        await readImage(file);

      setImage(result);
      setTrip(null);
      setActiveSource(null);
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
    setActiveSource(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // ========================================
  // UNIFIED LIFEDROP ANALYSIS
  // ========================================

  async function handleSubmit(
    calendarText?: string
  ) {
    if (
      isReading ||
      isAnalyzing ||
      analysisInProgress.current ||
      (!calendarText && !canSubmit)
    ) {
      return;
    }

    analysisInProgress.current = true;

    setError(null);
    setTrip(null);
    setIsAnalyzing(true);

    setActiveSource(
      calendarText
        ? "calendar"
        : "manual"
    );

    try {
      const result = await analyzeTrip(
        calendarText
          ? {
              text: calendarText,
            }
          : {
              text:
                text.trim() || undefined,

              image:
                image?.dataUrl,
            }
      );

      setTrip(result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      analysisInProgress.current = false;

      setIsAnalyzing(false);
    }
  }

  // ========================================
  // CALENDAR TO LIFEDROP
  // ========================================

  function handleCalendarFlight() {
    if (
      !calendarFlight ||
      isReading ||
      isAnalyzing ||
      analysisInProgress.current
    ) {
      return;
    }

    const calendarText =
      createCalendarInput(calendarFlight);

    void handleSubmit(calendarText);
  }

  return (
    <div className="w-full">

      {/* CALENDAR SUGGESTION */}

      {calendarFlight && (
        <section className="mb-5 overflow-hidden rounded-2xl border border-border bg-surface">

          <div className="p-5">

            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-sixt">
              <CalendarDays size={16} />

              Calendar suggestion
            </div>

            <div className="mt-4 flex items-start gap-4">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-background text-sixt">
                <Plane size={23} />
              </div>

              <div className="min-w-0 flex-1">

                <p className="text-xs text-muted">
                  Upcoming flight
                </p>

                <h2 className="mt-1 text-lg font-semibold text-foreground">
                  {calendarFlight.title}
                </h2>

                <p className="mt-2 text-sm text-muted">
                  {formatCalendarDate(
                    calendarFlight.startsAt
                  )}
                  {" · Munich time"}
                </p>

                {calendarFlight.location && (
                  <p className="mt-1 text-xs text-muted">
                    {calendarFlight.location}
                  </p>
                )}

              </div>

            </div>

            <p className="mt-4 text-sm leading-relaxed text-muted">
              Planning a trip? We can find a ride
              that fits your upcoming flight.
            </p>

            <button
              type="button"
              disabled={
                isReading ||
                isAnalyzing
              }
              onClick={handleCalendarFlight}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-sixt px-5 py-3 text-sm font-medium text-background transition-colors hover:bg-sixt-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {isAnalyzing &&
              activeSource === "calendar" ? (
                <>
                  Planning your ride...

                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                </>
              ) : (
                <>
                  Plan from this flight

                  <ArrowRight size={17} />
                </>
              )}
            </button>

          </div>

          {trip &&
            activeSource === "calendar" && (
              <div className="border-t border-border bg-background px-5 py-3">

                <p className="text-xs text-muted">
                  Your flight has been imported
                  into LifeDrop.
                </p>

              </div>
            )}

        </section>
      )}

      {calendarError && (
        <p className="mb-3 text-xs text-muted">
          {calendarError}
        </p>
      )}

      {/* MANUAL LIFEDROP INPUT */}

      <form
        onSubmit={(event) => {
          event.preventDefault();

          void handleSubmit();
        }}

        onDragEnter={(event) => {
          event.preventDefault();

          if (
            isReading ||
            isAnalyzing ||
            !event.dataTransfer.types.includes(
              "Files"
            )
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

          const file =
            event.dataTransfer.files[0];

          if (
            file &&
            !isReading &&
            !isAnalyzing
          ) {
            void handleImage(file);
          }
        }}

        onPaste={(event) => {
          const file = Array.from(
            event.clipboardData.files
          ).find((file) =>
            file.type.startsWith("image/")
          );

          if (file) {
            event.preventDefault();

            if (
              !isReading &&
              !isAnalyzing
            ) {
              void handleImage(file);
            }
          }
        }}

        className={`relative rounded-2xl border bg-surface p-5 transition-colors ${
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
          disabled={
            isReading ||
            isAnalyzing
          }
          onChange={(event) => {
            const file =
              event.target.files?.[0];

            if (
              file &&
              !isReading &&
              !isAnalyzing
            ) {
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

            setActiveSource(null);
          }}
          maxLength={MAX_TEXT_LENGTH}
          placeholder="Tell us what life has planned for you..."
          aria-label="Describe your travel plans"
          rows={5}
          className="w-full resize-none bg-transparent text-base leading-relaxed text-foreground placeholder:text-muted focus:outline-none"
          disabled={isAnalyzing}
        />

        {/* SCREENSHOT PREVIEW */}

        {image && (
          <div className="mt-4 flex items-center gap-4 rounded-xl border border-border bg-background p-3">

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.dataUrl}
              alt="Attached travel screenshot"
              className="h-20 w-20 shrink-0 rounded-lg border border-border object-contain"
            />

            <div className="min-w-0 flex-1">

              <p className="truncate text-sm font-medium">
                {image.name}
              </p>

              <p className="mt-1 text-xs text-muted">
                {(image.size / 1024).toFixed(0)}
                {" KB · Screenshot attached"}
              </p>

              <p className="mt-1 text-xs text-muted">
                Ready to analyze
              </p>

            </div>

            <button
              type="button"
              onClick={removeImage}
              disabled={
                isReading ||
                isAnalyzing
              }
              aria-label="Remove screenshot"
              className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>

          </div>
        )}

        {/* ANALYSIS ERROR */}

        {error && (
          <p
            role="alert"
            className="mt-3 text-sm text-sixt"
          >
            {error}
          </p>
        )}

        {/* INPUT ACTIONS */}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">

          <button
            type="button"
            onClick={() =>
              fileInputRef.current?.click()
            }
            disabled={
              isReading ||
              isAnalyzing
            }
            className="flex items-center gap-2 text-sm text-muted transition-colors hover:text-foreground disabled:opacity-50"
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sixt px-5 py-3 font-medium text-background transition-colors hover:bg-sixt-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted sm:w-auto"
          >
            {isAnalyzing &&
            activeSource === "manual"
              ? "Analyzing your plans..."
              : "Find my ride"}

            {isAnalyzing &&
            activeSource === "manual" ? (
              <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" />
            ) : (
              <ArrowRight className="h-5 w-5" />
            )}
          </button>

        </div>

        {/* DRAG AND DROP OVERLAY */}

        {isDragging && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-sixt bg-background/95">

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

      {/* SHARED ANALYSIS LOADING */}

      {isAnalyzing && (
        <LifeDropLoading />
      )}

      {/* SINGLE RENTAL INTELLIGENCE PIPELINE */}

      {trip && (
        <LifeDropResult trip={trip} />
      )}

      {/* EXISTING ROUTE REPLAY */}

      {trip && (
        <p className="mt-6 text-center">
          <a
            href="/replay/index.html"
            className="text-sm font-medium text-muted transition-colors hover:text-sixt"
          >
            Open Route Replay
          </a>
        </p>
      )}

    </div>
  );
}