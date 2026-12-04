"use client";
import { useState, useEffect } from "react";
import { Languages } from "lucide-react";
import { useLocale, type Locale } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { authError, ApiError } from "@/lib/api";
import { locales, languageNames, localeDirection } from "@/lib/locales";
export function LanguageSelector() {
  const { locale, setLocale, tx } = useLocale(),
    { user, status, saveProfile } = useAuth(),
    [mounted, setMounted] = useState(false),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="language-control">
      <Languages size={14} />
      <select
        aria-label={tx("Interface language")}
        value={locale}
        disabled={saving || !mounted || status === "loading"}
        onChange={async (e) => {
          const next = e.target.value as Locale;
          setError("");
          setSaving(true);
          try {
            await setLocale(next);
            if (user) await saveProfile(user.display_name, next);
          } catch (e) {
            setError(
              e instanceof ApiError
                ? authError(e)
                : "Unable to load this language. Please try again.",
            );
          } finally {
            setSaving(false);
          }
        }}
      >
        {locales.map((code) => (
          <option
            key={code}
            value={code}
            lang={code}
            dir={localeDirection(code)}
            translate="no"
          >
            {languageNames[code]}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="language-error">
          {tx(error)}
        </span>
      )}
    </div>
  );
}
