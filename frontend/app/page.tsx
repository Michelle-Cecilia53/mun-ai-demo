"use client";
import { useLocale } from "@/lib/i18n";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { Brand, ArrowLink } from "@/components/ui";
import { modes } from "@/lib/data";
import { HeroGlobe } from "@/components/hero-globe";
const modeSummary = {
  human:
    "Create a meeting or join by invitation. Debate and voting practice are private to each account.",
  practice: "Practice speaking and negotiating with simulated delegates.",
  research: "Adjust delegate parameters, run scenarios and compare results.",
};

export default function Landing() {
  const { tx } = useLocale();

  const landingRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!landingRef.current || typeof IntersectionObserver === "undefined")
      return;

    const items = landingRef.current.querySelectorAll<HTMLElement>(
      "[data-landing-reveal]",
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-reveal-state", "visible");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -16px 0px" },
    );

    for (const item of items) {
      item.dataset.revealState = "pending";
      observer.observe(item);
    }

    return () => {
      observer.disconnect();
      for (const item of items) delete item.dataset.revealState;
    };
  }, []);

  return (
    <main className="landing" ref={landingRef}>
      <section className="landing-dark">
        <div className="hero">
          <div className="hero-art" aria-hidden="true">
            <HeroGlobe />
          </div>
          <div className="hero-copy">
            <h1>{tx("Practice Model United Nations")}</h1>
            <p>
              {tx(
                "Represent a country, debate an issue, and vote on a resolution.",
              )}
            </p>
            <div className="hero-actions">
              <ArrowLink href="/conference-preview" className="ivory">
                {tx("Try the interactive chamber")}
              </ArrowLink>
              <Link className="text-link light" href="/dashboard?mode=practice">
                {tx("Start practicing")}
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section className="experience-section" id="platform">
        <div className="experience-heading" data-landing-reveal="up">
          <h2>{tx("Three ways to participate")}</h2>
        </div>
        <div className="experience-index">
          {modes.map((mode, i) => (
            <Link
              href={`/dashboard?mode=${mode.id}`}
              key={mode.id}
              data-landing-reveal="right"
            >
              <span>0{i + 1}</span>
              <div>
                <h3>{tx(mode.label)}</h3>
                <p>{tx(modeSummary[mode.id])}</p>
              </div>
              <ArrowRight size={25} />
            </Link>
          ))}
        </div>
      </section>
      <section className="landing-preview" id="chamber">
        <div className="preview-heading" data-landing-reveal="up">
          <h2>{tx("Inside the chamber")}</h2>
          <p>
            {tx("Try raising your hand, speaking and voting without signing in.")}
          </p>
          <Link className="button navy" href="/conference-preview">
            {tx("Try the interactive chamber")}
            <ArrowRight size={16} />
          </Link>
        </div>
        <div className="chamber-video" data-landing-reveal="up">
          <video
            controls
            playsInline
            preload="metadata"
            aria-label={tx("Conference demo")}
            src={`${process.env.NEXT_PUBLIC_DEMO_BASE ?? ""}/videos/conference-demo.webm`}
          />
        </div>
      </section>
      <footer className="marketing-footer">
        <Brand />
        <div>
          <Link href="/research">{tx("Research")}</Link>
          <Link href="/settings">{tx("About this demo")}</Link>
          <span>© 2026 模联云智</span>
        </div>
      </footer>
    </main>
  );
}
