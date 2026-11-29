"use client";

import type { ReactNode } from "react";

import { useEffect } from "react";

import { useRouter } from "next/navigation";

import {
  saveBookingReviewSession,
} from "@/features/booking/session";


import type {
  RentalConfigurationResult,
} from "@/types/rental-configuration";

import {
  Check,
  ChevronDown,
  Gauge,
  Info,
  LoaderCircle,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";

import type {
  RentalContext,
} from "@/types/rental";

import type {
  RentalOffer,
  OfferPrice,
} from "@/types/offer";

import {
  useRentalConfiguration,
} from "@/hooks/useRentalConfiguration";

import { providerPriceDifference } from "@/features/reality-check/pricing";

type RealityCheckProps = {
  context: RentalContext;

  offer: RentalOffer;

  onSnapshot?: (snapshot: {
    contextId: string;

    revision: number;

    offerId: string;

    matrixId: string;

    configuration: RentalConfigurationResult | null;

    verifiedTotal: OfferPrice | null;

    isConfiguring: boolean;
  }) => void;
};

function formatPrice(
  price: OfferPrice
): string {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: price.currency,
  }).format(price.amount);
}

function ConfigurationItem({
  icon,
  label,
  value,
  description,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  description?: string | null;
}) {
  return (
    <div className="flex items-start gap-4 py-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#262626] text-[#ff5000]">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[#a3a3a3]">
          {label}
        </p>

        <p className="mt-1 text-sm font-semibold text-white">
          {value}
        </p>

        {description && (
          <p className="mt-1 text-xs leading-relaxed text-[#a3a3a3]">
            {description}
          </p>
        )}
      </div>

      <Check
        size={16}
        className="mt-1 shrink-0 text-[#a3a3a3]"
      />
    </div>
  );
}

function Notice({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#333333] bg-[#262626] p-4">
      <Info
        size={17}
        className="mt-0.5 shrink-0 text-[#a3a3a3]"
      />

      <div className="text-sm leading-relaxed text-[#a3a3a3]">
        {children}
      </div>
    </div>
  );
}

export function RealityCheck({
  context,
  offer,
  onSnapshot,
}: RealityCheckProps) {
  const router = useRouter();

  const {
    configuration,
    summary,
    error,
    isConfiguring,
  } = useRentalConfiguration(
    context,
    offer
  );

  useEffect(() => {
  const currentConfiguration =
    configuration?.contextId === context.id &&
    configuration.revision === context.revision &&
    configuration.offer.id === offer.id &&
    configuration.offer.matrixId === offer.matrixId
      ? configuration
      : null;

  const verified =
    !isConfiguring &&
    !error &&
    currentConfiguration?.status === "ready" &&
    summary !== null;

  onSnapshot?.({
    contextId: context.id,

    revision: context.revision,

    offerId: offer.id,

    matrixId: offer.matrixId,

    configuration: currentConfiguration,

    verifiedTotal:
      verified && summary
        ? summary.pricing.finalTotal
        : null,

    isConfiguring,
  });
}, [
  context.id,
  context.revision,
  offer.id,
  offer.matrixId,
  configuration,
  summary,
  error,
  isConfiguring,
  onSnapshot,
]);

  const mileage =
    configuration
      ?.mileageConfiguration
      ?.selectedPlan;

  const protection =
    configuration
      ?.protection
      ?.configuration
      ?.selectedPackage;

  const extras =
    configuration
      ?.addOns
      ?.configuration
      ?.options
      .addOns.filter(
        (addon) =>
          addon.isSelected &&
          !addon.isProtection
      ) ?? [];

  const hasProviderError =
    configuration?.status === "provider_error";

  const requiresReview =
    configuration !== null &&
    configuration.status !== "ready";

  const isVerified =
    !isConfiguring &&
    !error &&
    !hasProviderError &&
    configuration?.status === "ready" &&
    summary !== null;

  const total =
    isVerified && summary
      ? summary.pricing.finalTotal
      : configuration?.actualTotal ??
        offer.totalPrice;

  const priceDifference = configuration
    ? providerPriceDifference(configuration.baseTotal, total)
    : null;

  const priceLabel = isVerified
    ? "Verified rental total"
    : hasProviderError || error
      ? "Last available price"
      : configuration?.actualTotal
        ? "Current rental total"
        : "Vehicle price";

  const budgetStatus =
    isVerified && summary
      ? summary.pricing.budgetStatus
      : configuration?.budgetStatus;

  const protectionWarnings =
    configuration
      ?.protection
      ?.matching
      ?.recommended
      ?.reasons
      .filter(
        (reason) =>
          reason.type === "warning"
      )
      .map(
        (reason) => reason.message
      ) ?? [];

  const warnings = [
    ...new Set([
      ...(configuration?.warnings ?? []),

      ...(summary?.warnings ?? []),

      ...protectionWarnings,
    ]),
  ];

  const hasFullVehicleExposure =
    protection?.deductible.type ===
    "full_vehicle_value";

  return (
    <section
      aria-busy={isConfiguring}
      className="overflow-hidden rounded-3xl border border-[#333333] bg-[#1c1c1c]"
    >
      <div className="p-6 sm:p-8">

        {/* HEADER */}

        <div className="flex items-center gap-2 text-[#ff5000]">
          <SlidersHorizontal size={17} />

          <span className="text-xs font-bold uppercase tracking-widest">
            Reality Check
          </span>
        </div>

        <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">
          Your rental. Your way.
        </h2>

        <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#a3a3a3]">
          Mileage, protection and extras tailored
          to your plans, without unnecessary upgrades.
        </p>

        {/* AUTOMATIC CONFIGURATION */}

        {isConfiguring && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center gap-4 rounded-2xl border border-[#333333] bg-[#262626] p-5"
          >
            <LoaderCircle
              size={22}
              className="shrink-0 animate-spin text-[#ff5000]"
            />

            <div>
              <p className="text-sm font-semibold text-white">
                {context.revision > 0
                  ? "Updating your rental"
                  : "Personalizing your rental"}
              </p>

              <p className="mt-1 text-xs leading-relaxed text-[#a3a3a3]">
                Applying your preferences and
                checking live SIXT prices.
              </p>
            </div>
          </div>
        )}

        {/* VERIFIED SELECTIONS */}

        {!isConfiguring && configuration && (
          <div className="mt-6 divide-y divide-[#333333]">

            {mileage && (
              <ConfigurationItem
                icon={<Gauge size={20} />}
                label="Mileage"
                value={mileage.title}
                description={
                  mileage.unlimited
                    ? "Unlimited kilometres"
                    : mileage.includedKilometers !== null
                      ? `${mileage.includedKilometers} kilometres included`
                      : mileage.description
                }
              />
            )}

            {protection && (
              <ConfigurationItem
                icon={<ShieldCheck size={20} />}
                label="Protection"
                value={protection.name}
                description={
                  protection.deductibleText
                }
              />
            )}

            {configuration.addOns?.configuration && (
              <ConfigurationItem
                icon={
                  <SlidersHorizontal size={20} />
                }
                label="Rental extras"
                value={
                  extras.length > 0
                    ? extras
                        .map((addon) => {
                          if (
                            addon.selectedQuantity === null
                          ) {
                            return `${addon.name} (quantity unverified)`;
                          }

                          return addon.selectedQuantity > 1
                            ? `${addon.selectedQuantity} × ${addon.name}`
                            : addon.name;
                        })
                        .join(", ")
                    : "No additional extras"
                }
                description={
                  extras.length > 0
                    ? "Selected for your rental"
                    : "No unnecessary upgrades added"
                }
              />
            )}

          </div>
        )}

        {/* PROTECTION EXPOSURE */}

        {!isConfiguring &&
          hasFullVehicleExposure && (
            <div className="mt-4">
              <Notice>
                No extra protection is currently
                selected. Your financial liability
                may extend to the full vehicle value.
                You can request additional protection
                in the conversation below.
              </Notice>
            </div>
          )}

        {/* CONFIGURATION ISSUES */}

        {!isConfiguring &&
          requiresReview &&
          configuration && (
            <div
              className="mt-5"
              role="status"
            >
              <Notice>
                {configuration.message}

                {!hasProviderError && (
                  <p className="mt-2">
                    Tell us what you would like to
                    change in the conversation below.
                  </p>
                )}
              </Notice>
            </div>
          )}

        {/* PROVIDER ERRORS */}

        {!isConfiguring && error && (
          <div
            className="mt-5"
            role="status"
          >
            <Notice>
              {error}
            </Notice>
          </div>
        )}

        {/* PROVIDER WARNINGS */}

        {!isConfiguring &&
          warnings.length > 0 && (
            <details className="mt-5 rounded-xl border border-[#333333] p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm text-[#a3a3a3]">
                Rental details to review

                <ChevronDown size={16} />
              </summary>

              <div className="mt-3 space-y-3">
                {warnings.map((warning) => (
                  <p
                    key={warning}
                    className="text-xs leading-relaxed text-[#a3a3a3]"
                  >
                    {warning}
                  </p>
                ))}
              </div>
            </details>
          )}

        {/* PRICE */}

        <div
          aria-live="polite"
          className="mt-6 rounded-2xl border border-[#333333] bg-[#101010] p-5"
        >

          <div className="flex items-center gap-2 text-[#a3a3a3]">
            <Wallet size={16} />

            <span className="text-xs font-medium">
              {isConfiguring
                ? "Updating rental total"
                : priceLabel}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">

            <div>
              {isConfiguring ? (
                <div className="flex h-12 items-center gap-3">
                  <LoaderCircle
                    size={24}
                    className="animate-spin text-[#ff5000]"
                  />

                  <div className="h-8 w-28 animate-pulse rounded-lg bg-[#262626]" />
                </div>
              ) : (
                <p className="text-4xl font-bold tracking-tight text-white">
                  {formatPrice(total)}
                </p>
              )}

              <p className="mt-1 text-xs text-[#a3a3a3]">
                {isConfiguring
                  ? "Calculating your updated rental price"
                  : isVerified
                    ? "Verified by SIXT booking summary"
                    : hasProviderError || error
                      ? "Current price could not be verified"
                      : configuration?.actualTotal
                        ? "Current SIXT draft price"
                        : "Before rental configuration"}
              </p>
            </div>

            {isVerified &&
              budgetStatus === "within_budget" && (
                <div className="flex items-center gap-1.5 text-xs text-[#a3a3a3]">
                  <Check size={14} />

                  Within your budget
                </div>
              )}

            {!isConfiguring &&
              !hasProviderError &&
              !error &&
              budgetStatus === "over_budget" && (
                <p className="text-xs text-[#ff5000]">
                  Above your budget
                </p>
              )}

          </div>

          {/* PRICE BREAKDOWN — provider totals, not a sum of option quotes */}
          {!isConfiguring && configuration?.actualTotal && (
            <details className="mt-5 border-t border-[#333333] pt-4">
              <summary className="flex cursor-pointer list-none items-center justify-between text-xs text-[#a3a3a3]">
                Price breakdown <ChevronDown size={15} />
              </summary>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#a3a3a3]">Original vehicle offer</span>
                  <span>{formatPrice(configuration.baseTotal)}</span>
                </div>
                {priceDifference !== null && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#a3a3a3]">{isVerified ? "Net configuration & price adjustments" : "Net draft price change"}</span>
                    <span>{formatPrice(priceDifference)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-4 border-t border-[#333333] pt-3 font-semibold">
                  <span>{priceLabel}</span>
                  <span>{formatPrice(total)}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#a3a3a3]">
                  {isVerified ? "Total verified by SIXT. " : "Draft price; not a verified final total. "}
                  Individual option quotes may differ from the actual price change.
                </p>
              </div>
            </details>
          )}

        </div>

        {/* COMPLETED REALITY CHECK */}

        {isVerified && summary && (
          <div className="mt-5 rounded-xl border border-[#333333] bg-[#262626] p-4">

            <div className="flex items-center gap-2">
              <Check
                size={17}
                className="text-[#ff5000]"
              />

              <p className="text-sm font-semibold text-white">
                Your rental is personalized
              </p>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#a3a3a3]">
              Your rental configuration and total
              price have been verified by SIXT.
            </p>

            <p className="mt-2 text-xs leading-relaxed text-[#a3a3a3]">
              Change anything in the conversation
              below and your rental will update
              automatically.
            </p>

            {summary.status !== "ready_for_review" && (
              <p className="mt-2 text-xs leading-relaxed text-[#a3a3a3]">
                {summary.message}
              </p>
            )}

            <p className="mt-3 border-t border-[#333333] pt-3 text-xs leading-relaxed text-[#a3a3a3]">
              This is a rental draft.
              No reservation has been confirmed.
            </p>

          </div>
        )}


        {isVerified && summary && configuration && (
          <button
            type="button"
            onClick={() => {
              saveBookingReviewSession({
                context,
                configuration,
                summary,
              });

              router.push("/booking");
            }}
            className="mt-6 flex w-full items-center justify-center rounded-xl bg-[#ff5000] px-5 py-4 text-sm font-bold text-[#101010] transition-colors hover:bg-[#e64800]"
          >
            Continue to booking
          </button>
        )}

        <p className="mt-4 text-center text-xs text-[#a3a3a3]">
          Personalized by SIXT ME UP · Powered by live SIXT data
        </p>

      </div>
    </section>
  );
}