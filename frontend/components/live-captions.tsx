"use client";

import { useEffect, useRef, useState } from "react";
import { languageNames, locales, type Locale } from "@/lib/locales";
import { useLocale } from "@/lib/i18n";
import type { Message } from "@/lib/types";
import { Mic, MicOff } from "lucide-react";

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type TranslatorOptions = { sourceLanguage: string; targetLanguage: string };
type Translator = {
  translate: (text: string) => Promise<string>;
  destroy: () => void;
};
type CaptionWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
  Translator?: { create: (options: TranslatorOptions) => Promise<Translator> };
};

export function LiveCaptions({
  statement,
  canDictate,
  onUseTranscript,
}: {
  statement?: Message;
  canDictate: boolean;
  onUseTranscript: (text: string, language: Locale) => void;
}) {
  const { locale, tx } = useLocale();
  const [source, setSource] = useState<Locale>(locale);
  const [target, setTarget] = useState<Locale>(locale);
  const [final, setFinal] = useState("");
  const [partial, setPartial] = useState("");
  const [listening, setListening] = useState(false);
  const [recognitionError, setRecognitionError] = useState("");
  const [translationError, setTranslationError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [engine, setEngine] = useState<{
    from: Locale;
    to: Locale;
    translator: Translator;
  }>();
  const [translated, setTranslated] = useState<{
    source: string;
    output: string;
    target: Locale;
  }>();
  const active = useRef<Recognition | null>(null);
  const createRequest = useRef(0);
  const dictating = listening || Boolean(final || partial);
  const original = dictating ? final : (statement?.text ?? "");
  const from = dictating ? source : (statement?.language ?? source);
  const matching = engine?.from === from && engine.to === target;

  function stopCapture() {
    active.current?.stop();
  }

  useEffect(() => {
    if (!canDictate && active.current) stopCapture();
  }, [canDictate]);

  useEffect(
    () => () => {
      createRequest.current += 1;
      const recognition = active.current;
      if (recognition) {
        recognition.onresult = null;
        recognition.onend = null;
        recognition.onerror = null;
        recognition.abort();
      }
    },
    [],
  );

  useEffect(() => () => engine?.translator.destroy(), [engine]);

  useEffect(() => {
    if (!matching || !original) return;
    let ignore = false;
    setTranslationError("");
    engine.translator
      .translate(original)
      .then((output) => {
        if (!ignore) setTranslated({ source: original, output, target });
      })
      .catch(() => {
        if (!ignore)
          setTranslationError("The selected caption could not be translated.");
      });
    return () => {
      ignore = true;
    };
  }, [engine, matching, original, target]);

  async function enableTranslation() {
    const TranslatorApi = (window as CaptionWindow).Translator;
    setTranslationError("");
    if (!TranslatorApi) {
      setTranslationError(
        "Subtitle translation is unavailable in this browser.",
      );
      return;
    }
    const request = ++createRequest.current;
    setPreparing(true);
    try {
      const translator = await TranslatorApi.create({
        sourceLanguage: from === "zh-CN" ? "zh" : from,
        targetLanguage: target === "zh-CN" ? "zh" : target,
      });
      if (request !== createRequest.current) {
        translator.destroy();
        return;
      }
      setEngine({ from, to: target, translator });
    } catch {
      if (request === createRequest.current)
        setTranslationError(
          "The selected translation language pair is unavailable on this device.",
        );
    } finally {
      if (request === createRequest.current) setPreparing(false);
    }
  }

  function startCapture() {
    if (active.current || !canDictate) return;
    setRecognitionError("");
    const platform = window as CaptionWindow;
    const Constructor =
      platform.SpeechRecognition ?? platform.webkitSpeechRecognition;
    if (!Constructor) {
      setRecognitionError(
        "Microphone transcription is unavailable in this browser.",
      );
      return;
    }
    const recognition = new Constructor();
    recognition.lang = {
      en: "en-US",
      ja: "ja-JP",
      ko: "ko-KR",
      fr: "fr-FR",
      es: "es-ES",
      ru: "ru-RU",
      ar: "ar-SA",
      "zh-CN": "zh-CN",
    }[source];
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = ({ results }) => {
      const chunks = Array.from(results);
      const complete = chunks
        .filter((row) => row.isFinal)
        .map((row) => row[0].transcript)
        .join(" ")
        .trim();
      setFinal(complete.slice(0, 2000));
      setPartial(
        chunks
          .filter((row) => !row.isFinal)
          .map((row) => row[0].transcript)
          .join(" ")
          .trim()
          .slice(0, 2000 - Math.min(complete.length, 2000)),
      );
      if (complete.length >= 2000) stopCapture();
    };
    recognition.onend = () => {
      active.current = null;
      setListening(false);
      setPartial("");
    };
    recognition.onerror = ({ error }) => {
      const messages: Record<string, string> = {
        "not-allowed":
          "浏览器未授予麦克风权限，请在地址栏的站点设置中允许麦克风。",
        "service-not-allowed": "当前浏览器或系统禁止使用语音识别服务。",
        "audio-capture": "未检测到可用的麦克风，请检查系统输入设备。",
        "no-speech": "没有听到讲话，请确认麦克风已开启后重试。",
        network: "无法连接浏览器的语音识别服务，请检查网络后重试。",
      };
      if (error !== "aborted")
        setRecognitionError(
          messages[error] ?? "语音识别失败，请检查输入语言或重试。",
        );
    };
    try {
      active.current = recognition;
      setFinal("");
      setPartial("");
      setListening(true);
      recognition.start();
    } catch {
      active.current = null;
      setListening(false);
      setRecognitionError(
        "Microphone recognition failed. Check browser permissions or type your statement.",
      );
    }
  }

  return (
    <section className="live-captions" aria-label={tx("Live captions")}>
      {(dictating || matching) && (
        <div className="caption-output" aria-live="polite">
          {dictating && (
            <p dir="auto">
              <span>{final}</span>
              {partial && <em> {partial}</em>}
              {listening && !final && !partial && tx("Listening for speech…")}
            </p>
          )}
          {matching &&
            translated?.target === target &&
            translated.source === original && (
              <p
                key={original}
                className="translated-caption"
                lang={target}
                dir="auto"
              >
                <span>{languageNames[target]}</span> {translated.output}
              </p>
            )}
        </div>
      )}
      {canDictate && (
        <div className="meeting-mic">
          <button
            type="button"
            aria-pressed={listening}
            className="button small"
            onClick={listening ? stopCapture : startCapture}
          >
            {listening ? <MicOff size={17} /> : <Mic size={17} />}
            {tx(listening ? "Stop microphone" : "Start microphone")}
          </button>
          {!listening && final && (
            <button
              type="button"
              className="button small"
              onClick={() => {
                onUseTranscript(final, source);
                setFinal("");
              }}
            >
              {tx("Use transcript as draft")}
            </button>
          )}
        </div>
      )}
      {recognitionError && (
        <p className="meeting-mic-error" role="status">
          {tx(recognitionError)}
        </p>
      )}
      <details open>
        <summary>{tx("Live captions")}</summary>
        <div className="caption-settings">
          <label>
            {tx("Spoken language")}
            <select
              value={source}
              disabled={dictating}
              onChange={(event) => setSource(event.target.value as Locale)}
            >
              {locales.map((language) => (
                <option key={language} value={language}>
                  {languageNames[language]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {tx("Subtitle language")}
            <select
              value={target}
              onChange={(event) => setTarget(event.target.value as Locale)}
            >
              {locales.map((language) => (
                <option key={language} value={language}>
                  {languageNames[language]}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button small"
            disabled={preparing || matching || from === target}
            onClick={() => void enableTranslation()}
          >
            {tx(
              preparing
                ? "Preparing translation…"
                : matching
                  ? "Translation active"
                  : "Enable translation",
            )}
          </button>
          {dictating && !listening && (
            <>
              <button className="text-button" onClick={() => setFinal("")}>
                {tx("Clear transcript")}
              </button>
            </>
          )}
        </div>
        <p className="caption-note">
          {tx("Microphone recognition may use your browser’s speech service.")}
        </p>
        {translationError && <p role="status">{tx(translationError)}</p>}
      </details>
    </section>
  );
}
