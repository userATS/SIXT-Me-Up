"use client";

import {
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowRight,
  CalendarDays,
  Check,
  CreditCard,
  Gauge,
  Info,
  LoaderCircle,
  MapPin,
  Mail,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  BriefcaseBusiness,
} from "lucide-react";

import Link from "next/link";

import BookingAssistant from "./BookingAssistant";

import CustomerPreferences
  from "@/features/customer/components/CustomerPreferences";

import type {
  BookingReviewSession,
  BookingReviewChange,
} from "@/types/booking-review";

import type {
  OfferPrice,
} from "@/types/offer";

import {
  requestBookingReviewUpdate,
} from "@/features/booking/client";

import {
  saveBookingReviewSession,
  clearBookingReviewSession,
} from "@/features/booking/session";

function formatPrice(price: OfferPrice) {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: price.currency,
  }).format(price.amount);
}

function formatDate(value: string | null) {
  if (!value) return "Not specified";

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/
  );

  if (!match) return value;

  const [, year, month, day, time] = match;

  const date = new Date(
    `${year}-${month}-${day}T12:00:00Z`
  );

  return (
    new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date) +
    ` · ${time}`
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#333333] bg-[#1c1c1c] p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="text-[#ff5000]">
          {icon}
        </span>

        <h2 className="text-lg font-semibold">
          {title}
        </h2>
      </div>

      {children}
    </section>
  );
}

function PackageOption({
  selected,
  title,
  description,
  price,
  disabled,
  onSelect,
}: {
  selected: boolean;
  title: string;
  description?: string | null;
  price?: string | null;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled || selected}
      aria-pressed={selected}
      onClick={onSelect}
      className={`w-full rounded-xl border p-4 text-left transition-colors disabled:cursor-default ${
        selected
          ? "border-[#ff5000] bg-[#262626]"
          : "border-[#333333] bg-[#101010] hover:border-[#a3a3a3]"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
            selected
              ? "border-[#ff5000] bg-[#ff5000] text-[#101010]"
              : "border-[#a3a3a3]"
          }`}
        >
          {selected && <Check size={13} />}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            {title}
          </p>

          {description && (
            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#a3a3a3]">
              {description}
            </p>
          )}

          {price && (
            <p className="mt-2 text-xs font-medium text-white">
              {price}
            </p>
          )}
        </div>

        {selected && (
          <span className="text-xs text-[#ff5000]">
            Selected
          </span>
        )}
      </div>
    </button>
  );
}

export default function BookingReview({
  initialSession,
}: {
  initialSession: BookingReviewSession;
}) {
  const [session, setSession] =
    useState(initialSession);

  const [isUpdating, setIsUpdating] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [uncertain, setUncertain] =
    useState(false);

  const [finished, setFinished] =
    useState(false);

  const [emailStatus, setEmailStatus] =
    useState<"idle" | "sending" | "sent" | "failed">(
      "idle"
    );

  const emailSendingRef = useRef(false);

  const completionRef = useRef(false);

  const [acceptedWarnings, setAcceptedWarnings] =
    useState(false);

  const updatingRef = useRef(false);

  const [assistantBusy, setAssistantBusy] =
    useState(false);

  const {
    context,
    configuration,
    summary,
  } = session;

  const offer = configuration.offer;

  const mileage =
    configuration.mileageConfiguration;

  const protection =
    configuration.protection?.configuration;

  const addOns =
    configuration.addOns?.configuration;

  const extras =
    addOns?.options.addOns.filter(
      addon => !addon.isProtection
    ) ?? [];

  const total = summary.pricing.finalTotal;

  const requiredBudgetConflict =
    context.budget.strength === "required" &&
    context.budget.value !== null &&
    (
      summary.pricing.budgetStatus === "over_budget" ||
      summary.pricing.budgetStatus === "unknown"
    );

  const warnings = [
    ...new Set(summary.warnings),
  ];

  const disabled =
    isUpdating || uncertain || finished || assistantBusy;

  async function applyChange(
    change: BookingReviewChange
  ): Promise<BookingReviewSession | null> {
    if (
      updatingRef.current ||
      finished ||
      uncertain
    ) {
      return null;
    }

    updatingRef.current = true;

    setIsUpdating(true);
    setError(null);
    setAcceptedWarnings(false);

    try {
      const updated =
        await requestBookingReviewUpdate(
          session,
          change
        );

      if (
        updated.summary.bookingId !==
        summary.bookingId
      ) {
        throw new Error(
          "Booking identity mismatch."
        );
      }

      saveBookingReviewSession(updated);

      setSession(updated);
      setUncertain(false);

      return updated;
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to verify your rental."
      );

      setUncertain(true);

      return null;
    } finally {
      updatingRef.current = false;
      setIsUpdating(false);
    }
  }

  async function sendConfirmationEmail() {
    if (emailSendingRef.current) return;

    emailSendingRef.current = true;

    setEmailStatus("sending");

    try {
      const response = await fetch(
        "/api/rental/confirmation",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            session,
            acceptedWarnings,
          }),
          signal: AbortSignal.timeout(20000),
        }
      );

      const result = await response.json();

      if (!response.ok || result.success !== true) {
        throw new Error(
          "Confirmation email could not be sent."
        );
      }

      setEmailStatus("sent");

    } catch {
      setEmailStatus("failed");

    } finally {
      emailSendingRef.current = false;
    }
  }

  function continueToPayment() {
    if (
      disabled ||
      updatingRef.current ||
      completionRef.current ||
      requiredBudgetConflict ||
      (warnings.length > 0 && !acceptedWarnings)
    ) {
      return;
    }

    completionRef.current = true;

    setFinished(true);

    void sendConfirmationEmail();
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">

      <div className="mb-10">
        <p className="text-xs font-bold uppercase tracking-widest text-[#ff5000]">
          SIXT ME UP / Booking Review
        </p>

        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
          Your ride is ready.
        </h1>

        <p className="mt-3 text-sm text-[#a3a3a3]">
          Review and personalize your rental before continuing.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">

        <div className="space-y-5">

          {/* VEHICLE */}

          <section className="overflow-hidden rounded-2xl border border-[#333333] bg-[#1c1c1c] p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#a3a3a3]">
              Your vehicle
            </p>

            {offer.imageUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={offer.imageUrl}
                alt={offer.title}
                className="mx-auto my-4 h-48 w-full object-contain"
              />
            )}

            <h2 className="text-2xl font-bold">
              {offer.title}
            </h2>

            <p className="mt-1 text-sm text-[#a3a3a3]">
              {offer.subtitle}
            </p>

            <div className="mt-4 flex flex-wrap gap-4 text-sm text-[#a3a3a3]">
              {offer.passengerCount !== null && (
                <span className="flex items-center gap-2">
                  <Users size={16} />
                  {offer.passengerCount} passengers
                </span>
              )}

              {offer.luggageCount !== null && (
                <span className="flex items-center gap-2">
                  <BriefcaseBusiness size={16} />
                  {offer.luggageCount} bags
                </span>
              )}

              <span className="capitalize">
                {offer.transmission}
              </span>
            </div>
          </section>

          {/* RENTAL DETAILS */}

          <Section
            icon={<CalendarDays size={20} />}
            title="Rental details"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#a3a3a3]">
                  Pick-up
                </p>

                <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
                  <MapPin size={15} className="text-[#ff5000]" />
                  {summary.pickupLocation}
                </p>

                <p className="mt-2 text-sm text-[#a3a3a3]">
                  {formatDate(summary.pickupDateTime)}
                </p>
              </div>

              <div>
                <p className="text-xs text-[#a3a3a3]">
                  Return
                </p>

                <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
                  <MapPin size={15} className="text-[#ff5000]" />
                  {summary.returnLocation}
                </p>

                <p className="mt-2 text-sm text-[#a3a3a3]">
                  {formatDate(summary.returnDateTime)}
                </p>
              </div>
            </div>
          </Section>

          {/* MILEAGE */}

          <Section
            icon={<Gauge size={20} />}
            title="Mileage"
          >
            <div className="space-y-3">
              {mileage?.options.plans.map(plan => (
                <PackageOption
                  key={plan.id}
                  selected={plan.isSelected}
                  title={plan.title}
                  description={plan.description}
                  price={plan.priceLabel}
                  disabled={disabled}
                  onSelect={() =>
                    void applyChange({
                      type: "mileage",
                      planId: plan.id,
                    })
                  }
                />
              ))}
            </div>
          </Section>

          {/* PROTECTION */}

          <Section
            icon={<ShieldCheck size={20} />}
            title="Protection"
          >
            <div className="space-y-3">
              {protection?.options.packages.map(pkg => (
                <PackageOption
                  key={pkg.id}
                  selected={pkg.isSelected}
                  title={pkg.name}
                  description={[
                    pkg.deductibleText,
                    ...pkg.features,
                  ].filter(Boolean).join("\n")}
                  price={pkg.priceLabel}
                  disabled={disabled}
                  onSelect={() =>
                    void applyChange({
                      type: "protection",
                      packageId: pkg.id,
                    })
                  }
                />
              ))}
            </div>
          </Section>

          {/* EXTRAS */}

          <Section
            icon={<SlidersHorizontal size={20} />}
            title="Rental extras"
          >
            {extras.length === 0 && (
              <p className="text-sm text-[#a3a3a3]">
                No additional extras are available.
              </p>
            )}

            <div className="divide-y divide-[#333333]">
              {extras.map(addon => {
                const quantity =
                  addon.selectedQuantity ??
                  (addon.isSelected ? null : 0);

                const minimum = Math.max(
                  1,
                  addon.minimumQuantity ?? 1
                );

                const maximum =
                  addon.maximumQuantity;

                return (
                  <div
                    key={addon.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {addon.name}
                      </p>

                      {addon.description && (
                        <p className="mt-1 text-xs text-[#a3a3a3]">{addon.description}</p>
                      )}
                      {addon.pricing.label && (
                        <p className="mt-1 text-xs text-[#a3a3a3]">
                          {addon.pricing.label}
                        </p>
                      )}

                      {quantity === null && (
                        <p className="mt-1 text-xs text-[#a3a3a3]">
                          Quantity could not be verified.
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        aria-label={`Decrease ${addon.name}`}
                        disabled={
                          disabled ||
                          quantity === null ||
                          quantity === 0
                        }
                        onClick={() =>
                          void applyChange({
                            type: "addon",
                            addOnId: addon.id,
                            quantity:
                              (quantity ?? 0) <= minimum
                                ? 0
                                : (quantity ?? 0) - 1,
                          })
                        }
                        className="h-9 w-9 rounded-lg border border-[#333333] text-lg disabled:opacity-30"
                      >
                        −
                      </button>

                      <span className="w-5 text-center text-sm">
                        {quantity ?? "?"}
                      </span>

                      <button
                        type="button"
                        aria-label={`Increase ${addon.name}`}
                        disabled={
                          disabled ||
                          quantity === null ||
                          maximum === null ||
                          (
                            quantity !== null &&
                            Math.max(
                              minimum,
                              quantity + 1
                            ) > maximum
                          )
                        }
                        onClick={() =>
                          void applyChange({
                            type: "addon",
                            addOnId: addon.id,
                            quantity: Math.max(
                              minimum,
                              (quantity ?? 0) + 1
                            ),
                          })
                        }
                        className="h-9 w-9 rounded-lg border border-[#333333] text-lg disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>

          <BookingAssistant
            session={session}
            disabled={isUpdating || uncertain || finished}
            onBusyChange={setAssistantBusy}
            onChange={applyChange}
          />

          <CustomerPreferences
            session={session}
            finished={finished}
          />

        </div>

        {/* STICKY PRICE SUMMARY */}

        <aside className="space-y-4 lg:sticky lg:top-6">

          <section
            aria-busy={isUpdating}
            className="rounded-2xl border border-[#333333] bg-[#1c1c1c] p-6"
          >
            <h2 className="text-lg font-semibold">
              Booking summary
            </h2>

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-[#a3a3a3]">
                  Vehicle
                </span>
                <span>{offer.title}</span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-[#a3a3a3]">
                  Mileage
                </span>
                <span className="text-right">
                  {summary.mileage?.name}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-[#a3a3a3]">
                  Protection
                </span>
                <span className="text-right">
                  {summary.protection?.name}
                </span>
              </div>

              {summary.addOns.map(addon => (
                <div
                  key={addon.id}
                  className="flex justify-between gap-3"
                >
                  <span className="text-[#a3a3a3]">
                    {addon.name}
                  </span>

                  <span>
                    × {addon.quantity ?? "?"}
                  </span>
                </div>
              ))}
            </div>

            <div
              aria-live="polite"
              className="mt-6 border-t border-[#333333] pt-5"
            >
              <p className="text-xs text-[#a3a3a3]">
                {isUpdating
                  ? "Updating rental total"
                  : uncertain
                    ? "Last verified total"
                    : "Verified rental total"}
              </p>

              {isUpdating ? (
                <div className="mt-3 flex h-10 items-center gap-3">
                  <LoaderCircle
                    size={24}
                    className="animate-spin text-[#ff5000]"
                  />
                  <div className="h-7 w-28 animate-pulse rounded bg-[#333333]" />
                </div>
              ) : (
                <p className="mt-2 text-4xl font-bold tracking-tight">
                  {formatPrice(total)}
                </p>
              )}

              <p className="mt-2 text-xs text-[#a3a3a3]">
                {uncertain ? "The latest change could not be verified." : isUpdating ? "Checking SIXT's latest price." : "Verified through SIXT. Option prices are quotes, not an itemized total."}
              </p>
            </div>

            {context.budget.value && (
              <div className="mt-4 rounded-xl bg-[#262626] p-3 text-xs">
                <p className="text-[#a3a3a3]">
                  Your budget
                </p>

                <p className="mt-1 font-semibold">
                  {context.budget.value.amount}{" "}
                  {context.budget.value.currency}
                </p>

                <p className="mt-2 text-[#a3a3a3]">
                  {summary.pricing.budgetStatus === "within_budget"
                    ? "Within your budget"
                    : summary.pricing.budgetStatus === "over_budget"
                      ? "Above your budget"
                      : "Budget not verified"}
                </p>
              </div>
            )}

            {warnings.length > 0 && (
              <div className="mt-5 space-y-3 rounded-xl border border-[#333333] p-3">
                <p className="flex items-center gap-2 text-xs font-semibold">
                  <Info size={15} />
                  Important rental details
                </p>

                {warnings.map(warning => (
                  <p
                    key={warning}
                    className="text-xs leading-relaxed text-[#a3a3a3]"
                  >
                    {warning}
                  </p>
                ))}

                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={acceptedWarnings}
                    disabled={disabled}
                    onChange={event =>
                      setAcceptedWarnings(
                        event.target.checked
                      )
                    }
                    className="mt-0.5 accent-[#ff5000]"
                  />

                  I have reviewed these details.
                </label>
              </div>
            )}

            {summary.missingDriverFields.length > 0 && (
              <p className="mt-4 text-xs leading-relaxed text-[#a3a3a3]">
                Driver information is required before a real reservation can be confirmed.
              </p>
            )}

            <button
              type="button"
              disabled={
                disabled ||
                requiredBudgetConflict ||
                (
                  warnings.length > 0 &&
                  !acceptedWarnings
                )
              }
              onClick={continueToPayment}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff5000] px-4 py-4 text-sm font-bold text-[#101010] transition-colors hover:bg-[#e64800] disabled:opacity-40"
            >
              <CreditCard size={18} />
              {finished
                ? "Demo completed"
                : "Continue to payment"}
              {!finished && <ArrowRight size={17} />}
            </button>

            <p className="mt-3 text-center text-xs leading-relaxed text-[#a3a3a3]">
              Demo only. No payment or reservation will be processed.
            </p>
          </section>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#333333] bg-[#1c1c1c] p-4"
            >
              <p className="text-sm text-[#ff5000]">
                {error}
              </p>

              <p className="mt-2 text-xs text-[#a3a3a3]">
                The provider state is uncertain. Start a new rental to avoid using outdated information.
              </p>
            </div>
          )}

          {finished && (
            <div
              role="status"
              className="rounded-xl border border-[#333333] bg-[#1c1c1c] p-5"
            >
              <Check
                size={24}
                className="mb-3 text-[#ff5000]"
              />

              <h3 className="font-semibold">
                Your rental review is complete.
              </h3>

              <p className="mt-2 text-sm text-[#a3a3a3]">
                Your personalized package is ready.
                No payment has been taken and no reservation has been confirmed.
              </p>

              <div
                aria-live="polite"
                className="mt-5 border-t border-[#333333] pt-4"
              >
                <div className="flex items-start gap-3">

                  {emailStatus === "sending" ? (
                    <LoaderCircle
                      size={18}
                      className="mt-0.5 shrink-0 animate-spin text-[#ff5000]"
                    />
                  ) : (
                    <Mail
                      size={18}
                      className="mt-0.5 shrink-0 text-[#ff5000]"
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">

                      {emailStatus === "sending"
                        ? "Sending your confirmation..."
                        : emailStatus === "sent"
                          ? "Confirmation email sent"
                          : emailStatus === "failed"
                            ? "Email delivery could not be confirmed"
                            : "Rental confirmation"}

                    </p>

                    <p className="mt-1 text-xs leading-relaxed text-[#a3a3a3]">

                      {emailStatus === "sending"
                        ? "Preparing your personalized rental summary."
                        : emailStatus === "sent"
                          ? "Your demo confirmation has been submitted to the email service. Check your inbox."
                          : emailStatus === "failed"
                            ? "Your demo is complete. You can retry sending the email."
                            : "Your personalized rental summary."}

                    </p>

                    {emailStatus === "failed" && (
                      <button
                        type="button"
                        onClick={() =>
                          void sendConfirmationEmail()
                        }
                        className="mt-3 rounded-lg border border-[#333333] px-3 py-2 text-xs font-medium text-white transition-colors hover:border-[#ff5000]"
                      >
                        Retry email
                      </button>
                    )}

                  </div>
                </div>
              </div>
            </div>
          )}

          <Link
            href="/lifedrop"
            onClick={() =>
              clearBookingReviewSession()
            }
            className={`block text-center text-sm text-[#a3a3a3] hover:text-white ${
              isUpdating || assistantBusy || emailStatus === "sending"
                ? "pointer-events-none opacity-40"
                : ""
            }`}
          >
            Start a new rental
          </Link>

        </aside>

      </div>
    </div>
  );
}