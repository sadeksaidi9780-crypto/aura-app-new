import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Eraser,
  Languages,
  ListCollapse,
  Mail,
  Sparkles,
  Square,
  Volume2,
  Wand2,
} from "lucide-react";
import {
  containsRtlScript,
  findLanguageOption,
  isRtlLanguage,
} from "../data/worldLanguages";
import { getTranslations } from "../i18n";
import {
  SMART_WRITER_LANGUAGES,
  SmartWriterMode,
  SmartWriterTone,
} from "../types";
import { cleanText } from "../utils/cleanText";
import { streamSsePost } from "../utils/streamApi";
import { speakText, stopSpeaking } from "../utils/voice";
import { LockedToolGate } from "./LockedToolGate";
import { TypingIndicator } from "./TypingIndicator";

interface SmartWriterScreenProps {
  hasAccess: boolean;
  selectedLanguage: string;
  onOpenPaywall: () => void;
}

const MODE_OPTIONS: Array<{
  id: SmartWriterMode;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "translate", icon: Languages },
  { id: "summarize", icon: ListCollapse },
  { id: "email", icon: Mail },
  { id: "social", icon: Sparkles },
];

const TONE_OPTIONS: SmartWriterTone[] = [
  "formal",
  "friendly",
  "persuasive",
  "concise",
];

function getDefaultTargetLang(
  uiLanguage: string,
  currentMode: SmartWriterMode
): string {
  if (currentMode === "translate") {
    return uiLanguage === "Arabic" ? "English" : "Arabic";
  }
  if (uiLanguage && uiLanguage !== "auto") {
    return uiLanguage;
  }
  return "English";
}

export const SmartWriterScreen: React.FC<SmartWriterScreenProps> = ({
  hasAccess,
  selectedLanguage,
  onOpenPaywall,
}) => {
  const t = getTranslations(selectedLanguage);

  const [mode, setMode] = useState<SmartWriterMode>("translate");
  const [inputText, setInputText] = useState("");
  const [targetLanguage, setTargetLanguage] = useState<string>(() =>
    getDefaultTargetLang(selectedLanguage, "translate")
  );
  const [customTargetLang, setCustomTargetLang] = useState("");
  const [tone, setTone] = useState<SmartWriterTone>("formal");
  const [resultText, setResultText] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "translate") {
      setTargetLanguage(getDefaultTargetLang(selectedLanguage, mode));
    }
  }, [selectedLanguage, mode]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const activeModeCopy = t.writer.modes[mode];

  const handleSelectMode = (nextMode: SmartWriterMode) => {
    if (nextMode === mode) return;
    stopSpeaking();
    setIsSpeaking(false);
    setMode(nextMode);
    setErrorMsg(null);
    setCopied(false);
    setTargetLanguage(getDefaultTargetLang(selectedLanguage, nextMode));
    if (nextMode === "email" || nextMode === "social") {
      setTone("friendly");
    } else {
      setTone("formal");
    }
  };

  const handleFillSample = () => {
    setInputText(activeModeCopy.sampleText);
    setErrorMsg(null);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || loading) return;

    stopSpeaking();
    setIsSpeaking(false);
    setErrorMsg(null);
    setCopied(false);
    setResultText("");
    setLoading(true);

    const effectiveTargetLang =
      targetLanguage === "__custom__"
        ? customTargetLang.trim() || "auto"
        : targetLanguage;

    try {
      const fullText = await streamSsePost(
        "/api/smart-writer",
        {
          mode,
          text: inputText.trim(),
          targetLanguage: effectiveTargetLang,
          tone,
        },
        {
          timeoutMs: 60000,
          onToken: (accumulated) => {
            setResultText(cleanText(accumulated));
          },
        }
      );
      setResultText(cleanText(fullText));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to generate response."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    const cleaned = cleanText(resultText);
    if (!cleaned.trim()) return;
    try {
      await navigator.clipboard.writeText(cleaned);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleToggleListen = () => {
    if (!resultText.trim()) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    const langObj = findLanguageOption(targetLanguage);
    const bcp47 = containsRtlScript(resultText)
      ? langObj.isRtl
        ? langObj.bcp47
        : "ar-SA"
      : langObj.bcp47 || t.langCode;

    void speakText(resultText, {
      languageCode: bcp47,
      preferGeminiAudio: true,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const effectiveLangForDisplay =
    targetLanguage === "__custom__"
      ? customTargetLang.trim() || "Auto"
      : targetLanguage;
  const outputIsRtl =
    resultText.trim().length > 0
      ? containsRtlScript(resultText)
      : effectiveLangForDisplay === "auto"
      ? t.isRtl
      : isRtlLanguage(effectiveLangForDisplay);

  const targetLangNative =
    targetLanguage === "auto"
      ? "Auto · Match Input"
      : targetLanguage === "__custom__"
      ? customTargetLang.trim() || "Custom"
      : SMART_WRITER_LANGUAGES.find((l) => l.id === targetLanguage)?.nativeLabel ||
        findLanguageOption(targetLanguage).nativeLabel ||
        targetLanguage;

  if (!hasAccess) {
    return (
      <LockedToolGate
        selectedLanguage={selectedLanguage}
        toolTitle={t.writer.title}
        toolDescription={t.writer.subtitle}
        onOpenPaywall={onOpenPaywall}
      />
    );
  }

  return (
    <div className="space-y-5 animate-aura-enter">
      {/* Header + 4 Quick Action Mode Cards */}
      <section className="aura-glass rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold aura-text font-display flex items-center gap-2">
              <Wand2 className="w-5 h-5 aura-accent-text shrink-0" />
              <span>{t.writer.title}</span>
            </h1>
            <p className="text-xs sm:text-sm aura-text-muted mt-1">
              {t.writer.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleFillSample}
            className="min-h-[40px] px-3.5 rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] text-xs font-medium aura-accent-text whitespace-nowrap shrink-0 transition-colors"
          >
            {t.writer.sampleBtn}
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium aura-text-muted">
            {t.writer.modesLabel}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {MODE_OPTIONS.map((item) => {
              const Icon = item.icon;
              const isSelected = mode === item.id;
              const modeCopy = t.writer.modes[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectMode(item.id)}
                  aria-pressed={isSelected}
                  className={`min-h-[64px] p-3.5 rounded-2xl text-start flex items-start gap-3 transition-all ${
                    isSelected
                      ? "aura-accent-pill shadow-[0_0_20px_-6px_var(--aura-accent-glow)]"
                      : "aura-subcard aura-text hover:border-[var(--aura-border-accent)]"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? "bg-[var(--aura-accent)] text-[var(--aura-accent-fg)]"
                        : "bg-[var(--aura-accent-soft)] aura-accent-text"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-snug">
                      {modeCopy.title}
                    </p>
                    <p
                      className={`text-xs mt-0.5 leading-snug ${
                        isSelected ? "opacity-90" : "aura-text-muted"
                      }`}
                    >
                      {modeCopy.shortDesc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Input & Controls (Left) + Streaming Result (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 aura-glass rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="smart-writer-input"
                className="text-xs font-medium aura-text-muted"
              >
                {activeModeCopy.inputLabel}
              </label>
              {inputText && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText("");
                    setErrorMsg(null);
                  }}
                  className="text-xs aura-text-muted hover:aura-accent-text transition-colors"
                >
                  {t.writer.clearBtn}
                </button>
              )}
            </div>
            <textarea
              id="smart-writer-input"
              rows={6}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={activeModeCopy.placeholder}
              dir="auto"
              className="w-full p-3.5 rounded-2xl aura-input text-sm leading-relaxed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)] resize-y min-h-[150px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="smart-writer-lang"
                className="block text-xs font-medium aura-text-muted mb-1.5"
              >
                {t.writer.targetLangLabel}
              </label>
              <select
                id="smart-writer-lang"
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl aura-input text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)] cursor-pointer"
              >
                {mode !== "translate" && (
                  <option
                    value="auto"
                    style={{
                      backgroundColor: "var(--aura-surface)",
                      color: "var(--aura-text)",
                    }}
                  >
                    Auto · Match Input · كشف تلقائي
                  </option>
                )}
                {SMART_WRITER_LANGUAGES.map((lang) => (
                  <option
                    key={lang.id}
                    value={lang.id}
                    style={{
                      backgroundColor: "var(--aura-surface)",
                      color: "var(--aura-text)",
                    }}
                  >
                    {lang.nativeLabel}
                  </option>
                ))}
                <option
                  value="__custom__"
                  style={{
                    backgroundColor: "var(--aura-surface)",
                    color: "var(--aura-text)",
                  }}
                >
                  Other language · لغة أخرى...
                </option>
              </select>
              {targetLanguage === "__custom__" && (
                <input
                  type="text"
                  dir="auto"
                  value={customTargetLang}
                  onChange={(e) => setCustomTargetLang(e.target.value)}
                  placeholder="e.g. Kabyle, Swahili, Kurdish, Egyptian..."
                  className="mt-2 w-full min-h-[40px] px-3 rounded-xl aura-input text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="smart-writer-tone"
                className="block text-xs font-medium aura-text-muted mb-1.5"
              >
                {t.writer.toneLabel}
              </label>
              <select
                id="smart-writer-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as SmartWriterTone)}
                className="w-full min-h-[46px] px-3.5 rounded-xl aura-input text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)] cursor-pointer"
              >
                {TONE_OPTIONS.map((toneKey) => (
                  <option
                    key={toneKey}
                    value={toneKey}
                    style={{
                      backgroundColor: "var(--aura-surface)",
                      color: "var(--aura-text)",
                    }}
                  >
                    {t.writer.tones[toneKey]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={!inputText.trim() || loading}
            className="w-full min-h-[48px] rounded-2xl aura-btn-primary font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            <Wand2 className="w-4 h-4 shrink-0" />
            <span>{loading ? t.writer.generatingBtn : t.writer.generateBtn}</span>
          </button>
        </form>

        <section className="lg:col-span-7 aura-glass rounded-3xl p-5 sm:p-6 space-y-4 min-h-[420px] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--aura-border)]">
            <div>
              <h2 className="text-lg font-semibold aura-text font-display">
                {t.writer.outputTitle}
              </h2>
              <p className="text-xs aura-accent-text">
                {activeModeCopy.title} · {targetLangNative} ·{" "}
                {t.writer.tones[tone]}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {resultText && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleListen}
                    className="min-h-[42px] px-3 rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="w-3.5 h-3.5 text-rose-500" />
                        <span>{t.writer.stopBtn}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 aura-accent-text" />
                        <span>{t.writer.listenBtn}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setIsSpeaking(false);
                      setResultText("");
                    }}
                    className="min-h-[42px] px-3 rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>{t.writer.clearBtn}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                disabled={!resultText.trim()}
                onClick={handleCopy}
                className="min-h-[42px] px-4 rounded-xl aura-accent-pill text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-40 whitespace-nowrap hover:brightness-110"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copied ? t.writer.copiedBtn : t.writer.copyBtn}</span>
              </button>
            </div>
          </div>

          {resultText ? (
            <div
              dir={outputIsRtl ? "rtl" : "ltr"}
              className="flex-1 rounded-2xl aura-subcard p-5 text-[15px] aura-text leading-relaxed whitespace-pre-wrap animate-aura-enter"
            >
              {cleanText(resultText)}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-14 text-center space-y-4">
              <Wand2 className="w-10 h-10 aura-accent-text opacity-80" />
              {loading ? (
                <TypingIndicator label={t.writer.typingLabel} />
              ) : (
                <p className="text-sm aura-text-muted max-w-sm">
                  {t.writer.emptyResult}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
