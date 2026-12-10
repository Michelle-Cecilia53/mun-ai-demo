import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "./globals.css";
import "./account.css";
import "./international.css";
import "./assembly.css";
import "./avatar.css";
import "./hearing.css";
import "./site.css";
import "./guided-meeting.css";
import "./peace-dove.css";
import { SiteNav } from "@/components/site-nav";
import { DemoProvider } from "@/lib/store";
import { LocaleProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import { cookies } from "next/headers";
import { resolveLocale, localeDirection } from "@/lib/locales";
import { loadLocaleMessages, localizedMessage } from "@/lib/locale-messages";
const staticDemo = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";
async function pageLocale() {
  return staticDemo
    ? "zh-CN"
    : resolveLocale((await cookies()).get("mun_locale")?.value);
}
export async function generateMetadata(): Promise<Metadata> {
  const locale = await pageLocale();
  const messages = await loadLocaleMessages(locale);
  return {
    title: "模联云智",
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
  const locale = await pageLocale();
  const messages = await loadLocaleMessages(locale);
  return (
    <html
      lang={locale}
      dir={localeDirection(locale)}
      data-scroll-behavior="smooth"
    >
      <body
        style={
          staticDemo
            ? ({
                "--preset-portraits": `url("${process.env.NEXT_PUBLIC_DEMO_BASE ?? ""}/images/delegate-portraits-v2.png")`,
                "--custom-portraits": `url("${process.env.NEXT_PUBLIC_DEMO_BASE ?? ""}/images/delegate-custom-v3.png")`,
                "--meeting-globe": `url("${process.env.NEXT_PUBLIC_DEMO_BASE ?? ""}/images/diplomatic-globe.png")`,
              } as CSSProperties)
            : undefined
        }
      >
        {staticDemo && (
          <div className="static-demo-notice">
            公开演示 · 无需注册，数据仅保存在当前浏览器
          </div>
        )}
        <LocaleProvider initialLocale={locale} initialMessages={messages}>
          <AuthProvider>
            <DemoProvider>
              <SiteNav />
              {children}
            </DemoProvider>
          </AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
