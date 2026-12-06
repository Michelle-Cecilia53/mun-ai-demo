"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Brand } from "./ui";
import { LocalizedText } from "./localized-text";
import { LanguageSelector } from "./language-selector";
import { useLocale } from "@/lib/i18n";
import { useAuth, safeDestination } from "@/lib/auth";
import { api, authError, type User } from "@/lib/api";
export function AuthForm({ register = false }: { register?: boolean }) {
  const { tx, locale } = useLocale(),
    { acceptUser } = useAuth(),
    router = useRouter();
  const [email, setEmail] = useState(""),
    [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [fields, setFields] = useState<Record<string, string>>({}),
    [next, setNext] = useState("/dashboard");
  useEffect(
    () =>
      setNext(
        safeDestination(
          new URLSearchParams(window.location.search).get("next"),
        ),
      ),
    [],
  );
  const checks = [
      password.length >= 12,
      /[a-z]/.test(password) && /[A-Z]/.test(password),
      /\d/.test(password),
    ],
    strength = checks.filter(Boolean).length;
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("reason") === "expired")
      setError("Your session expired. Please sign in again.");
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const errors: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter your password.";
    if (register) {
      if (name.trim().length < 2) errors.name = "Use at least 2 characters.";
      if (strength !== 3)
        errors.password =
          "Use at least 12 characters with uppercase, lowercase, and a number.";
      if (password !== confirmation)
        errors.confirmation = "The passwords do not match.";
    }
    setFields(errors);
    setError("");
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      const user = await api<User>(
        register ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          body: JSON.stringify(
            register
              ? {
                  email,
                  display_name: name.trim(),
                  password,
                  preferred_language: locale,
                }
              : { email, password },
          ),
        },
      );
      setPassword("");
      setConfirmation("");
      await acceptUser(user);
      router.replace(next);
      router.refresh();
    } catch (e) {
      setError(authError(e));
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <aside className="auth-story">
        <Brand />
        <div>
          <span className="section-label">
            {tx("A practice in perspective")}
          </span>
          <h1>
            <LocalizedText source="The conversation starts with <em>you.</em>" />
          </h1>
          <p>
            {tx("Bring your perspective. Discover another.")}
            <br />
            {tx("Build a more thoughtful understanding of the world.")}
          </p>
        </div>
        <img
          src={
            (process.env.NEXT_PUBLIC_DEMO_BASE ?? "") +
            "/images/diplomatic-globe.png"
          }
          alt=""
          aria-hidden="true"
        />
        <footer>
          <ShieldCheck size={15} />
          <span>{tx("Private accounts. Educational simulations.")}</span>
        </footer>
      </aside>
      <section className="auth-form-side">
        <div className="auth-topbar">
          <Link href="/">{tx("Back to the platform")}</Link>
          <LanguageSelector />
        </div>
        <div className="auth-form-wrap">
          <span className="section-label">
            {register ? tx("Your seat at the table") : tx("Welcome back")}
          </span>
          <h2>
            {register
              ? tx("A new perspective awaits.")
              : tx("Return to the conversation.")}
          </h2>
          <p>
            {register
              ? tx("Create your private MUN.AI account.")
              : tx("Sign in to your private diplomatic workspace.")}
          </p>
          <form onSubmit={submit} noValidate aria-busy={busy}>
            {register && (
              <div className="field">
                <label htmlFor="display-name">{tx("Display name")}</label>
                <input
                  id="display-name"
                  dir="auto"
                  autoComplete="nickname"
                  value={name}
                  maxLength={60}
                  onChange={(e) => setName(e.target.value)}
                  required
                  aria-invalid={!!fields.name}
                  aria-describedby={fields.name ? "name-error" : undefined}
                />
                {fields.name && (
                  <span id="name-error" className="field-error">
                    {tx(fields.name)}
                  </span>
                )}
              </div>
            )}
            <div className="field">
              <label htmlFor="email">{tx("Email address")}</label>
              <input
                id="email"
                type="email"
                dir="ltr"
                autoComplete="email"
                value={email}
                maxLength={254}
                onChange={(e) => setEmail(e.target.value)}
                required
                aria-invalid={!!fields.email}
                aria-describedby={fields.email ? "email-error" : undefined}
              />
              {fields.email && (
                <span id="email-error" className="field-error">
                  {tx(fields.email)}
                </span>
              )}
            </div>
            <div className="field">
              <label htmlFor="password">{tx("Password")}</label>
              <div className="password-input">
                <input
                  id="password"
                  dir="ltr"
                  type={visible ? "text" : "password"}
                  autoComplete={register ? "new-password" : "current-password"}
                  value={password}
                  maxLength={128}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  aria-invalid={!!fields.password}
                  aria-describedby="password-help"
                />
                <button
                  type="button"
                  onClick={() => setVisible(!visible)}
                  aria-label={tx(visible ? "Hide password" : "Show password")}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <span
                id="password-help"
                className={fields.password ? "field-error" : "note"}
              >
                {fields.password
                  ? tx(fields.password)
                  : register
                    ? tx(
                        "At least 12 characters, including uppercase, lowercase, and a number.",
                      )
                    : ""}
              </span>
              {register && password && (
                <div
                  className="password-strength"
                  aria-label={tx("Password strength")}
                >
                  <i className={strength > 0 ? "filled" : ""} />
                  <i className={strength > 1 ? "filled" : ""} />
                  <i className={strength > 2 ? "filled" : ""} />
                  <span>
                    {tx(
                      strength === 3
                        ? "Strong"
                        : strength === 2
                          ? "Getting stronger"
                          : "Keep going",
                    )}
                  </span>
                </div>
              )}
            </div>
            {register && (
              <div className="field">
                <label htmlFor="confirm-password">
                  {tx("Confirm password")}
                </label>
                <input
                  id="confirm-password"
                  type={visible ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmation}
                  maxLength={128}
                  onChange={(e) => setConfirmation(e.target.value)}
                  required
                  aria-invalid={!!fields.confirmation}
                  aria-describedby={
                    fields.confirmation ? "confirm-error" : undefined
                  }
                />
                {fields.confirmation && (
                  <span id="confirm-error" className="field-error">
                    {tx(fields.confirmation)}
                  </span>
                )}
              </div>
            )}
            {error && (
              <div className="auth-error" role="alert">
                {tx(error)}
              </div>
            )}
            <button className="button navy full" type="submit" disabled={busy}>
              {busy ? (
                <>
                  <span className="button-spinner" />
                  {tx(register ? "Creating your account…" : "Signing in…")}
                </>
              ) : (
                <>
                  {tx(register ? "Create account" : "Log in")}
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
          <p className="auth-switch">
            {tx(register ? "Already have an account?" : "New to MUN.AI?")}{" "}
            <Link
              href={`${register ? "/login" : "/register"}?next=${encodeURIComponent(next)}`}
            >
              {tx(register ? "Log in" : "Create an account")}
              <ArrowRight size={12} />
            </Link>
          </p>
          {!register && (
            <Link className="reset-link" href="/forgot-password">
              {tx("Password reset information")}
            </Link>
          )}
          <div className="auth-policy">
            <LockKeyhole size={13} />
            <p>
              {tx(
                "Passwords are securely hashed. Session cookies are HttpOnly.",
              )}
            </p>
          </div>
          <div className="auth-legal">
            <Link href="/terms">{tx("Terms of Service")}</Link>
            <span>·</span>
            <Link href="/privacy">{tx("Privacy Policy")}</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
