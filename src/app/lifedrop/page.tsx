import { ScanLine } from "lucide-react";
import LifeDropInput from "@/features/lifedrop/components/LifeDropInput";

export default function LifeDropPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-12">
        <header className="flex items-center gap-3">
          <ScanLine className="h-6 w-6 text-sixt sm:h-7 sm:w-7" />

          <span className="text-lg font-semibold tracking-tight sm:text-xl">
            LifeDrop
          </span>
        </header>

        <section className="mx-auto mt-14 max-w-2xl text-center sm:mt-24">
          <p className="mb-4 text-xs font-medium uppercase
            tracking-[0.2em] text-muted"
          >
            Your plans. Your mobility.
          </p>

          <h1 className="text-3xl font-semibold
            tracking-tight sm:text-5xl lg:text-6xl"
          >
            Drop your plans.

            <span className="block text-sixt">
              Pick up your keys.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-lg text-sm
            leading-relaxed text-muted sm:mt-6 sm:text-base"
          >
            A screenshot, a conversation or simply an idea.
            Tell us what life has planned for you.
            We&apos;ll take care of the ride.
          </p>
        </section>

        <div className="mx-auto mt-8 max-w-2xl sm:mt-12">
          <LifeDropInput />
        </div>
      </div>
    </main>
  );
}