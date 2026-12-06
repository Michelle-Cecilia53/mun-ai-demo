"use client";
import { useState, useEffect } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { Shell } from "./shell";
import { useAuth } from "@/lib/auth";
import { useLocale, type Locale } from "@/lib/i18n";
import { authError } from "@/lib/api";
import { LanguageSelector } from "./language-selector";
import { AvatarEditor } from "./avatar-editor";
import { AvatarPortrait } from "./avatar-portrait";
import { useDemo } from "@/lib/store";
export function Profile() {
  const { state } = useDemo();
  const { user, saveProfile } = useAuth(),
    { tx, locale, formatDate } = useLocale(),
    [name, setName] = useState(user?.display_name ?? ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  useEffect(() => setName(user?.display_name ?? ""), [user?.display_name]);
  return (
    <Shell>
      <div className="page-topline">{tx("YOUR ACCOUNT / PROFILE")}</div>
      <div className="page-heading">
        <div>
          <h1>{tx("Your perspective. Your identity.")}</h1>
          <p>{tx("Manage the details of your diplomatic workspace.")}</p>
        </div>
      </div>
      <div className="profile-layout">
        <section className="profile-form">
          <div className="profile-identity">
            {state.avatar ? (
              <div className="profile-avatar-chip">
                <AvatarPortrait avatar={state.avatar} />
              </div>
            ) : (
              <span className="user-avatar large">
                {user?.display_name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div>
              <h2>{user?.display_name}</h2>
              <p>{user?.email}</p>
            </div>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              setSaved(false);
              if (name.trim().length < 2) {
                setError("Use at least 2 characters.");
                return;
              }
              setBusy(true);
              try {
                await saveProfile(name.trim(), locale);
                setSaved(true);
              } catch (e) {
                setError(authError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="field">
              <label htmlFor="profile-name">{tx("Display name")}</label>
              <input
                id="profile-name"
                value={name}
                minLength={2}
                maxLength={60}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-email">{tx("Email address")}</label>
              <input
                id="profile-email"
                value={user?.email ?? ""}
                readOnly
                autoComplete="email"
              />
              <p className="note">
                {tx(
                  "Email address changes and email verification are not available in this release.",
                )}
              </p>
            </div>
            <div className="profile-language" id="language">
              <label>{tx("Interface language")}</label>
              <LanguageSelector />
              <p className="note">
                {process.env.NEXT_PUBLIC_STATIC_DEMO === "1"
                  ? "设置保存在当前浏览器。"
                  : tx(
                      "Your preference is saved to your account and follows you when you sign in on another device.",
                    )}
              </p>
            </div>
            {error && (
              <p className="field-error" role="alert">
                {tx(error)}
              </p>
            )}
            {saved && (
              <p className="profile-saved" role="status">
                <Check size={14} />
                {tx("Your profile has been saved.")}
              </p>
            )}
            <button type="submit" className="button navy" disabled={busy}>
              {tx(busy ? "Saving…" : "Save profile")}
              <Check size={14} />
            </button>
          </form>
          <AvatarEditor />
        </section>
        <aside className="settings-note">
          <ShieldCheck size={27} strokeWidth={1} />
          <h3>
            {tx("A private place")}
            <br />
            {tx("to practice.")}
          </h3>
          <dl>
            <dt>{tx("Account ID")}</dt>
            <dd className="account-id">{user?.id}</dd>
            <dt>{tx("Member since")}</dt>
            <dd>
              {user
                ? formatDate(user.created_at, {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : ""}
            </dd>
          </dl>
          <p>
            {tx(
              "Your account has no global administrative privileges. Conference permissions depend on your membership in each conference.",
            )}
          </p>
        </aside>
      </div>
    </Shell>
  );
}
