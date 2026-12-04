"use client";
import { useLocale } from "@/lib/i18n";
import Link from "next/link";
import { Brand } from "./ui";
import { LanguageSelector } from "./language-selector";
export function Legal({ kind }: { kind: "terms" | "privacy" | "reset" }) {
  const { tx, locale } = useLocale();
  return (
    <main className="legal-page">
      <header>
        <Brand />
        <LanguageSelector />
      </header>
      <article>
        <span className="section-label">
          {tx("MUN.AI / SERVICE INFORMATION")}
        </span>
        {kind === "terms" ? (
          <>
            <h1>{tx("Terms of Service")}</h1>
            <p>
              {tx(
                "This is a development instance of an educational diplomacy platform. This notice describes current functionality; production service terms have not been finalized.",
              )}
            </p>
            <h2>{tx("Educational use")}</h2>
            <p>
              {tx(
                "Country profiles and agent responses are simulated assumptions. They are not official government statements, professional advice, or geopolitical forecasts.",
              )}
            </p>
            <h2>{tx("Responsible participation")}</h2>
            <p>
              {tx(
                "Do not enter sensitive personal data, abuse other participants, or misrepresent simulated material as verified evidence.",
              )}
            </p>
            <h2>{tx("Service boundaries")}</h2>
            <p>
              {tx(
                "Accounts, conference memberships, and private workspaces are stored on this server. Live shared debate, external AI providers, and email delivery are not connected.",
              )}
            </p>
          </>
        ) : kind === "privacy" ? (
          <>
            <h1>{tx("Privacy Policy")}</h1>
            <p>
              {tx(
                "This development instance stores your email, display name, preferred language, account creation time, password hash, expiring session records, conference memberships, and private workspace data.",
              )}
            </p>
            <h2>{tx("Authentication and storage")}</h2>
            <p>
              {tx(
                "Passwords are hashed using scrypt. Session cookies are HttpOnly. Raw session tokens and plaintext passwords are not stored in the database. Use HTTPS and secure-cookie configuration for production.",
              )}
            </p>
            <h2>{tx("Your workspace")}</h2>
            <p>
              {tx(
                "Your workspace is associated with your account. Other users cannot retrieve it through the API. Invitation codes grant access to conference metadata, not to your private notes or experiments.",
              )}
            </p>
            <h2>{tx("Your choices")}</h2>
            <p>
              {tx(
                "You can export and reset simulation data in account settings. Account deletion is not yet available in the interface. Do not store sensitive personal information in this development service.",
              )}
            </p>
          </>
        ) : (
          <>
            <h1>{tx("Password reset information")}</h1>
            <p>
              {tx(
                "Email delivery is not configured for this instance. Password-reset and verification emails are unavailable. No email has been sent.",
              )}
            </p>
            <h2>{tx("Before enabling email")}</h2>
            <p>
              {tx(
                "A production reset flow requires a configured mail provider, an expiring single-use reset token, and a secure delivery and recovery process. These must be implemented before email recovery can be offered.",
              )}
            </p>
            <Link href="/login" className="button navy">
              {tx("Return to login")}
            </Link>
          </>
        )}
        <Link href="/" className="text-link">
          {tx("Back to the platform")}
        </Link>
      </article>
    </main>
  );
}
