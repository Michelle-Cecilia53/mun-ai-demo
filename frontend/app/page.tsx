"use client";
import { useLocale } from "@/lib/i18n";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Brand, ArrowLink } from "@/components/ui";
import { initialState, modes } from "@/lib/data";
import { HeroGlobe } from "@/components/hero-globe";
import { MeetingGuide } from "@/components/meeting-guide";
import { PeaceDove } from "@/components/peace-dove";
import { ChamberShowcase } from "@/components/chamber-showcase";
import { Coalition } from "@/components/coalition";

const labAgents = initialState().agents;
const modeSummary = {
  human:
    "Create a meeting or join by invitation. Debate and voting practice are private to each account.",
  practice: "Practice speaking and negotiating with simulated delegates.",
  research: "Watch AI delegates debate and vote.",
};

export default function Landing() {
  const { tx, locale } = useLocale();
  const zh = locale === "zh-CN";

  const [selectedAgent, setSelectedAgent] = useState(labAgents[0].id);
  const [guideRequest, setGuideRequest] = useState(0);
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
      <MeetingGuide home requested={guideRequest} />
      <PeaceDove
        notes=""
        onOpenGuide={() => setGuideRequest((count) => count + 1)}
      />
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
              <Link
                className="text-link light"
                href="/conference-preview?mode=practice&start=1"
              >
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
              href={`/conference-preview?mode=${mode.id}&start=1`}
              key={mode.id}
              data-landing-reveal="right"
            >
              <span>0{i + 1}</span>
              <div>
                <h3>{tx(mode.label)}</h3>
                <p>
                  {zh && mode.id === "research"
                    ? "观看 AI 代表辩论和表决。"
                    : tx(modeSummary[mode.id])}
                </p>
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
            {tx(
              "Try raising your hand, speaking and voting without signing in.",
            )}
          </p>
          <Link className="button navy" href="/conference-preview">
            {tx("Try the interactive chamber")}
            <ArrowRight size={16} />
          </Link>
        </div>
        <ChamberShowcase />
      </section>
      <section className="landing-preview" id="simulation-lab">
        <div className="preview-heading" data-landing-reveal="up">
          <h2>{tx("Simulation lab")}</h2>
          <p>
            {tx(
              "Adjust delegate parameters, run scenarios and compare results.",
            )}
          </p>
          <Link className="button navy" href="/lab">
            {zh ? "进入模拟实验室" : "Open simulation lab"}
            <ArrowRight size={16} />
          </Link>
        </div>
        <figure
          className="network-canvas landing-lab-network"
          data-landing-reveal="up"
        >
          <div className="network-topline">
            <span>
              {zh ? "代表团利益关系网" : "Delegation interests network"}
            </span>
          </div>
          <div className="network-legend">
            <span>
              <i />
              {tx("Shared priorities")}
            </span>
            <span>
              <i />
              {tx("Conditional alignment")}
            </span>
          </div>
          <Coalition
            agents={labAgents}
            selected={selectedAgent}
            onSelect={setSelectedAgent}
          />
          <figcaption className="network-bottom">
            {zh
              ? "点击代表团，高亮它的利益关系。"
              : "Select a delegation to highlight its relationships."}
          </figcaption>
        </figure>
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
