"use client";

import type { ReactNode } from "react";

import {
  Check,
  ChevronDown,
  Gauge,
  Info,
  LoaderCircle,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
  RefreshCw,
} from "lucide-react";

import type { RentalContext } from "@/types/rental";

import type {
  RentalOffer,
  OfferPrice,
} from "@/types/offer";

import {
  useRentalConfiguration,
} from "@/hooks/useRentalConfiguration";

type RealityCheckProps = {
  context: RentalContext;
  offer: RentalOffer;
};

function formatPrice(price: OfferPrice): string {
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
}: RealityCheckProps) {
  const {
    configuration,
    summary,
    error,
    isConfiguring,
    configure,
  } = useRentalConfiguration(context, offer);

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

  const warnings = [
    ...new Set([
      ...(configuration?.warnings ?? []),
      ...(summary?.warnings ?? []),
    ]),
  ];

  const canRetry =
    !isConfiguring &&
    !hasProviderError &&
    !isVerified &&
    Boolean(error || requiresReview);

  return (
    <section
      aria-busy={isConfiguring}
      className="overflow-hidden rounded-3xl border border-[#333333] bg-[#1c1c1c]"
    >
      <div className="p-6 sm:p-8">

        {/* Header */}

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

        {/* Automatic configuration */}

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
                Personalizing your rental
              </p>

              <p className="mt-1 text-xs leading-relaxed text-[#a3a3a3]">
                Checking mileage, protection,
                extras and live SIXT prices.
              </p>
            </div>
          </div>
        )}

        {/* Verified selections */}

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
                        .map((addon) =>
                          addon.selectedQuantity !== null &&
                          addon.selectedQuantity > 1
                            ? `${addon.selectedQuantity} × ${addon.name}`
                            : addon.name
                        )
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

        {/* Configuration issues */}

        {!isConfiguring && requiresReview && (
          <div className="mt-5">
            <Notice>
              {configuration.message}
            </Notice>
          </div>
        )}

        {!isConfiguring && error && (
          <div className="mt-5">
            <Notice>{error}</Notice>
          </div>
        )}

        {/* Provider warnings */}

        {!isConfiguring && warnings.length > 0 && (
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

        {/* Price */}

        <div className="mt-6 rounded-2xl border border-[#333333] bg-[#101010] p-5">

          <div className="flex items-center gap-2 text-[#a3a3a3]">
            <Wallet size={16} />

            <span className="text-xs font-medium">
              {priceLabel}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-4xl font-bold tracking-tight text-white">
                {formatPrice(total)}
              </p>

              <p className="mt-1 text-xs text-[#a3a3a3]">
                {isConfiguring
                  ? "Final rental price is being calculated"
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
              budgetStatus === "over_budget" && (
                <p className="text-xs text-[#ff5000]">
                  Above your budget
                </p>
              )}
          </div>

          {/* Price breakdown */}

          {!isConfiguring &&
            configuration?.actualTotal && (
              <details className="mt-5 border-t border-[#333333] pt-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs text-[#a3a3a3]">
                  Price breakdown

                  <ChevronDown size={15} />
                </summary>

                <div className="mt-4 space-y-3 text-sm">

                  <div className="flex justify-between gap-4">
                    <span className="text-[#a3a3a3]">
                      Original vehicle offer
                    </span>

                    <span className="text-white">
                      {formatPrice(
                        configuration.baseTotal
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between gap-4">
                    <span className="text-[#a3a3a3]">
                      Configured rental
                    </span>

                    <span className="text-white">
                      {formatPrice(
                        configuration.actualTotal
                      )}
                    </span>
                  </div>

                  {isVerified && summary && (
                    <div className="flex justify-between gap-4 border-t border-[#333333] pt-3 font-semibold">
                      <span className="text-white">
                        Verified total
                      </span>

                      <span className="text-white">
                        {formatPrice(
                          summary.pricing.finalTotal
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </details>
            )}
        </div>

        {/* Recovery action */}

        {canRetry && (
          <button
            type="button"
            onClick={() => {
              void configure();
            }}
            className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl border border-[#333333] bg-[#262626] px-5 py-4 text-sm font-bold text-white transition-colors hover:border-[#ff5000]"
          >
            <RefreshCw size={17} />

            Recheck my rental
          </button>
        )}

        {/* Completed Reality Check */}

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
              You can still change your preferences
              using the conversation below.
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

        <p className="mt-4 text-center text-xs text-[#a3a3a3]">
          Personalized by SIXT ME UP · Powered by live SIXT data
        </p>
      </div>
    </section>
  );
}