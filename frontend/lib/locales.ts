/** Shared by the server layout, the locale provider, and UI controls. */
export const locales = [
  "en",
  "zh-CN",
  "fr",
  "es",
  "ar",
  "ru",
  "ja",
  "ko",
] as const;
export type Locale = (typeof locales)[number];
export const languageNames: Record<Locale, string> = {
  en: "English",
  "zh-CN": "简体中文",
  fr: "Français",
  es: "Español",
  ar: "العربية",
  ru: "Русский",
  ja: "日本語",
  ko: "한국어",
};
export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && locales.includes(value as Locale);
}
export function resolveLocale(value: string | null | undefined): Locale {
  if (isLocale(value)) return value;
  const base = value?.toLowerCase().split(/[-_]/)[0];
  return base === "zh" ? "zh-CN" : isLocale(base) ? base : "en";
}
export function localeDirection(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}
