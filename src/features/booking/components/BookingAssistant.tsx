"use client";

import {
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  ArrowUp,
  LoaderCircle,
  Sparkles,
} from "lucide-react";

import {
  BookingReviewChangeSchema,
  type BookingReviewChange,
  type BookingReviewSession,
} from "@/types/booking-review";

import { z } from "zod";
import { providerPriceDifference } from "@/features/reality-check/pricing";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Props = {
  session: BookingReviewSession;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onChange: (
    change: BookingReviewChange
  ) => Promise<BookingReviewSession | null>;
};

const ResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  change: BookingReviewChangeSchema.nullable(),
});

function formatPrice(
  price: {
    amount: number;
    currency: string;
  }
) {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: price.currency,
  }).format(price.amount);
}

function describeChange(
  change: BookingReviewChange,
  session: BookingReviewSession
): string {
  const configuration = session.configuration;

  if (change.type === "mileage") {
    return (
      configuration.mileageConfiguration
        ?.selectedPlan.title ??
      "Mileage updated"
    );
  }

  if (change.type === "protection") {
    return (
      configuration.protection
        ?.configuration?.selectedPackage.name ??
      "Protection updated"
    );
  }

  if (change.type === "addon") {
    const extra =
      configuration.addOns
        ?.configuration?.options.addOns.find(
          item => item.id === change.addOnId
        );

    return change.quantity === 0
      ? `${extra?.name ?? "Extra"} removed`
      : `${extra?.name ?? "Extra"} × ${change.quantity}`;
  }

  return "Rental updated";
}

export default function BookingAssistant({
  session,
  disabled,
  onBusyChange,
  onChange,
}: Props) {
  const [messages, setMessages] =
    useState<Message[]>([]);

  const [input, setInput] =
    useState("");

  const [isSending, setIsSending] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const sendingRef = useRef(false);

  async function sendMessage(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const message = input.trim();

    if (
      !message ||
      disabled ||
      sendingRef.current
    ) {
      return;
    }

    sendingRef.current = true;

    setIsSending(true);
    onBusyChange(true);
    setError(null);
    setInput("");

    const userMessage: Message = {
      role: "user",
      content: message,
    };

    setMessages(previous => [
      ...previous,
      userMessage,
    ]);

    try {
      const response = await fetch(
        "/api/rental/review/assistant",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            session,
            message,
            history: messages.slice(-20),
          }),

          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
          "Unable to contact the rental assistant."
        );
      }

      const result =
        ResponseSchema.parse(data);

      let reply = result.message;

      if (result.change) {
        const updated =
          await onChange(result.change);

        if (!updated) {
          reply =
            "I couldn't verify the requested change with SIXT. Please review the rental status before continuing.";
        } else {
          const previousTotal =
            session.summary.pricing.finalTotal;

          const currentTotal =
            updated.summary.pricing.finalTotal;

          const description =
            describeChange(
              result.change,
              updated
            );

          const difference = providerPriceDifference(previousTotal, currentTotal);
          const changeLabel = difference && difference.amount !== 0
            ? ` (${formatPrice({ ...difference, amount: Math.abs(difference.amount) })} ${difference.amount > 0 ? "more" : "less"})`
            : "";

          reply = `${description}. Your verified rental total is ${formatPrice(currentTotal)}${changeLabel}.`;
        }
      }

      setMessages(previous => [
        ...previous,
        {
          role: "assistant",
          content: reply,
        },
      ]);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );

      setInput(message);

      setMessages(previous =>
        previous.slice(0, -1)
      );
    } finally {
      sendingRef.current = false;

      setIsSending(false);
      onBusyChange(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#333333] bg-[#1c1c1c] p-5 sm:p-6">

      <div className="flex items-center gap-3">
        <Sparkles
          size={20}
          className="text-[#ff5000]"
        />

        <h2 className="text-lg font-semibold">
          Rental Assistant
        </h2>
      </div>

      <p className="mt-2 text-sm text-[#a3a3a3]">
        Ask about your rental or personalize your package.
      </p>

      {messages.length > 0 && (
        <div
          aria-live="polite"
          className="mt-5 max-h-80 space-y-3 overflow-y-auto"
        >
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${
                message.role === "user"
                  ? "justify-end"
                  : "justify-start"
              }`}
            >
              <div
                className={`max-w-[90%] whitespace-pre-wrap rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  message.role === "user"
                    ? "bg-[#262626] text-white"
                    : "border border-[#333333] bg-[#101010] text-white"
                }`}
              >
                {message.content}
              </div>
            </div>
          ))}
        </div>
      )}

      {isSending && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 text-xs text-[#a3a3a3]"
        >
          <LoaderCircle
            size={15}
            className="animate-spin text-[#ff5000]"
          />

          Reviewing your rental...
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-3 text-xs text-[#ff5000]"
        >
          {error}
        </p>
      )}

      <form
        onSubmit={sendMessage}
        className="mt-5 flex items-end gap-3 rounded-xl border border-[#333333] bg-[#101010] p-3 focus-within:border-[#ff5000]"
      >
        <textarea
          value={input}
          onChange={event =>
            setInput(event.target.value)
          }
          onKeyDown={event => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();

              event.currentTarget.form
                ?.requestSubmit();
            }
          }}
          disabled={disabled || isSending}
          maxLength={2000}
          rows={2}
          placeholder="Ask about your rental..."
          className="min-w-0 flex-1 resize-none bg-transparent text-sm text-white outline-none placeholder:text-[#a3a3a3] disabled:opacity-40"
        />

        <button
          type="submit"
          aria-label="Send message"
          disabled={
            disabled ||
            isSending ||
            !input.trim()
          }
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#ff5000] text-[#101010] hover:bg-[#e64800] disabled:opacity-40"
        >
          {isSending ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          ) : (
            <ArrowUp size={20} />
          )}
        </button>
      </form>

    </section>
  );
}