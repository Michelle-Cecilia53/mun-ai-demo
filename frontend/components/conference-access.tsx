"use client";
import { useEffect, useState } from "react";
import { Users, Copy, Check } from "lucide-react";
import { Modal } from "./ui";
import { useLocale } from "@/lib/i18n";
import { conferenceService, authError } from "@/lib/api";
import type { Conference } from "@/lib/types";
export function ConferenceAccess({
  conference,
  onClose,
}: {
  conference: Conference;
  onClose: () => void;
}) {
  const { tx } = useLocale(),
    [members, setMembers] = useState<
      { user_id: string; display_name: string; role: string }[]
    >([]),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(false),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    conferenceService
      .members(conference.id)
      .then(setMembers)
      .catch((e) => setError(authError(e)));
  }, [conference.id]);
  return (
    <Modal title={tx("The people at your table.")} onClose={onClose}>
      <p>
        {tx(
          "Invitations grant conference membership. Private notes and experiments remain private; shared live debate is not connected.",
        )}
      </p>
      <div className="invite-code">
        <span>{tx("Invitation code")}</span>
        <strong>{conference.joinCode}</strong>
        <button
          className="icon-button"
          aria-label={tx("Copy invitation code")}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(conference.joinCode ?? "");
              setCopied(true);
            } catch {
              setError("Copy the displayed invitation code manually.");
            }
          }}
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
        </button>
      </div>
      <div className="member-list">
        {members.map((m) => (
          <div key={m.user_id}>
            <span>{m.display_name}</span>
            <select
              aria-label={`${tx("Role for")} ${m.display_name}`}
              value={m.role}
              disabled={
                busy ||
                conference.role !== "organizer" ||
                m.user_id === conference.ownerId
              }
              onChange={async (e) => {
                setBusy(true);
                try {
                  await conferenceService.role(
                    conference.id,
                    m.user_id,
                    e.target.value,
                  );
                  setMembers(await conferenceService.members(conference.id));
                } catch (e) {
                  setError(authError(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {["organizer", "chair", "delegate", "researcher"].map((role) => (
                <option key={role} value={role}>
                  {tx(role)}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="field-error">
          {tx(error)}
        </p>
      )}
    </Modal>
  );
}
