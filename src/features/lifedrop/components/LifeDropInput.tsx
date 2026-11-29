"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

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

import ProactiveSuggestions
  from "@/features/proactive/components/ProactiveSuggestions";

import type { ProactiveSuggestion } from "@/types/proactive";
import type { Trip } from "@/types/trip";

import CustomerMemoryControls
  from "@/features/customer/components/CustomerMemoryControls";

import LifeDropLoading from "./LifeDropLoading";
import LifeDropResult from "./LifeDropResult";

const MAX_TEXT_LENGTH = 10000;

export default function LifeDropInput({
  initialText = "",
}: {
  initialText?: string;
} = {}) {
  const [text, setText] = useState(initialText);
  const [image, setImage] =
    useState<LifeDropImage | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [trip, setTrip] =
    useState<Trip | null>(null);

  const [activeSuggestion, setActiveSuggestion] =
    useState<ProactiveSuggestion | null>(null);

  const fileInputRef =
    useRef<HTMLInputElement>(null);

  const dragCounter = useRef(0);

  const analyzingRef = useRef(false);

  const resultRef = useRef<HTMLDivElement>(null);

  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const target = error
      ? errorRef.current
      : isAnalyzing || trip
        ? resultRef.current
        : null;

    if (!target) return;

    let secondFrame = 0;

    const frame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        const reducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;

        target.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "start",
        });
      });
    });

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(secondFrame);
    };
  }, [isAnalyzing, trip, error]);

  const canSubmit =
    !isReading &&
    !isAnalyzing &&
    (text.trim().length > 0 || image !== null);

  async function handleImage(file: File) {
    if (analyzingRef.current) return;

    setError(null);
    setIsReading(true);

    try {
      const result = await readImage(file);

      setImage(result);
      setTrip(null);
      setActiveSuggestion(null);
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
    setActiveSuggestion(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(
    suggestion?: ProactiveSuggestion
  ) {
    if (
      analyzingRef.current ||
      isReading ||
      (!suggestion && !canSubmit)
    ) {
      return;
    }

    analyzingRef.current = true;

    setError(null);
    setTrip(null);
    setIsAnalyzing(true);

    setActiveSuggestion(
      suggestion ?? null
    );

    try {
      const result = await analyzeTrip({
        text: suggestion
          ? suggestion.rentalInput
          : text.trim() || undefined,

        image: suggestion
          ? undefined
          : image?.dataUrl,
      });

      setTrip(result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      analyzingRef.current = false;
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="w-full">

      {!initialText && (
        <Link
          href="/vibe"
          className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-[#333333] bg-[#1c1c1c] p-4 transition-colors hover:border-[#ff5000]"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#ff5000]">
              NEW / SIXT VIBE
            </p>

            <p className="mt-2 text-sm font-semibold">
              Your playlist. Your ride.
            </p>

            <p className="mt-1 text-xs text-[#a3a3a3]">
              Find the car that matches your soundtrack.
            </p>
          </div>

          <ArrowRight
            size={20}
            className="shrink-0 text-[#ff5000]"
          />
        </Link>
      )}

      <ProactiveSuggestions
        disabled={isReading || isAnalyzing}
        onSelect={(suggestion) => {
          void handleSubmit(suggestion);
        }}
      />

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
            !event.dataTransfer.types.includes("Files")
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

          if (file && !isReading && !isAnalyzing) {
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
            setActiveSuggestion(null);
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
              className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        {error && (
          <p
            ref={errorRef}
            role="alert"
            className="mt-3 scroll-mt-8 text-sm text-sixt"
          >
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <button
            type="button"
            onClick={() =>
              fileInputRef.current?.click()
            }
            disabled={isReading || isAnalyzing}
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
            {isAnalyzing
              ? "Analyzing your plans..."
              : "Find my ride"}

            {isAnalyzing ? (
              <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" />
            ) : (
              <ArrowRight className="h-5 w-5" />
            )}
          </button>
        </div>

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

      <CustomerMemoryControls
        disabled={isReading || isAnalyzing || trip !== null}
      />

      <div
        ref={resultRef}
        className={`scroll-mt-8 ${
          isAnalyzing || trip
            ? "min-h-[calc(100svh-4rem)]"
            : ""
        }`}
      >
        {isAnalyzing && <LifeDropLoading />}

        {trip && (
          <LifeDropResult
            trip={trip}
            calendarSuggestion={activeSuggestion}
          />
        )}
      </div>
    </div>
  );
}