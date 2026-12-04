"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createInstance, type TOptions } from "i18next";
import { I18nextProvider, useTranslation } from "react-i18next";
import en from "@/messages/en.json";
import {
  isLocale,
  resolveLocale,
  localeDirection,
  type Locale,
} from "./locales";
import { loadLocaleMessages, type Messages } from "./locale-messages";
export type { Locale } from "./locales";
export type MessageKey = keyof typeof en;
const reverse = new Map(Object.entries(en).map(([key, value]) => [value, key]));
type LocaleContextValue = {
  initialLocale: Locale;
  locale: Locale;
  setLocale: (locale: Locale) => Promise<void>;
};
const LocaleContext = createContext<LocaleContextValue | null>(null);
const noopSubscribe = () => () => {};
export function LocaleProvider({
  initialLocale,
  initialMessages,
  children,
}: {
  initialLocale: Locale;
  initialMessages: Messages;
  children: ReactNode;
}) {
  const [instance] = useState(() => {
    const i = createInstance();
    void i.init({
      resources: {
        en: { translation: en },
        [initialLocale]: { translation: initialMessages },
      },
      lng: initialLocale,
      fallbackLng: "en",
      initAsync: false,
      interpolation: { escapeValue: false },
      keySeparator: false,
      returnEmptyString: false,
    });
    return i;
  });
  const [locale, setCurrent] = useState<Locale>(initialLocale);
  const setLocale = useCallback(
    async (next: Locale) => {
      if (!isLocale(next)) return;
      if (!instance.hasResourceBundle(next, "translation")) {
        const messages = await loadLocaleMessages(next);
        instance.addResourceBundle(next, "translation", messages, true, true);
      }
      await instance.changeLanguage(next);
      setCurrent(next);
      document.documentElement.lang = next;
      document.documentElement.dir = localeDirection(next);
      document.cookie = `mun_locale=${next};Path=/;Max-Age=31536000;SameSite=Lax`;
      try {
        localStorage.setItem("mun-locale", next);
      } catch {
        /* Cookie remains the persistent preference. */
      }
    },
    [instance],
  );
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = localeDirection(locale);
    document.title = String(
      instance.t(
        reverse.get("MUN.AI — The world is your conference room") ??
          "MUN.AI — The world is your conference room",
      ),
    );
    const description = document.querySelector('meta[name="description"]');
    const source =
      "An independent educational diplomacy simulation. Negotiate, explore perspectives, and understand the world.";
    description?.setAttribute(
      "content",
      String(
        instance.t(reverse.get(source) ?? source, { defaultValue: source }),
      ),
    );
  }, [locale, instance]);
  useEffect(() => {
    if (!document.cookie.includes("mun_locale=")) {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem("mun-locale");
      } catch {
        /* Browser storage may be disabled. */
      }
      void setLocale(
        isLocale(saved) ? saved : resolveLocale(navigator.language),
      ).catch(() => {
        /* Keep the server-rendered language when a local chunk is unavailable. */
      });
    }
  }, []);
  return (
    <LocaleContext.Provider value={{ locale, setLocale, initialLocale }}>
      <I18nextProvider i18n={instance}>{children}</I18nextProvider>
    </LocaleContext.Provider>
  );
}
export function useLocale() {
  const c = useContext(LocaleContext);
  const { t } = useTranslation();
  // Suspense boundaries may hydrate after the visitor preference is restored.
  // Their first render must still match the locale used for their server HTML.
  const renderedLocale = useSyncExternalStore(
    noopSubscribe,
    () => c?.locale ?? "en",
    () => c?.initialLocale ?? "en",
  );
  const tx = useCallback(
    (source: string, options?: TOptions): string => {
      const key = reverse.get(source) ?? source;
      return String(
        t(key, { defaultValue: source, ...options, lng: renderedLocale }),
      );
    },
    [t, renderedLocale],
  );
  if (!c) throw Error("Missing LocaleProvider");
  return {
    ...c,
    locale: renderedLocale,
    direction: localeDirection(renderedLocale),
    tx,
    formatDate: (date: number | Date, options?: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(renderedLocale, options).format(
        date instanceof Date ? date : new Date(date * 1000),
      ),
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(renderedLocale, options).format(value),
    wordCount: (value: string) =>
      Array.from(
        new Intl.Segmenter(renderedLocale, { granularity: "word" }).segment(
          value,
        ),
      ).filter((segment) => segment.isWordLike).length,
  };
}
