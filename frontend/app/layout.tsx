import type { Metadata } from "next";
import "./globals.css";
import "./account.css";
import "./international.css";
import "./assembly.css";
import "./avatar.css";
import "./hearing.css";
import { DemoProvider } from "@/lib/store";
import { LocaleProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import { cookies } from "next/headers";
import { resolveLocale, localeDirection } from "@/lib/locales";
import { loadLocaleMessages, localizedMessage } from "@/lib/locale-messages";
export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale((await cookies()).get("mun_locale")?.value);
  const messages = await loadLocaleMessages(locale);
  return {
    title: localizedMessage(
      messages,
      "MUN.AI — The world is your conference room",
    ),
    description: localizedMessage(
      messages,
      "An independent educational diplomacy simulation. Negotiate, explore perspectives, and understand the world.",
    ),
  };
}
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = resolveLocale((await cookies()).get("mun_locale")?.value);
  const messages = await loadLocaleMessages(locale);
  return (
    <html
      lang={locale}
      dir={localeDirection(locale)}
      data-scroll-behavior="smooth"
    >
      <body>
        <LocaleProvider initialLocale={locale} initialMessages={messages}>
          <AuthProvider>
            <DemoProvider>{children}</DemoProvider>
          </AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
