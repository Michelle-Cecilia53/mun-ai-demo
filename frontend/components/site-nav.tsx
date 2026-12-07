"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useLocale } from "@/lib/i18n";
import { LanguageSelector } from "./language-selector";
import { UserMenu } from "./user-menu";
import { Brand } from "./ui";
import { modes } from "@/lib/data";

const destinations = [
  { href: "/", label: "Home", key: "home" },
  ...modes.map(({ id, label }) => ({
    href: `/conference-preview?mode=${id}`,
    label: id === "human" ? "Human × Human match" : label,
    key: id,
  })),
  {
    href: "/conference-history",
    label: "Conference history",
    key: "history",
  },
];

export function SiteNav() {
  return (
    <Suspense fallback={<Navigation />}>
      <ModeNavigation />
    </Suspense>
  );
}

function ModeNavigation() {
  const params = useSearchParams();
  const selected =
    params.get("history") === "created" ? "history" : params.get("mode");
  return <Navigation selected={selected} />;
}

function Navigation({ selected }: { selected?: string | null }) {
  const { tx } = useLocale();
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const active =
    pathname === "/"
      ? "home"
      : pathname === "/conference-history"
        ? "history"
        : pathname === "/conference-preview"
          ? selected === "human" || selected === "research"
            ? selected
            : "practice"
          : pathname === "/dashboard"
            ? selected
            : null;

  return (
    <header className="site-nav">
      <div className="site-nav-inner">
        <Brand />
        <nav
          id="site-destinations"
          aria-label={tx("Main navigation")}
          data-open={open}
        >
          {destinations.map(({ href, key, label }) => (
            <Link
              key={key}
              href={href}
              aria-current={active === key ? "page" : undefined}
              onClick={() => setOpenPath(null)}
            >
              {tx(label)}
            </Link>
          ))}
        </nav>
        <div className="marketing-account">
          <LanguageSelector />
          <UserMenu />
        </div>
        <button
          type="button"
          className="site-nav-toggle icon-button"
          aria-controls="site-destinations"
          aria-expanded={open}
          aria-label={tx("Toggle navigation")}
          onClick={() => setOpenPath(open ? null : pathname)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
