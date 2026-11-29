
import Link from "next/link";
import SiteHeader from "./components/SiteHeader";
import {
  ArrowRight,
  Sparkles,
  ScanLine,
  CalendarDays,
  Fingerprint,
} from "lucide-react";

import styles from "./home.module.css";

export default function Home() {
  return (
    <main className={styles.page}>
      <div
        className={styles.heroImage}
        aria-hidden="true"
      />

      <SiteHeader active="home" />

      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <div className={styles.eyebrow}>
            <span className={styles.statusDot} />
            THE NEXT GENERATION OF CAR RENTAL
          </div>

          <h1 className={styles.headline}>
            Drop your
            <br />
            plans.
            <br />
            <span>Pick up</span>
            <br />
            <span>your keys.</span>
          </h1>

          <p className={styles.description}>
            Your life doesn&apos;t fit into a booking form.
            <br className={styles.desktopBreak} />
            Neither should your rental.
          </p>

          <div className={styles.actions}>
            <Link
              href="/lifedrop"
              className={styles.primaryButton}
            >
              <Sparkles size={19} />
              Experience LifeDrop
              <ArrowRight
                size={20}
                className={styles.buttonArrow}
              />
            </Link>

            <span className={styles.actionNote}>
              Your plans. Our intelligence.
            </span>
          </div>
        </div>

        <div className={styles.imageCaption}>
          <span>01 / THE EXPERIENCE</span>
          <div className={styles.captionLine} />
          <span>DESIGNED AROUND YOU.</span>
        </div>
      </section>

      <section
        className={styles.intelligenceBar}
        aria-label="Intelligent rental features"
      >
        <div className={styles.intelligenceLabel}>
          <Sparkles size={17} />
          <span>INTELLIGENCE IN MOTION</span>
        </div>

        <div className={styles.feature}>
          <ScanLine size={21} />
          <div>
            <h2>Understands your plans.</h2>
            <p>Drop anything. Skip the forms.</p>
          </div>
        </div>

        <div className={styles.feature}>
          <CalendarDays size={21} />
          <div>
            <h2>Thinks ahead.</h2>
            <p>Discover rides before you need them.</p>
          </div>
        </div>

        <div className={styles.feature}>
          <Fingerprint size={21} />
          <div>
            <h2>Gets to know you.</h2>
            <p>More personal with every ride.</p>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <span>SIXT ME UP © 2026</span>

        <span className={styles.footerCenter}>
          BUILT FOR THE WAY YOU MOVE.
        </span>

        <span>HACKATUM 2026 — MUNICH</span>
      </footer>
    </main>
  );
}
