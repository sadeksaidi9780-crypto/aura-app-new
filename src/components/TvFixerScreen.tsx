import React, { useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  MessageSquareReply,
  RotateCcw,
  Send,
  Trash2,
  Tv,
  Wrench,
} from "lucide-react";
import {
  getTvFixerCopy,
  resolveTvFixerLangCode,
} from "../utils/tvFixerTranslations";

interface TvFixerScreenProps {
  selectedLanguage: string;
}

interface TvStepResult {
  diagnosis: string;
  steps: string[];
  followUpQuestion: string;
  fullReply: string;
}

interface TvTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  imagePreview?: string;
  result?: TvStepResult;
}

/**
 * Renders bracketed remote-control button labels like [Menu] or [⚙️ Settings]
 * as crisp tactile keycaps without using dangerous HTML injection.
 */
function renderRemoteText(text: string): React.ReactNode {
  const parts = text.split(/(\[[^\]]{1,42}\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith("[") && part.endsWith("]") && part.length > 2) {
      const label = part.slice(1, -1).trim();
      return (
        <kbd
          key={idx}
          dir="auto"
          className="inline-flex items-center px-2 py-0.5 mx-0.5 rounded-lg border border-[var(--aura-accent)]/50 bg-[var(--aura-accent-soft)] aura-accent-text font-bold text-[0.92em] align-baseline whitespace-nowrap"
        >
          {label}
        </kbd>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function compressImageFile(file: File): Promise<{ preview: string; mimeType: string; base64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read_error"));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxSide = 1280;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({
            preview: rawDataUrl,
            mimeType: file.type || "image/jpeg",
            base64: rawDataUrl.split(",")[1] || "",
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.85);
        resolve({
          preview: compressed,
          mimeType: "image/jpeg",
          base64: compressed.split(",")[1] || "",
        });
      };
      img.onerror = () => {
        resolve({
          preview: rawDataUrl,
          mimeType: file.type || "image/jpeg",
          base64: rawDataUrl.split(",")[1] || "",
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const TvFixerScreen: React.FC<TvFixerScreenProps> = ({
  selectedLanguage,
}) => {
  const copy = getTvFixerCopy(selectedLanguage);
  const lang2 = resolveTvFixerLangCode(selectedLanguage);
  const isRtl = ["ar", "ur", "fa", "he", "ps", "ku"].includes(lang2);

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [photoBase64, setPhotoBase64] = useState("");
  const [photoMimeType, setPhotoMimeType] = useState("image/jpeg");
  const [problemText, setProblemText] = useState("");

  const [followUpText, setFollowUpText] = useState("");
  const [followUpPreviewUrl, setFollowUpPreviewUrl] = useState("");
  const [followUpBase64, setFollowUpBase64] = useState("");
  const [followUpMimeType, setFollowUpMimeType] = useState("image/jpeg");

  const [turns, setTurns] = useState<TvTurn[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const followUpCameraRef = useRef<HTMLInputElement | null>(null);
  const followUpGalleryRef = useRef<HTMLInputElement | null>(null);
  const resultEndRef = useRef<HTMLDivElement | null>(null);

  const handlePhotoFile = async (
    file: File | undefined,
    mode: "initial" | "followup"
  ) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg(copy.invalidImageError);
      return;
    }
    setErrorMsg(null);
    try {
      const result = await compressImageFile(file);
      if (mode === "initial") {
        setPhotoPreviewUrl(result.preview);
        setPhotoBase64(result.base64);
        setPhotoMimeType(result.mimeType);
      } else {
        setFollowUpPreviewUrl(result.preview);
        setFollowUpBase64(result.base64);
        setFollowUpMimeType(result.mimeType);
      }
    } catch {
      setErrorMsg(copy.invalidImageError);
    }
  };

  const clearInitialPhoto = () => {
    setPhotoPreviewUrl("");
    setPhotoBase64("");
    setPhotoMimeType("image/jpeg");
  };

  const clearFollowUpPhoto = () => {
    setFollowUpPreviewUrl("");
    setFollowUpBase64("");
    setFollowUpMimeType("image/jpeg");
  };

  const callTvFixerApi = async (params: {
    text: string;
    imgBase64: string;
    imgMime: string;
    imgPreview: string;
    existingTurns: TvTurn[];
  }) => {
    setIsLoading(true);
    setErrorMsg(null);

    const historyPayload = params.existingTurns.map((t) => ({
      role: t.role,
      text: t.role === "assistant" ? t.result?.fullReply || t.text : t.text,
    }));

    const userTurn: TvTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      text: params.text || (params.imgBase64 ? copy.photoAttachedTag : ""),
      imagePreview: params.imgPreview || undefined,
    };

    try {
      const response = await fetch("/api/tv-fixer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemText: params.text,
          targetLanguage: selectedLanguage,
          language: selectedLanguage,
          history: historyPayload,
          ...(params.imgBase64
            ? {
                image: {
                  mimeType: params.imgMime,
                  base64: params.imgBase64,
                },
              }
            : {}),
        }),
      });
      const data = (await response.json()) as Partial<TvStepResult> & { error?: string };
      if (!response.ok || (!data.fullReply && (!data.steps || data.steps.length === 0))) {
        throw new Error(data.error || copy.generateError);
      }

      const normalized: TvStepResult = {
        diagnosis: String(data.diagnosis || "").trim(),
        steps: Array.isArray(data.steps)
          ? data.steps.map((s) => String(s).trim()).filter(Boolean)
          : [],
        followUpQuestion: String(data.followUpQuestion || copy.defaultFollowUpQuestion).trim(),
        fullReply: String(data.fullReply || "").trim(),
      };

      const assistantTurn: TvTurn = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: normalized.fullReply || normalized.diagnosis,
        result: normalized,
      };

      setTurns([...params.existingTurns, userTurn, assistantTurn]);
      window.setTimeout(() => {
        resultEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 90);
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error && err.message ? err.message : copy.generateError);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const handleInitialSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanText = problemText.trim();
    if (!photoBase64 && !cleanText) {
      setErrorMsg(copy.emptyError);
      return;
    }
    const ok = await callTvFixerApi({
      text: cleanText,
      imgBase64: photoBase64,
      imgMime: photoMimeType,
      imgPreview: photoPreviewUrl,
      existingTurns: [],
    });
    if (ok) {
      clearInitialPhoto();
      setProblemText("");
    }
  };

  const handleFollowUpSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanText = followUpText.trim();
    if (!followUpBase64 && !cleanText) {
      setErrorMsg(copy.emptyError);
      return;
    }
    const ok = await callTvFixerApi({
      text: cleanText,
      imgBase64: followUpBase64,
      imgMime: followUpMimeType,
      imgPreview: followUpPreviewUrl,
      existingTurns: turns,
    });
    if (ok) {
      clearFollowUpPhoto();
      setFollowUpText("");
    }
  };

  const handleReset = () => {
    setTurns([]);
    clearInitialPhoto();
    clearFollowUpPhoto();
    setProblemText("");
    setFollowUpText("");
    setErrorMsg(null);
  };

  const hasSession = turns.length > 0;

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="max-w-4xl mx-auto space-y-5">
      {/* Main Header & Initial Diagnostic Card */}
      <div className="aura-card rounded-3xl p-4 sm:p-6 space-y-5 animate-aura-enter">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--aura-border)]">
          <div className="flex items-start gap-3">
            <div className="relative w-11 h-11 rounded-2xl aura-btn-primary flex items-center justify-center shrink-0">
              <Tv className="w-5 h-5" />
              <span
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[var(--aura-surface)] border border-[var(--aura-accent)]/50 aura-accent-text flex items-center justify-center shadow-sm"
                aria-hidden="true"
              >
                <Wrench className="w-3 h-3 stroke-[2.4]" />
              </span>
            </div>
            <div className="space-y-1">
              <h1 className="text-lg sm:text-xl font-bold font-display leading-snug">
                {copy.title}
              </h1>
              <p className="text-xs sm:text-sm aura-text-muted leading-relaxed">
                {copy.description}
              </p>
            </div>
          </div>

          {hasSession && (
            <button
              type="button"
              id="tv-new-issue-btn"
              onClick={handleReset}
              className="self-start sm:self-center px-3.5 py-2 rounded-xl aura-btn-secondary text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.newIssueBtn}</span>
            </button>
          )}
        </div>

        {/* Initial Capture Form */}
        {!hasSession && (
          <form onSubmit={(e) => void handleInitialSubmit(e)} className="space-y-4">
            <div className="rounded-2xl border-2 border-dashed border-[var(--aura-border)] bg-[var(--aura-surface-2,rgba(148,163,184,0.06))] p-3.5 sm:p-4 space-y-3">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  void handlePhotoFile(file, "initial");
                }}
                className="hidden"
                aria-hidden="true"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  void handlePhotoFile(file, "initial");
                }}
                className="hidden"
                aria-hidden="true"
              />

              <div className="text-xs sm:text-sm font-bold leading-snug">
                {copy.photoCardTitle}
              </div>

              {photoPreviewUrl ? (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/95 border border-slate-200">
                  <img
                    src={photoPreviewUrl}
                    alt={copy.photoCardTitle}
                    id="tv-photo-preview"
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-[11px] sm:text-xs font-semibold text-emerald-700 leading-snug">
                      {copy.photoReadyBadge}
                    </p>
                    <button
                      type="button"
                      id="tv-remove-photo"
                      onClick={clearInitialPhoto}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100 active:scale-95 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{copy.removePhotoBtn}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    id="tv-camera-btn"
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl aura-btn-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all"
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    <span>{copy.cameraBtn}</span>
                  </button>
                  <button
                    type="button"
                    id="tv-gallery-btn"
                    onClick={() => galleryInputRef.current?.click()}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl aura-btn-secondary text-xs sm:text-sm font-bold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all"
                  >
                    <ImagePlus className="w-4 h-4 aura-accent-text shrink-0" />
                    <span>{copy.galleryBtn}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="tv-problem-input"
                className="block text-xs sm:text-sm font-bold"
              >
                {copy.problemLabel}
              </label>
              <textarea
                id="tv-problem-input"
                rows={2}
                value={problemText}
                onChange={(e) => setProblemText(e.target.value)}
                placeholder={copy.problemPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl aura-input text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
              />
              <div className="space-y-1.5">
                <span className="text-[11px] aura-text-muted block">
                  {copy.quickIssuesLabel}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {copy.quickIssues.map((issue) => (
                    <button
                      key={issue}
                      type="button"
                      onClick={() => setProblemText(issue)}
                      className="px-2.5 py-1 rounded-lg aura-btn-secondary text-[11px] font-medium hover:opacity-90 active:scale-95 transition-all"
                    >
                      {issue}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs sm:text-sm text-rose-400 font-medium">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              id="tv-fix-submit-btn"
              disabled={isLoading}
              className="w-full min-h-[54px] px-5 py-3 rounded-2xl aura-btn-primary text-sm sm:text-base font-bold flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-65"
            >
              {isLoading ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-current animate-aura-typing-dot" />
                  <span
                    style={{ animationDelay: "150ms" }}
                    className="w-2 h-2 rounded-full bg-current animate-aura-typing-dot"
                  />
                  <span
                    style={{ animationDelay: "300ms" }}
                    className="w-2 h-2 rounded-full bg-current animate-aura-typing-dot"
                  />
                  <span>{copy.fixingBtn}</span>
                </>
              ) : (
                <span>{copy.fixBtn}</span>
              )}
            </button>
          </form>
        )}
      </div>

      {/* Repair Conversation & Remote-Control Steps */}
      {hasSession && (
        <div className="space-y-4">
          {turns.map((turn) => {
            if (turn.role === "user") {
              return (
                <div
                  key={turn.id}
                  className="aura-card rounded-2xl p-3.5 sm:p-4 flex items-start gap-3 animate-aura-enter"
                >
                  {turn.imagePreview && (
                    <img
                      src={turn.imagePreview}
                      alt={copy.photoAttachedTag}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-[var(--aura-border)] shrink-0"
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="text-[11px] font-bold aura-text-muted">
                      {copy.historyYouLabel}
                    </div>
                    <p className="text-xs sm:text-sm font-medium leading-relaxed break-words">
                      {turn.text}
                    </p>
                  </div>
                </div>
              );
            }

            const res = turn.result;
            return (
              <div
                key={turn.id}
                className="aura-card rounded-3xl p-4 sm:p-6 space-y-4 animate-aura-enter"
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold aura-accent-text">
                  <Wrench className="w-4 h-4 shrink-0" />
                  <span>{copy.historyTechLabel}</span>
                </div>

                {res?.diagnosis && (
                  <div className="rounded-2xl border border-[var(--aura-border)] bg-[var(--aura-surface-2,rgba(148,163,184,0.06))] p-3.5 space-y-1">
                    <div className="text-[11px] font-bold aura-accent-text">
                      {copy.diagnosisLabel}
                    </div>
                    <p
                      dir="auto"
                      className="text-sm sm:text-base font-bold leading-relaxed"
                      data-tv-diagnosis="true"
                    >
                      {renderRemoteText(res.diagnosis)}
                    </p>
                  </div>
                )}

                {res && res.steps.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs sm:text-sm font-bold aura-text-muted">
                      {copy.stepsLabel}
                    </div>
                    <ol className="space-y-2.5">
                      {res.steps.map((step, idx) => (
                        <li
                          key={`${turn.id}-s-${idx}`}
                          className="flex items-start gap-3 p-3 rounded-2xl border border-[var(--aura-border)] bg-[var(--aura-surface-2,rgba(148,163,184,0.04))]"
                        >
                          <span className="w-7 h-7 rounded-xl aura-btn-primary text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                            {idx + 1}
                          </span>
                          <p className="text-xs sm:text-sm leading-relaxed flex-1">
                            {renderRemoteText(step)}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {(!res || res.steps.length === 0) && (
                  <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                    {renderRemoteText(turn.text)}
                  </p>
                )}

                <div className="rounded-2xl border border-[var(--aura-accent)]/35 bg-[var(--aura-accent-soft)] p-3.5 flex items-start gap-2.5">
                  <MessageSquareReply className="w-4 h-4 aura-accent-text shrink-0 mt-0.5" />
                  <p
                    id="tv-followup-question"
                    className="text-xs sm:text-sm font-semibold leading-relaxed"
                  >
                    {res?.followUpQuestion || copy.defaultFollowUpQuestion}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Interactive Follow-up Composer */}
          <form
            onSubmit={(e) => void handleFollowUpSubmit(e)}
            className="aura-card rounded-3xl p-4 sm:p-5 space-y-3"
          >
            <div className="text-xs sm:text-sm font-bold aura-accent-text">
              {copy.followUpBoxTitle}
            </div>

            <input
              ref={followUpCameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void handlePhotoFile(file, "followup");
              }}
              className="hidden"
              aria-hidden="true"
            />
            <input
              ref={followUpGalleryRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void handlePhotoFile(file, "followup");
              }}
              className="hidden"
              aria-hidden="true"
            />

            {followUpPreviewUrl && (
              <div className="flex items-center gap-3 p-2 rounded-xl bg-white/95 border border-slate-200">
                <img
                  src={followUpPreviewUrl}
                  alt={copy.followUpPhotoBtn}
                  className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                />
                <button
                  type="button"
                  onClick={clearFollowUpPhoto}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.removePhotoBtn}</span>
                </button>
              </div>
            )}

            <textarea
              id="tv-followup-input"
              rows={2}
              value={followUpText}
              onChange={(e) => setFollowUpText(e.target.value)}
              placeholder={copy.followUpPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl aura-input text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
            />

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-400 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => followUpCameraRef.current?.click()}
                  className="min-h-[42px] px-3 rounded-xl aura-btn-secondary text-xs font-semibold flex items-center gap-1.5 hover:opacity-90"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.followUpCameraBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => followUpGalleryRef.current?.click()}
                  className="min-h-[42px] px-3 rounded-xl aura-btn-secondary text-xs font-semibold flex items-center gap-1.5 hover:opacity-90"
                >
                  <ImagePlus className="w-3.5 h-3.5 aura-accent-text shrink-0" />
                  <span>{copy.followUpPhotoBtn}</span>
                </button>
              </div>

              <button
                type="submit"
                id="tv-followup-send-btn"
                disabled={isLoading}
                className="min-h-[42px] px-4 rounded-xl aura-btn-primary text-xs sm:text-sm font-bold flex items-center gap-1.5 hover:brightness-110 disabled:opacity-65"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>{isLoading ? copy.followUpSendingBtn : copy.followUpSendBtn}</span>
              </button>
            </div>
          </form>

          <div ref={resultEndRef} />
        </div>
      )}
    </div>
  );
};
