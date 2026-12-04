"use client";
import { useLocale } from "@/lib/i18n";
import Link from "next/link";
export default function NotFound() {
  const { tx, locale } = useLocale();

  return (
    <main className="error-page">
      <span className="section-label">{tx("MUN.AI / 404")}</span>
      <h1>
        {tx("A different path")}
        <br />
        <em>{tx("to the conversation.")}</em>
      </h1>
      <p>{tx("This page is not part of the current workspace.")}</p>
      <Link className="button navy" href="/dashboard">
        {tx("Return to your workspace")}
      </Link>
    </main>
  );
}
