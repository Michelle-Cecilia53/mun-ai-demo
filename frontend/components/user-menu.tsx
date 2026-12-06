"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { authError } from "@/lib/api";
import { useDemo } from "@/lib/store";
export function UserMenu() {
  const { flush } = useDemo();
  const { user, logout } = useAuth(),
    { tx } = useLocale(),
    [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!user)
    return (
      <div className="auth-links">
        <Link href="/login">{tx("Log in")}</Link>
        <Link href="/register" className="button outline-light">
          {tx("Sign up")}
        </Link>
      </div>
    );
  return (
    <div className="user-menu">
      <button
        className="user-trigger"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={tx("Account menu")}
      >
        <span className="user-avatar">
          {user.display_name.slice(0, 1).toUpperCase()}
        </span>
        <span>{user.display_name}</span>
        <ChevronDown size={13} />
      </button>
      {open && (
        <>
          <button
            className="menu-backdrop"
            onClick={() => setOpen(false)}
            aria-label={tx("Close account menu")}
          />
          <div className="user-dropdown">
            <p>
              {process.env.NEXT_PUBLIC_STATIC_DEMO === "1"
                ? "浏览器本地身份"
                : user.email}
            </p>
            {[
              { href: "/profile", label: "Profile" },
              { href: "/dashboard", label: "My conferences" },
              { href: "/settings", label: "Account settings" },
              { href: "/settings#language", label: "Language preferences" },
            ].map((item) => (
              <Link
                href={item.href}
                key={item.href}
                onClick={() => setOpen(false)}
              >
                {tx(item.label)}
              </Link>
            ))}
            {process.env.NEXT_PUBLIC_STATIC_DEMO !== "1" && (
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await flush();
                    await logout();
                  } catch (e) {
                    setError(authError(e));
                    setBusy(false);
                  }
                }}
              >
                <LogOut size={13} />
                {tx(busy ? "Signing out…" : "Log out")}
              </button>
            )}
            {error && (
              <span className="field-error" role="alert">
                {tx(error)}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
