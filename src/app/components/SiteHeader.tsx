import Link from "next/link";
import { ScanLine, AudioLines } from "lucide-react";

import styles from "../home.module.css";

type Page = "home" | "lifedrop" | "vibe" | "booking";

const NAV_ITEMS = [
  {
    id: "home",
    href: "/",
    label: "Home",
    icon: null,
  },
  {
    id: "lifedrop",
    href: "/lifedrop",
    label: "LifeDrop",
    icon: ScanLine,
  },
  {
    id: "vibe",
    href: "/vibe",
    label: "Vibe",
    icon: AudioLines,
  },
] as const;

export default function SiteHeader({
  active,
}: {
  active: Page;
}) {
  return (
    <header
      className={`${styles.header} flex-wrap gap-3`}
    >
      <Link
        href="/"
        className={styles.logo}
        aria-label="SIXT ME UP Home"
      >
        <span>SIXT</span> ME UP<span>.</span>
      </Link>

      {active === "home" && (
        <div
          className={`${styles.headerCenter} hidden xl:block`}
        >
          A NEW WAY TO MOVE
        </div>
      )}

      <nav
        aria-label="Main navigation"
        className="flex items-center gap-1 sm:gap-2"
      >
        {NAV_ITEMS.map(item => {
          const Icon = item.icon;
          const selected = active === item.id;

          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={
                selected ? "page" : undefined
              }
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition-colors sm:px-4 sm:py-2.5 ${
                selected
                  ? "border-[#333333] bg-[#1c1c1c] text-[#ff5000]"
                  : "border-transparent text-[#a3a3a3] hover:border-[#333333] hover:bg-[#1c1c1c] hover:text-white"
              }`}
            >
              {Icon && (
                <Icon size={15} strokeWidth={1.8} />
              )}

              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}