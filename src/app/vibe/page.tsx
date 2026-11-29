"use client";

import { useRef, useState } from "react";

import SiteHeader from "@/app/components/SiteHeader";

import {
  ArrowRight,
  AudioLines,
  CarFront,
  Check,
  ChevronDown,
  Headphones,
  Link2,
  LoaderCircle,
  Music2,
  Sparkles,
  Zap,
} from "lucide-react";

import LifeDropInput
  from "@/features/lifedrop/components/LifeDropInput";

type Track = {
  title: string;
  artist: string;
};

type VibeResult = {
  vibe: {
    title: string;
    mood: string;
    tagline: string;
    description: string;

    vehicleCategory:
      | "SUV"
      | "SEDAN"
      | "HATCHBACK"
      | "CONVERTIBLE";

    vehicleStyle: string;
    reason: string;
    tags: string[];
    evidence: Track[];
  };

  playlist: {
    title: string;
    totalTracks: number;
    tracks: Track[];
  };
};

type Vehicle = {
  id: string;
  title: string;
  subtitle: string | null;
  category: string;
  imageUrl: string;
  transmission: string;
  isElectric: boolean;
  exactMatch: boolean;
  reason: string;
  bodyStyle: string;
};

type Preview = {
  location: string;
  pickupDate: string;
  returnDate: string;
  pickupTime: string;
  returnTime: string;
  retrievedAt: string;
  totalOffers: number;
  verifiedOffers: number;
  uniqueVehicles: number;
  excludedOffers: number;
  pagesFetched: number;
  totalPages: number;
  complete: boolean;
};

function isPlaylistLink(value: string) {
  try {
    const url = new URL(value.trim());

    return (
      url.protocol === "https:" &&
      url.hostname === "listenbrainz.org" &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^\/playlist\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\/?$/i.test(
        url.pathname
      )
    );
  } catch {
    return false;
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(
    new Date(`${value}T12:00:00Z`)
  );
}

function VehicleImage({
  vehicle,
  large = false,
}: {
  vehicle: Vehicle;
  large?: boolean;
}) {
  const [failed, setFailed] =
    useState(false);

  return (
    <div
      className={`relative flex w-full items-center justify-center overflow-hidden ${
        large
          ? "h-64 sm:h-80 lg:h-[420px]"
          : "h-28 sm:h-36"
      }`}
    >
      {failed ? (
        <div className="flex flex-col items-center gap-2 text-[#a3a3a3]">

          <CarFront
            size={large ? 72 : 32}
            strokeWidth={1}
          />

          <span className="text-xs">
            Image unavailable
          </span>

        </div>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={vehicle.imageUrl}
          alt={vehicle.title}
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      )}
    </div>
  );
}

export default function VibePage() {
  const [url, setUrl] = useState("");

  const [loading, setLoading] =
    useState(false);

  const [loadingMessage, setLoadingMessage] =
    useState("");

  const [error, setError] =
    useState<string | null>(null);

  const [vehicleError, setVehicleError] =
    useState<string | null>(null);

  const [result, setResult] =
    useState<VibeResult | null>(null);

  const [vehicles, setVehicles] =
    useState<Vehicle[]>([]);

  const [preview, setPreview] =
    useState<Preview | null>(null);

  const [selectedIndex, setSelectedIndex] =
    useState(0);

  const [rentalInput, setRentalInput] =
    useState<string | null>(null);

  const requestRef = useRef(false);

  const rentalRef =
    useRef<HTMLElement>(null);

  const resultRef =
    useRef<HTMLElement>(null);

  const validUrl = isPlaylistLink(url);

  const selectedVehicle =
    vehicles[selectedIndex] ?? null;

  const alternatives = vehicles
    .map((vehicle, index) => ({
      vehicle,
      index,
    }))
    .filter(
      item => item.index !== selectedIndex
    );

  function resetResult() {
    setResult(null);
    setVehicles([]);
    setPreview(null);
    setSelectedIndex(0);
    setRentalInput(null);
    setError(null);
    setVehicleError(null);
  }

  async function generateVibe() {
    if (
      !validUrl ||
      requestRef.current
    ) {
      return;
    }

    requestRef.current = true;

    resetResult();

    setLoading(true);

    setLoadingMessage(
      "Reading your soundtrack..."
    );

    try {
      const response = await fetch(
        "/api/vibe",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            url: url.trim(),
          }),

          signal: AbortSignal.timeout(85000),
        }
      );

      const data = await response.json();

      if (
        !response.ok ||
        data.success !== true ||
        !data.vibe ||
        !data.playlist
      ) {
        throw new Error(
          data.error ??
          "Your playlist could not be analyzed."
        );
      }

      const analysis: VibeResult = {
        vibe: data.vibe,
        playlist: data.playlist,
      };

      setResult(analysis);

      setLoadingMessage(
        "Finding your ride in the SIXT fleet..."
      );

      try {
        const vehicleResponse = await fetch(
          "/api/vibe/vehicles",
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
            },

            body: JSON.stringify({
              category:
                analysis.vibe.vehicleCategory,

              title: analysis.vibe.title,

              mood: analysis.vibe.mood,

              description:
                analysis.vibe.description,

              tags: analysis.vibe.tags,

              tracks: analysis.playlist.tracks,
            }),

            signal: AbortSignal.timeout(120000),
          }
        );

        const vehicleData =
          await vehicleResponse.json();

        if (
          !vehicleResponse.ok ||
          vehicleData.success !== true ||
          !Array.isArray(vehicleData.vehicles)
        ) {
          throw new Error(
            vehicleData.error ??
            "SIXT vehicles could not be loaded."
          );
        }

        setVehicles(vehicleData.vehicles);

        setPreview(
          vehicleData.preview ?? null
        );

      } catch (error) {
        setVehicleError(
          error instanceof Error
            ? error.message
            : "SIXT vehicles could not be loaded."
        );
      }

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );

    } finally {
      requestRef.current = false;

      setLoading(false);

      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }
  }

  function rentMyVibe() {
    if (!result || rentalInput) return;

    const category =
      selectedVehicle?.bodyStyle ||
      selectedVehicle?.category ||
      result.vibe.vehicleCategory;

    const modelPreference =
      selectedVehicle
        ? `I like the ${selectedVehicle.title} or a similar vehicle. `
        : "";

    setRentalInput(
      `I would like to rent a car. ` +
      `My preferred vehicle category is ${category.toLowerCase()}. ` +
      modelPreference +
      `This is a preference, not a mandatory requirement. ` +
      `I am open to suitable alternatives.`
    );

    requestAnimationFrame(() => {
      rentalRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  return (
    <main className="min-h-screen bg-[#101010] text-white">

      <SiteHeader active="vibe" />

      <div className="mx-auto max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">

        {/* HERO */}

        <section className="mb-9">

          <div className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#ff5000]">

            <AudioLines size={17} />

            SIXT VIBE

          </div>

          <h1 className="text-5xl font-black leading-[0.95] tracking-tight sm:text-7xl">

            Your playlist.
            <br />

            <span className="text-[#ff5000]">
              Your ride.
            </span>

          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#a3a3a3] sm:text-base">
            Drop your soundtrack.
            Discover your next car.
          </p>

        </section>

        {/* PLAYLIST INPUT */}

        <section className="rounded-3xl border border-[#333333] bg-[#1c1c1c] p-5 sm:p-7">

          <div className="mb-5 flex items-center gap-3">

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#262626] text-[#ff5000]">
              <Headphones size={22} />
            </div>

            <div>

              <h2 className="font-bold">
                Drop your soundtrack.
              </h2>

              <p className="mt-1 text-xs text-[#a3a3a3]">
                One playlist. One perfect ride.
              </p>

            </div>

          </div>

          <form
            onSubmit={event => {
              event.preventDefault();
              void generateVibe();
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >

            <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-[#333333] bg-[#101010] px-4 focus-within:border-[#ff5000]">

              <Link2
                size={18}
                className="shrink-0 text-[#ff5000]"
              />

              <input
                type="url"
                required
                disabled={loading}
                value={url}
                maxLength={500}
                aria-label="ListenBrainz playlist link"
                placeholder="Paste your ListenBrainz playlist link"
                onChange={event => {
                  setUrl(event.target.value);
                  resetResult();
                }}
                className="vibe-playlist-input min-w-0 flex-1 bg-transparent py-4 text-sm outline-none placeholder:text-[#777777]"
              />

            </div>

            <button
              type="submit"
              disabled={!validUrl || loading}
              className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#ff5000] px-6 py-4 text-sm font-bold text-[#101010] transition-colors hover:bg-[#e64800] disabled:bg-[#262626] disabled:text-[#a3a3a3] disabled:hover:bg-[#262626]"
            >

              {loading ? (
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />
              ) : (
                <Sparkles size={18} />
              )}

              {loading
                ? "Matching..."
                : "Reveal my vibe"}

              {!loading && (
                <ArrowRight size={17} />
              )}

            </button>

          </form>

          {url.trim() && !validUrl && (
            <p className="mt-3 text-xs text-[#a3a3a3]">
              Please use a public ListenBrainz playlist link.
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 text-sm text-[#ff5000]"
            >
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">

            <p className="text-xs text-[#a3a3a3]">
              Real music. Real SIXT vehicles.
            </p>

            <a
              href="https://listenbrainz.org/"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-[#ff5000] hover:underline"
            >
              Explore ListenBrainz
            </a>

          </div>

        </section>

        {/* LOADING */}

        {loading && (

          <section
            role="status"
            className="mt-7 flex min-h-64 flex-col items-center justify-center rounded-3xl border border-[#333333] bg-[#1c1c1c] p-8 text-center"
          >

            <LoaderCircle
              size={38}
              className="animate-spin text-[#ff5000]"
            />

            <h2 className="mt-6 text-xl font-bold">
              {loadingMessage}
            </h2>

            <p className="mt-3 text-sm text-[#a3a3a3]">
              Music meets mobility.
            </p>

          </section>

        )}

        {/* VEHICLE RESULT */}

        {!loading && result && (

          <section
            ref={resultRef}
            className="mt-8 scroll-mt-6 space-y-5"
            aria-live="polite"
          >

            {/* MAIN MATCH */}

            <div className="overflow-hidden rounded-3xl border border-[#333333] bg-[#1c1c1c]">

              <div className="bg-[#101010] px-6 pt-7 sm:px-9 sm:pt-9">

                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff5000]">
                  Your driving vibe
                </p>

                <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                  {result.vibe.title}
                </h2>

                <div className="mt-4 flex flex-wrap gap-2">

                  {result.vibe.tags
                    .slice(0, 3)
                    .map((tag, index) => (

                      <span
                        key={`${tag}-${index}`}
                        className="rounded-full border border-[#333333] px-3 py-1.5 text-xs text-[#a3a3a3]"
                      >
                        {tag}
                      </span>

                    ))}

                </div>

                {selectedVehicle ? (

                  <VehicleImage
                    key={selectedVehicle.imageUrl}
                    vehicle={selectedVehicle}
                    large
                  />

                ) : (

                  <div className="flex h-48 flex-col items-center justify-center gap-4 text-[#a3a3a3]">

                    <CarFront
                      size={64}
                      strokeWidth={1}
                    />

                    <p className="text-sm">
                      No matching vehicle images available.
                    </p>

                  </div>

                )}

              </div>

              <div className="border-t border-[#333333] p-6 sm:p-9">

                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff5000]">

                  {selectedVehicle
                    ? selectedVehicle.exactMatch
                      ? "Your vibe match"
                      : "Closest available style"
                    : "Your preferred vehicle style"}

                </p>

                <h3 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">

                  {selectedVehicle
                    ? selectedVehicle.title
                    : result.vibe.vehicleCategory}

                </h3>

                {selectedVehicle?.subtitle && (
                  <p className="mt-2 text-xs text-[#a3a3a3]">
                    {selectedVehicle.subtitle}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">

                  <span className="rounded-full bg-[#262626] px-3 py-1.5 text-xs font-medium">

                    {selectedVehicle?.category ??
                      result.vibe.vehicleCategory}

                  </span>

                  {selectedVehicle &&
                    selectedVehicle.transmission !==
                      "unknown" && (

                      <span className="rounded-full bg-[#262626] px-3 py-1.5 text-xs capitalize">
                        {selectedVehicle.transmission}
                      </span>

                    )}

                  {selectedVehicle?.isElectric && (

                    <span className="flex items-center gap-1 rounded-full bg-[#262626] px-3 py-1.5 text-xs">

                      <Zap
                        size={12}
                        className="text-[#ff5000]"
                      />

                      Electric

                    </span>

                  )}

                </div>

                <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#a3a3a3]">

                  {selectedVehicle?.reason ??
                    result.vibe.tags
                      .slice(0, 3)
                      .join(". ") + "."}

                </p>

                {vehicleError && (

                  <p className="mt-4 text-sm text-[#ff5000]">
                    {vehicleError}
                  </p>

                )}

                <button
                  type="button"
                  disabled={rentalInput !== null}
                  onClick={rentMyVibe}
                  className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-[#ff5000] px-6 py-4 text-sm font-bold text-[#101010] transition-colors hover:bg-[#e64800] disabled:opacity-50"
                >

                  {rentalInput
                    ? <Check size={19} />
                    : <CarFront size={20} />}

                  {rentalInput
                    ? "Rental planner opened"
                    : "Rent my vibe"}

                  {!rentalInput && (
                    <ArrowRight size={18} />
                  )}

                </button>

                <p className="mt-3 text-center text-xs leading-relaxed text-[#a3a3a3]">
                  Vehicle models are illustrative.
                  Your actual rental is checked against
                  your dates and location.
                </p>

              </div>

            </div>

            {/* SIMILAR VEHICLES */}

            {alternatives.length > 0 && (

              <section className="rounded-3xl border border-[#333333] bg-[#1c1c1c] p-5 sm:p-7">

                <h3 className="text-xl font-bold">
                  More rides for your soundtrack.
                </h3>

                <p className="mt-2 text-xs text-[#a3a3a3]">
                  Explore similar SIXT vehicles.
                </p>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">

                  {alternatives.map(
                    ({ vehicle, index }) => (

                      <button
                        key={vehicle.id}
                        type="button"
                        disabled={rentalInput !== null}
                        onClick={() => {
                          setSelectedIndex(index);

                          resultRef.current?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          });
                        }}
                        className="overflow-hidden rounded-2xl border border-[#333333] bg-[#101010] p-4 text-left transition-colors hover:border-[#ff5000] disabled:cursor-default disabled:opacity-60"
                      >

                        <VehicleImage
                          key={vehicle.imageUrl}
                          vehicle={vehicle}
                        />

                        <div className="mt-3 flex items-center justify-between gap-3">

                          <div className="min-w-0">

                            <p className="font-bold">
                              {vehicle.title}
                            </p>

                            <p className="mt-1 text-xs text-[#a3a3a3]">
                              {vehicle.category}
                            </p>

                          </div>

                          <ArrowRight
                            size={18}
                            className="shrink-0 text-[#ff5000]"
                          />

                        </div>

                        <p className="mt-3 text-xs text-[#ff5000]">

                          {vehicle.exactMatch
                            ? "Vibe match"
                            : "Alternative style"}

                        </p>

                      </button>

                    )
                  )}

                </div>

              </section>

            )}

            {/* PREVIEW CONTEXT */}

            {preview && (

              <p className="px-2 text-xs leading-relaxed text-[#a3a3a3]">

                Fleet preview: {preview.location}
                {" · "}
                {formatDate(preview.pickupDate)}
                {" – "}
                {formatDate(preview.returnDate)}
                {" · "}
                Example rental period only.
                {" · "}
                {preview.uniqueVehicles} vehicle models evaluated.
                {!preview.complete && (
                  <span>
                    {" · "}
                    Partial fleet results.
                  </span>
                )}

              </p>

            )}

            {/* COLLAPSIBLE PLAYLIST EVIDENCE */}

            <details className="group rounded-2xl border border-[#333333] bg-[#1c1c1c]">

              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">

                <div className="flex items-center gap-3">

                  <Music2
                    size={19}
                    className="shrink-0 text-[#ff5000]"
                  />

                  <div>

                    <p className="text-sm font-bold">
                      Behind your vibe
                    </p>

                    <p className="mt-1 text-xs text-[#a3a3a3]">

                      {result.playlist.title}
                      {" · "}
                      {result.playlist.tracks.length}
                      {" tracks analyzed"}

                    </p>

                  </div>

                </div>

                <ChevronDown
                  size={18}
                  className="shrink-0 text-[#a3a3a3] transition-transform group-open:rotate-180"
                />

              </summary>

              <div className="border-t border-[#333333] p-5">

                <p className="text-sm leading-relaxed text-[#a3a3a3]">
                  {result.vibe.description}
                </p>

                <p className="mt-4 text-sm leading-relaxed text-[#a3a3a3]">
                  {result.vibe.reason}
                </p>

                <div className="mt-5 divide-y divide-[#333333]">

                  {result.vibe.evidence.map(
                    (track, index) => (

                      <div
                        key={index}
                        className="flex items-center gap-3 py-3"
                      >

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#262626] text-[#ff5000]">
                          <Music2 size={16} />
                        </div>

                        <div className="min-w-0">

                          <p className="truncate text-sm font-medium">
                            {track.title}
                          </p>

                          <p className="truncate text-xs text-[#a3a3a3]">
                            {track.artist}
                          </p>

                        </div>

                      </div>

                    )
                  )}

                </div>

                <p className="mt-4 text-xs text-[#a3a3a3]">
                  Music metadata from ListenBrainz
                  and MusicBrainz.
                </p>

              </div>

            </details>

          </section>

        )}

        {/* EXISTING RENTAL ENGINE */}

        {rentalInput && (

          <section
            ref={rentalRef}
            className="mt-10 scroll-mt-6 border-t border-[#333333] pt-9"
          >

            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff5000]">
              From vibe to reality
            </p>

            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
              Make it your next ride.
            </h2>

            <p className="mb-6 mt-3 text-sm text-[#a3a3a3]">
              Your vehicle preference is already included.
              Add your rental plans.
            </p>

            <LifeDropInput
              key={rentalInput}
              initialText={rentalInput}
            />

          </section>

        )}

        <footer className="mt-14 border-t border-[#333333] pt-6">

          <p className="text-xs text-[#a3a3a3]">
            SIXT ME UP / VIBE · HackaTUM 2026
          </p>

        </footer>

      </div>

    </main>
  );
}