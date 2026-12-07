"use client";

import { Clock3, Pause, Play, Radio } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocale, type Locale } from "@/lib/i18n";
import type { Country, Message } from "@/lib/types";
import { Nation } from "./ui";
import type { Avatar } from "@/lib/avatar";
import { AvatarPortrait } from "./avatar-portrait";
import { LiveCaptions } from "./live-captions";

export function remainingSeconds(deadline: number | null, seconds: number) {
  return deadline === null
    ? seconds
    : Math.min(seconds, Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
}

export function MeetingStage({
  speaker,
  statement,
  seconds,
  paused,
  deadline,
  onToggle,
  avatar,
  reviewing,
  reply,
  canDictate,
  onUseTranscript,
  onRead,
}: {
  speaker: Country | undefined;
  statement: Message | undefined;
  seconds: number;
  paused: boolean;
  deadline: number | null;
  onToggle?: () => void;
  avatar?: Avatar;
  reviewing?: boolean;
  reply?: Message;
  canDictate: boolean;
  onUseTranscript: (text: string, language: Locale) => void;
  onRead: () => void;
}) {
  const { tx, locale } = useLocale();
  const [left, setLeft] = useState(seconds);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const [spokenAt, setSpokenAt] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState(false);
  const lastSubtitle = useRef(statement);
  const [outgoingSubtitle, setOutgoingSubtitle] = useState<Message>();

  useEffect(() => {
    const prior = lastSubtitle.current;
    lastSubtitle.current = statement;
    if (
      !prior ||
      !statement ||
      prior.id === statement.id ||
      prior.text === statement.text
    )
      return;
    setOutgoingSubtitle(prior);
    const timer = window.setTimeout(() => setOutgoingSubtitle(undefined), 170);
    return () => window.clearTimeout(timer);
  }, [statement]);

  function stopVoice() {
    if (speech.current) {
      speech.current = null;
      window.speechSynthesis.cancel();
    }
    setSpokenAt(null);
  }

  useEffect(() => {
    setVoiceError(false);
    setSpokenAt(null);
    return () => {
      if (speech.current) {
        speech.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, [statement?.id]);

  function readStatement() {
    if (speech.current) {
      stopVoice();
      return;
    }
    if (!statement) return;
    if (!("speechSynthesis" in window)) {
      setVoiceError(true);
      return;
    }
    onRead();
    const language =
      statement.language ??
      (/[\u3040-\u30ff]/.test(statement.text)
        ? "ja"
        : /[\u3400-\u9fff]/.test(statement.text)
          ? "zh-CN"
          : locale === "zh-CN"
            ? "en"
            : locale);
    const voice = window.speechSynthesis
      .getVoices()
      .find(
        (candidate) =>
          candidate.localService &&
          candidate.lang.split("-")[0] === language.split("-")[0],
      );
    if (!voice) {
      setVoiceError(true);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(statement.text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onboundary = (event) => {
      if (speech.current === utterance) setSpokenAt(event.charIndex);
    };
    utterance.onend = () => {
      if (speech.current === utterance) stopVoice();
    };
    utterance.onerror = () => {
      if (speech.current === utterance) {
        stopVoice();
        setVoiceError(true);
      }
    };
    speech.current = utterance;
    setVoiceError(false);
    setSpokenAt(0);
    window.speechSynthesis.speak(utterance);
  }

  useEffect(() => {
    const refresh = () => setLeft(remainingSeconds(deadline, seconds));
    refresh();
    if (deadline === null) return;
    const id = window.setInterval(refresh, 200);
    return () => window.clearInterval(id);
  }, [deadline, seconds]);

  return (
    <div className="assembly-stage" data-intervention={statement?.intervention}>
      <div className="assembly-stage-bar">
        <span>
          <Radio size={14} aria-hidden="true" />{" "}
          {tx(reviewing ? "Reviewing statements" : "CURRENT FLOOR")}
        </span>
        <span>{tx("Private practice")}</span>
      </div>
      <div
        className={`assembly-stage-body${avatar ? " with-avatar" : ""}`}
        key={statement?.id ?? speaker?.id ?? "open"}
      >
        <div className="assembly-speaker">
          {speaker && (
            <Nation id={speaker.id} color={speaker.color} size="large" />
          )}
          <div>
            <h2>{speaker?.name ?? tx("The floor is open")}</h2>
            {speaker && <small>{tx(speaker.region)}</small>}
          </div>
        </div>
        {!reviewing && (
          <div className="assembly-clock">
            <Clock3 size={15} aria-hidden="true" />
            <span dir="ltr">
              {String(Math.floor(left / 60)).padStart(2, "0")}:
              {String(left % 60).padStart(2, "0")}
            </span>
            {onToggle && (
              <button
                className="speaker-pause"
                onClick={onToggle}
                disabled={!left}
                aria-label={tx(
                  paused ? "Start speech timer" : "Pause speech timer",
                )}
              >
                {paused ? <Play size={13} /> : <Pause size={13} />}
              </button>
            )}
          </div>
        )}
        {statement ? (
          <div
            className="stage-line"
            data-intervention={statement.intervention}
          >
            {reply && (
              <div className="stage-rebuttal">
                <span>
                  {tx("In reply to {{country}}", { country: reply.country })}
                </span>
                <p dir="auto">{reply.text}</p>
              </div>
            )}
            {statement.intervention && (
              <strong className="stage-intervention">
                {tx(
                  {
                    question: "Question",
                    challenge: "Challenge",
                    support: "Support",
                  }[statement.intervention],
                )}
              </strong>
            )}
            <div className="stage-subtitle-transition">
              {outgoingSubtitle && outgoingSubtitle.id !== statement.id && (
                <blockquote
                  key={outgoingSubtitle.id}
                  className="subtitle-outgoing"
                  dir="auto"
                  aria-hidden="true"
                >
                  {outgoingSubtitle.text}
                </blockquote>
              )}
              <blockquote
                key={statement.id}
                dir="auto"
                className="stage-subtitle"
                aria-live="polite"
              >
                {spokenAt !== null && (
                  <mark>{statement.text.slice(0, spokenAt)}</mark>
                )}
                {statement.text.slice(spokenAt ?? 0)}
              </blockquote>
            </div>
            {statement.evidence && (
              <p className="stage-evidence" dir="auto">
                <strong>{tx("Reference or evidence")}</strong>{" "}
                {statement.evidence}
              </p>
            )}
          </div>
        ) : (
          <p>
            {tx(
              speaker
                ? "Waiting for a statement from the floor."
                : "Request the floor to join the speaking queue.",
            )}
          </p>
        )}
        {avatar && (
          <div className="stage-avatar" data-speaking={spokenAt !== null}>
            <AvatarPortrait avatar={avatar} />
          </div>
        )}
      </div>
      {statement && (
        <div className="stage-voice">
          <button className="text-button" onClick={readStatement}>
            {tx(spokenAt === null ? "Read statement aloud" : "Stop reading")}
          </button>
          {voiceError && (
            <span role="status">
              {tx("No local voice is available for this statement.")}
            </span>
          )}
        </div>
      )}
      <LiveCaptions
        statement={statement}
        canDictate={canDictate}
        onUseTranscript={onUseTranscript}
      />
      {!reviewing && (
        <div className="assembly-stage-footer">
          <progress
            max={90}
            value={speaker ? left : 0}
            aria-label={tx("Floor time remaining")}
          />
          <span role="status">
            {tx(
              !speaker
                ? "No active speaker"
                : !left
                  ? "Speaking time expired"
                  : paused
                    ? "Timer paused"
                    : "Floor time remaining",
            )}
          </span>
        </div>
      )}
    </div>
  );
}
