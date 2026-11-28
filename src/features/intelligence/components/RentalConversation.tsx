"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  ArrowUp,
  LoaderCircle,
  Sparkles,
} from "lucide-react";

import type {
  RentalContext,
} from "@/types/rental";

import type {
  OfferSnapshot,
} from "@/types/action";

import type {
  Trip,
} from "@/types/trip";

import type {
  ConversationStateResult,
} from "../conversation-state";

import {
  sendRentalMessage,
} from "../client";

interface RentalConversationProps {
  context: RentalContext;

  offers?: OfferSnapshot | null;

  originalTrip?: Trip | null;

  placeholder?: string;

  onUpdate: (
    result: ConversationStateResult
  ) => void;
}

interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export default function RentalConversation({
  context,

  offers = null,

  originalTrip = null,

  placeholder =
    "Anything you'd like to change?",

  onUpdate,
}: RentalConversationProps) {
  const [message, setMessage] =
    useState("");

  const [messages, setMessages] =
    useState<ConversationMessage[]>([]);

  const [isSending, setIsSending] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const sendingRef =
    useRef(false);

  const messagesRef =
    useRef<HTMLDivElement>(null);

  const inputRef =
    useRef<HTMLInputElement>(null);

  useEffect(() => {
    const container =
      messagesRef.current;

    if (!container) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isSending]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const content = message.trim();

    if (
      !content ||
      isSending ||
      sendingRef.current
    ) {
      return;
    }

    sendingRef.current = true;

    const history = messages
      .slice(-20)
      .map((item) => ({
        role: item.role,
        content: item.content,
      }));

    setIsSending(true);
    setError(null);
    setMessage("");

    const userMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content,
    };

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    try {
      const result =
        await sendRentalMessage(
          content,
          context,
          offers,
          history,
          originalTrip
        );

      onUpdate(result);

      if (result.message.trim()) {
        setMessages((previous) => [
          ...previous,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: result.message,
          },
        ]);
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );

      setMessages((previous) =>
        previous.filter(
          (item) =>
            item.id !== userMessage.id
        )
      );

      setMessage(content);
    } finally {
      sendingRef.current = false;

      setIsSending(false);
    }
  }

  return (
    <section className="space-y-4">

      {messages.length > 0 && (
        <div
          ref={messagesRef}
          aria-live="polite"
          className="max-h-80 space-y-4 overflow-y-auto"
        >
          {messages.map((item) => (
            <div
              key={item.id}
              className={
                item.role === "user"
                  ? "flex justify-end"
                  : "flex items-start gap-3"
              }
            >
              {item.role === "assistant" && (
                <Sparkles
                  size={18}
                  className="mt-1 shrink-0 text-[#ff5000]"
                />
              )}

              <div
                className={
                  item.role === "user"
                    ? "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-[#262626] px-4 py-3 text-sm text-white"
                    : "max-w-[90%] whitespace-pre-wrap break-words text-sm leading-relaxed text-white"
                }
              >
                {item.content}
              </div>
            </div>
          ))}
        </div>
      )}

      {isSending && (
        <div
          role="status"
          className="flex items-center gap-3 text-sm text-[#a3a3a3]"
        >
          <LoaderCircle
            size={18}
            className="animate-spin text-[#ff5000]"
          />

          Adjusting your ride...
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="text-sm text-[#a3a3a3]"
        >
          {error}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-3 rounded-2xl border border-[#333333] bg-[#1c1c1c] p-3 transition-colors focus-within:border-[#ff5000]"
      >
        <input
          ref={inputRef}
          type="text"
          value={message}
          onChange={(event) =>
            setMessage(event.target.value)
          }
          placeholder={placeholder}
          aria-label="Your rental message"
          maxLength={2000}
          disabled={isSending}
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-[#a3a3a3] disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={
            !message.trim() ||
            isSending
          }
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ff5000] text-white transition-colors hover:bg-[#e64800] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isSending ? (
            <LoaderCircle
              size={20}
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