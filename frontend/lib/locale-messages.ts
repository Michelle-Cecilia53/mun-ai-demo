import en from "@/messages/en.json";
import type { Locale } from "./locales";

export type Messages = Record<string, string>;
export const englishMessages: Messages = en;
const loaders: Record<Locale, () => Promise<{ default: Messages }>> = {
  en: async () => ({ default: en }),
  "zh-CN": () => import("@/messages/zh-CN.json"),
  fr: () => import("@/messages/fr.json"),
  es: () => import("@/messages/es.json"),
  ar: () => import("@/messages/ar.json"),
  ru: () => import("@/messages/ru.json"),
  ja: () => import("@/messages/ja.json"),
  ko: () => import("@/messages/ko.json"),
};
/** Dictionaries are local build assets; switching does not call a translation API. */
export async function loadLocaleMessages(locale: Locale): Promise<Messages> {
  return (await loaders[locale]()).default;
}
const keysBySource = new Map(
  Object.entries(en).map(([key, source]) => [source, key]),
);
export function messageKey(source: string) {
  return keysBySource.get(source) ?? source;
}
export function localizedMessage(messages: Messages, source: string) {
  return messages[messageKey(source)] ?? source;
}
