"use client";
import { useLocale } from "@/lib/i18n";
export default function Loading() {
  const { tx, locale } = useLocale();

  return (
    <div className="loading-state">
      <span className="loading-orbit" />
      <p>{tx("Preparing your workspace…")}</p>
    </div>
  );
}
