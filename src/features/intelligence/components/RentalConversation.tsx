"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowUp,
  LoaderCircle,
  Sparkles,
} from "lucide-react";

import type { Trip } from "@/types/trip";
import type { RentalContext } from "@/types/rental";
import type { OfferSnapshot } from "@/types/action";

import type {
  ProactiveSuggestion,
} from "@/types/proactive";

import type {
  ConversationHistoryMessage,
  ConversationRentalSnapshot,
} from "@/types/conversation-memory";

import type {
  ConversationStateResult,
} from "@/features/intelligence/conversation-state";

import {
  sendRentalMessage,
} from "@/features/intelligence/client";

interface Props {
  context: RentalContext;

  offers?: OfferSnapshot | null;

  originalTrip?: Trip | null;

  calendarSuggestion?: ProactiveSuggestion | null;

  rentalSnapshot?: ConversationRentalSnapshot | null;

  onUpdate: (
    result: ConversationStateResult
  ) => void;

  placeholder?: string;
  nextQuestion?: string | null;
}

export default function RentalConversation({
  context,

  offers = null,

  originalTrip = null,

  calendarSuggestion = null,

  rentalSnapshot = null,

  onUpdate,

  placeholder = "Anything you'd like to change?",
  nextQuestion = null,
}: Props) {
  const [messages, setMessages] =
    useState<ConversationHistoryMessage[]>([]);

  const [input, setInput] = useState("");

  const [error, setError] =
    useState<string | null>(null);

  const [isSending, setIsSending] =
    useState(false);

  const previousContexts =
    useRef<RentalContext[]>([]);

  const sendingRef = useRef(false);

  const scrollRef =
    useRef<HTMLDivElement>(null);

  const latestContextRef =
    useRef(context);

  useEffect(() => {
    latestContextRef.current = context;
  }, [context]);

  useEffect(() => {
    const container = scrollRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isSending]);

  async function handleSubmit() {
    const message = input.trim();

    if (!message || sendingRef.current) {
      return;
    }

    sendingRef.current = true;

    setIsSending(true);
    setError(null);
    setInput("");

    const requestContext = context;

    const history = messages.slice(-30);

    const userMessage = {
      role: "user" as const,
      content: message,
    };

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    try {
      const result =
        await sendRentalMessage(
          message,

          requestContext,

          offers,

          {
            originalTrip,

            calendarSuggestion,

            history,

            previousContexts:
              previousContexts.current.slice(-5),

            rental:
              rentalSnapshot,
          }
        );

      const current =
        latestContextRef.current;

      if (
        current.id !== requestContext.id ||
        current.revision !== requestContext.revision
      ) {
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            content:
              "Your rental changed while I was checking. Please send your request again so I can use the latest details.",
          },
        ]);

        return;
      }

      if (result.changed) {
        previousContexts.current = [
          ...previousContexts.current,
          requestContext,
        ].slice(-5);
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: result.message,
        },
      ]);

      onUpdate(result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not process your message."
      );

      setMessages((previous) =>
        previous.slice(0, -1)
      );

      setInput(message);
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#333333] bg-[#1c1c1c]">
      <div className="border-b border-[#333333] px-5 py-4">
        <div className="flex items-center gap-2 text-[#ff5000]">
          <Sparkles size={17} />

          <p className="text-xs font-medium uppercase tracking-widest">
            Your rental assistant
          </p>
        </div>

        <p className="mt-2 text-sm text-[#a3a3a3]">
          {nextQuestion ?? "Ask anything about your rental."}
        </p>
      </div>

      {(messages.length > 0 || isSending) && (
        <div
          ref={scrollRef}
          className="max-h-[420px] space-y-4 overflow-y-auto p-5"
          aria-live="polite"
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
                    ? "bg-[#333333] text-white"
                    : "bg-[#262626] text-[#e5e5e5]"
                }`}
              >
                {message.content}
              </div>
            </div>
          ))}

          {isSending && (
            <div className="flex items-center gap-2 text-sm text-[#a3a3a3]">
              <LoaderCircle
                size={16}
                className="animate-spin text-[#ff5000]"
              />

              Thinking...
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
        className="p-4"
      >
        {error && (
          <p
            role="alert"
            className="mb-3 text-sm text-[#ff5000]"
          >
            {error}
          </p>
        )}

        <div className="flex items-end gap-3 rounded-xl border border-[#333333] bg-[#101010] p-3 focus-within:border-[#ff5000]">
          <textarea
            value={input}

            onChange={(event) =>
              setInput(event.target.value)
            }

            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void handleSubmit();
              }
            }}

            rows={2}

            maxLength={2000}

            disabled={isSending}

            placeholder={placeholder}

            aria-label="Message your rental assistant"

            className="min-w-0 flex-1 resize-none bg-transparent text-sm leading-relaxed text-white placeholder:text-[#a3a3a3] focus:outline-none disabled:opacity-60"
          />

          <button
            type="submit"

            disabled={
              !input.trim() || isSending
            }

            aria-label="Send message"

            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#ff5000] text-[#101010] transition-colors hover:bg-[#e64800] disabled:cursor-not-allowed disabled:bg-[#333333] disabled:text-[#a3a3a3]"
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
        </div>
      </form>
    </section>
  );
}