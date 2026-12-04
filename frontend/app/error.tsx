"use client";
import { useLocale } from "@/lib/i18n";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { tx, locale } = useLocale();

  return (
    <main className="error-page">
      <h1>
        {tx("A pause in")}
        <br />
        {tx("the conversation.")}
      </h1>
      <p>{tx("The workspace encountered an error. Try loading it again.")}</p>
      <button className="button navy" onClick={reset}>
        {tx("Try again")}
      </button>
    </main>
  );
}
