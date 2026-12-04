"use client";
import { useState } from "react";
import Link from "next/link";
import { Download, RotateCcw, ShieldCheck, UserRound } from "lucide-react";
import { Shell } from "@/components/shell";
import { Label, Modal } from "@/components/ui";
import { useDemo } from "@/lib/store";
import { downloadFile } from "@/lib/repository";
import { LanguageSelector } from "@/components/language-selector";
import { useLocale } from "@/lib/i18n";
export default function Settings() {
  const { tx, locale } = useLocale();
  const { state, reset } = useDemo(),
    [confirm, setConfirm] = useState(false);
  return (
    <Shell>
      <div className="page-topline">{tx("WORKSPACE / ACCOUNT SETTINGS")}</div>
      <div className="page-heading">
        <div>
          <h1>{tx("A space you can understand.")}</h1>
          <p>{tx("Your account, your preferences, and honest boundaries.")}</p>
        </div>
        <Link href="/profile" className="button">
          <UserRound size={15} />
          {tx("Edit profile")}
        </Link>
      </div>
      <div className="settings-layout">
        <section>
          <div id="language" className="settings-language">
            <Label>{tx("01 / Language preferences")}</Label>
            <h2>{tx("A conversation in your language.")}</h2>
            <LanguageSelector />
            <p>
              {tx(
                "Interface preferences are saved to your account. Existing statements, position papers, and resolution text remain in their original language.",
              )}
            </p>
          </div>
          <div className="divider" />
          <Label>{tx("02 / Your private workspace")}</Label>
          <h2>{tx("Associated with your account.")}</h2>
          <p>
            {tx(
              "Conferences, memberships, and workspace data are stored on the server. Your private notes and experiments are available only to your signed-in account. A session cookie keeps you signed in until it expires or you log out.",
            )}
          </p>
          <div className="button-row">
            <button
              className="button navy"
              onClick={() =>
                downloadFile(
                  "MUN-AI-workspace.json",
                  JSON.stringify(state, null, 2),
                )
              }
            >
              <Download size={14} />
              {tx("Export workspace")}
            </button>
            <button className="button" onClick={() => setConfirm(true)}>
              <RotateCcw size={14} />
              {tx("Reset simulation data")}
            </button>
          </div>
          <div className="divider" />
          <Label>{tx("03 / Educational simulation")}</Label>
          <h2>{tx("Useful questions. Honest boundaries.")}</h2>
          <p>
            {tx(
              "Conference invitations grant real membership. Live debate, negotiations, voting practice, and country agents are still educational simulations rather than networked multiplayer or live language-model output.",
            )}
          </p>
          <p>
            {tx(
              "The laboratory uses deterministic rules. Its outcomes are hypothetical teaching aids, not forecasts. Country profiles are illustrative assumptions; verify factual claims against primary sources.",
            )}
          </p>
          <p>
            {tx(
              "Profile and language updates are synchronized immediately. Workspace edits are saved automatically. If saving fails, a visible banner offers retry and reload controls.",
            )}
          </p>
          <div className="divider" />
          <Label>{tx("04 / Account recovery")}</Label>
          <h2>{tx("No pretend emails.")}</h2>
          <p>
            {tx(
              "Email delivery is not configured. Password-reset and verification emails are unavailable; no message will be claimed as sent.",
            )}
          </p>
          <Link href="/forgot-password" className="text-link">
            {tx("Password reset information")}
          </Link>
        </section>
        <aside className="settings-note">
          <ShieldCheck size={26} strokeWidth={1} />
          <h3>{tx("Practice with perspective.")}</h3>
          <p>
            {tx(
              "Use reliable primary sources. Treat simulated content critically. Avoid storing sensitive personal information.",
            )}
          </p>
          <Link href="/privacy" className="text-link">
            {tx("Privacy Policy")}
          </Link>
        </aside>
      </div>
      {confirm && (
        <Modal title={tx("Begin again?")} onClose={() => setConfirm(false)}>
          <p>
            {tx(
              "Reset your simulation workspace to its original contents. Your account and conference memberships will remain. Export your workspace first if you want to keep a copy.",
            )}
          </p>
          <div className="modal-footer">
            <button className="button" onClick={() => setConfirm(false)}>
              {tx("Keep workspace")}
            </button>
            <button
              className="button navy"
              onClick={() => {
                reset();
                setConfirm(false);
              }}
            >
              {tx("Reset simulation data")}
            </button>
          </div>
        </Modal>
      )}
    </Shell>
  );
}
