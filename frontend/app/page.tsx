"use client";
import { useLocale } from "@/lib/i18n";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Globe2,
  AudioLines,
  GitBranch,
  MoveUpRight,
  UsersRound,
  MessageSquareText,
  FlaskConical,
} from "lucide-react";
import { useState } from "react";
import { Brand, ArrowLink } from "@/components/ui";
import { modes } from "@/lib/data";
import { LanguageSelector } from "@/components/language-selector";
import { UserMenu } from "@/components/user-menu";
export default function Landing() {
  const { tx, locale } = useLocale();

  const [menu, setMenu] = useState(false);
  return (
    <main className="landing">
      <section className="landing-dark">
        <header className="marketing-nav">
          <Brand />
          <nav
            aria-label={tx("Main navigation")}
            className={menu ? "open" : ""}
          >
            <Link href="#platform" onClick={() => setMenu(false)}>
              {tx("The platform")}
            </Link>
            <Link href="/conference">{tx("Conference room")}</Link>
            <Link href="/conference?tab=delegate">{tx("AI delegate")}</Link>
            <Link href="/lab">{tx("Simulation lab")}</Link>
            <Link href="/research">{tx("Research")}</Link>
          </nav>
          <div className="marketing-account">
            <LanguageSelector />
            <UserMenu />
          </div>
          <button
            className="mobile-menu icon-button"
            onClick={() => setMenu(!menu)}
            aria-label={tx("Toggle navigation")}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </header>
        <div className="hero">
          <div className="hero-art" aria-hidden="true">
            <img
              src={
                (process.env.NEXT_PUBLIC_DEMO_BASE ?? "") +
                "/images/diplomatic-globe.png"
              }
              alt=""
            />
            <div className="orbital-label">
              <span className="live-dot" /> {tx("A world of perspectives")}
            </div>
            <span className="globe-coordinate">{tx("48°51′ N / 2°21′ E")}</span>
          </div>
          <div className="hero-copy">
            <h1>
              {tx("The world is complex.")}
              <br />
              <em>{tx("Learn to lead it.")}</em>
            </h1>
            <p>
              {tx("Step into global diplomacy. Negotiate with nations,")}
              <br className="desktop-break" />{" "}
              {tx("explore new perspectives, and shape what comes next.")}
            </p>
            <div className="hero-actions">
              <ArrowLink href="/dashboard" className="ivory">
                {tx("Enter the platform")}
              </ArrowLink>
              <a className="text-link light" href="#platform">
                {tx("Explore the experience")}
                <ArrowRight size={16} />
              </a>
            </div>
            <div className="hero-footnote">
              <span className="tiny-cross">+</span>{" "}
              {tx("Diplomacy is a practice. Start yours.")}
            </div>
          </div>
        </div>
        <div className="mode-strip mode-passes">
          {modes.map((m) => {
            const Mark = {
              human: UsersRound,
              practice: MessageSquareText,
              research: FlaskConical,
            }[m.id];
            return (
              <Link
                className="mode-pass"
                data-mode={m.id}
                key={m.id}
                href={m.id === "research" ? "/lab" : `/dashboard?mode=${m.id}`}
              >
                <span className="mode-pass-mark">
                  <Mark size={19} aria-hidden="true" />
                </span>
                <div>
                  <h2>{tx(m.label)}</h2>
                  <p>{tx(m.description)}</p>
                </div>
                <ArrowUpRight size={18} />
              </Link>
            );
          })}
        </div>
      </section>
      <section className="experience-section" id="platform">
        <div className="experience-heading">
          <span className="section-label">
            {tx("A new perspective on global affairs")}
          </span>
          <h2>
            {tx("One world.")}
            <br />
            <em>{tx("Three ways to engage.")}</em>
          </h2>
          <p>
            {tx(
              "From your first opening statement to your next research question. There’s a seat for you here.",
            )}
          </p>
        </div>
        <div className="experience-index">
          {[
            {
              title: "The conference room",
              body: "Take the floor. Build alliances. Move an idea forward.",
              href: "/conference",
            },
            {
              title: "The simulation laboratory",
              body: "Change a parameter. Follow the ripple effects.",
              href: "/lab",
            },
            {
              title: "The research workspace",
              body: "Understand the context behind every conversation.",
              href: "/research",
            },
          ].map((x, i) => (
            <Link href={x.href} key={tx(x.title)}>
              <span>0{i + 1}</span>
              <div>
                <h3>{tx(x.title)}</h3>
                <p>{tx(x.body)}</p>
              </div>
              <ArrowRight size={25} />
            </Link>
          ))}
        </div>
      </section>
      <section className="landing-preview">
        <div className="preview-heading">
          <div>
            <span className="section-label">{tx("Inside the chamber")}</span>
            <h2>
              {tx("Different perspectives.")}
              <br />
              <em>{tx("Shared possibilities.")}</em>
            </h2>
          </div>
          <p>
            {tx("A space for the conversations that matter.")}
            <br />
            {tx("Prepare your position, listen closely,")}
            <br />
            {tx("and find a path through complexity.")}
          </p>
        </div>
        <Link
          className="room-preview"
          href="/conference"
          aria-label={tx("Explore the live conference demo")}
        >
          <div className="preview-rail">
            <Globe2 size={27} strokeWidth={1} />
            <span>{tx("MUN.AI")}</span>
            <span className="rail-rule" />
            <AudioLines size={20} />
            <GitBranch size={20} />
          </div>
          <div className="preview-content">
            <div className="preview-top">
              <span>{tx("GENERAL ASSEMBLY / EDUCATIONAL DEMO")}</span>
              <span className="preview-live">
                <i /> {tx("MODERATED DEBATE")}
              </span>
            </div>
            <h3>{tx("A shared future for our planet.")}</h3>
            <div className="preview-room-grid">
              <div>
                <div className="preview-speaker">
                  <span className="nation">{tx("FRA")}</span>
                  <div>
                    <small>{tx("THE FLOOR IS YOURS")}</small>
                    <strong>{tx("France")}</strong>
                  </div>
                  <AudioLines size={54} />
                  <span className="preview-time">01:30</span>
                </div>
                <blockquote>
                  {tx(
                    "“We hear a shared commitment to practical outcomes. Let us turn that commitment into a framework we can all support.”",
                  )}
                </blockquote>
                <div className="preview-nations">
                  <span>{tx("FRA")}</span>
                  <span>{tx("BRA")}</span>
                  <span>{tx("KEN")}</span>
                  <span>{tx("CHN")}</span>
                  <span>{tx("USA")}</span>
                  <span>{tx("IND")}</span>
                </div>
              </div>
              <aside>
                <span className="section-label">
                  {tx("Diplomatic advisor")}
                </span>
                <h4>
                  {tx("Build a bridge,")}
                  <br />
                  {tx("not a dividing line.")}
                </h4>
                <p>
                  {tx(
                    "Acknowledge shared priorities before proposing the next step.",
                  )}
                </p>
                <span className="preview-advisor-link">
                  {tx("Explore the chamber ")}
                  <MoveUpRight size={17} />
                </span>
              </aside>
            </div>
          </div>
        </Link>
      </section>
      <section className="landing-cta">
        <span className="section-label">
          {tx("Think globally. Practice deliberately.")}
        </span>
        <h2>
          {tx("Your perspective")}
          <br />
          <em>{tx("belongs at the table.")}</em>
        </h2>
        <ArrowLink href="/dashboard" className="navy">
          {tx("Take your seat")}
        </ArrowLink>
        <p>{tx("Create your private workspace. No AI API key required.")}</p>
      </section>
      <footer className="marketing-footer">
        <Brand />
        <span>{tx("Simulate. Negotiate. Understand.")}</span>
        <div>
          <Link href="/research">{tx("Research")}</Link>
          <Link href="/settings">{tx("About this demo")}</Link>
          <span>{tx("© 2026 MUN.AI")}</span>
        </div>
      </footer>
    </main>
  );
}
