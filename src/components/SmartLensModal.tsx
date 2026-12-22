import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  Globe,
  Image as ImageIcon,
  MessageSquare,
  Scan,
  X,
} from "lucide-react";
import { WORLD_LANGUAGES, isRtlLanguage } from "../data/worldLanguages";
import {
  SmartLensTranslationKey,
  resolveShortLangCode,
  tSmartLens,
} from "../utils/smartLensTranslations";

export type SmartLensAction =
  | "medical"
  | "study"
  | "nutrition"
  | "mechanic"
  | "tech";

const SNAP_ACTIVE_KEY = "snap_active";
const SNAP_IMAGE_KEY = "snap_image";
const SNAP_ACTION_KEY = "snap_action";
const SNAP_RESULT_KEY = "snap_result";
const SNAP_AUTO_RUN_KEY = "snap_auto_run";

interface SmartLensModalProps {
  isOpen: boolean;
  onClose: () => void;
  titleLabel?: string;
  selectedLanguage?: string;
}

interface CompressedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

const MODE_CARDS: Array<{
  id: SmartLensAction;
  titleKey: SmartLensTranslationKey;
  descKey: SmartLensTranslationKey;
  hasNewBadge?: boolean;
}> = [
  {
    id: "medical",
    titleKey: "mode_medical",
    descKey: "mode_medical_desc",
    hasNewBadge: true,
  },
  {
    id: "study",
    titleKey: "mode_study",
    descKey: "mode_study_desc",
  },
  {
    id: "nutrition",
    titleKey: "mode_food",
    descKey: "mode_food_desc",
  },
  {
    id: "mechanic",
    titleKey: "mode_mechanic",
    descKey: "mode_mechanic_desc",
  },
  {
    id: "tech",
    titleKey: "mode_tech",
    descKey: "mode_tech_desc",
  },
];

function normalizeRestoredAction(value: string | null): SmartLensAction | null {
  if (value === "medical") return "medical";
  if (value === "nutrition") return "nutrition";
  if (value === "mechanic") return "mechanic";
  if (value === "tech") return "tech";
  if (
    value === "study" ||
    value === "explain" ||
    value === "solve" ||
    value === "extract"
  ) {
    return "study";
  }
  return null;
}

function dataUrlToCompressedImage(dataUrl: string): CompressedImage | null {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(5, commaIdx);
  const mimeType = header.split(";")[0] || "image/jpeg";
  const base64 = dataUrl.slice(commaIdx + 1);
  if (!base64) return null;
  return { dataUrl, base64, mimeType };
}

function saveSnapToSession(
  dataUrl: string,
  pendingAction: SmartLensAction | null = null
): void {
  try {
    window.sessionStorage.setItem(SNAP_IMAGE_KEY, dataUrl);
    window.sessionStorage.setItem(SNAP_ACTIVE_KEY, "true");
    window.sessionStorage.removeItem(SNAP_RESULT_KEY);
    window.sessionStorage.removeItem(SNAP_AUTO_RUN_KEY);
    if (pendingAction) {
      window.sessionStorage.setItem(SNAP_ACTION_KEY, pendingAction);
    } else {
      window.sessionStorage.removeItem(SNAP_ACTION_KEY);
    }
  } catch {
    // Fallback if image exceeded browser sessionStorage budget
  }
}

async function compressImageMax800(
  file: File,
  readErrorLabel: string,
  previewErrorLabel: string
): Promise<CompressedImage> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(readErrorLabel));
    reader.readAsDataURL(file);
  });

  const compressed = await new Promise<CompressedImage>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 800;
      let width = img.naturalWidth || 800;
      let height = img.naturalHeight || 800;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        const fallbackBase64 = rawDataUrl.split(",")[1] || "";
        resolve({
          dataUrl: rawDataUrl,
          base64: fallbackBase64,
          mimeType: file.type || "image/jpeg",
        });
        return;
      }

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);

      let outDataUrl = canvas.toDataURL("image/jpeg", 0.88);
      if (outDataUrl.length > 2_400_000) {
        outDataUrl = canvas.toDataURL("image/jpeg", 0.7);
      }
      const base64 = outDataUrl.split(",")[1] || "";
      resolve({
        dataUrl: outDataUrl,
        base64,
        mimeType: "image/jpeg",
      });
    };
    img.onerror = () => reject(new Error(previewErrorLabel));
    img.src = rawDataUrl;
  });

  return compressed;
}

export const SmartLensModal: React.FC<SmartLensModalProps> = ({
  isOpen,
  onClose,
  titleLabel,
  selectedLanguage = "auto",
}) => {
  const [lensLanguage, setLensLanguage] = useState<string>(selectedLanguage || "auto");
  const [customLensLanguage, setCustomLensLanguage] = useState("");
  const [userPrompt, setUserPrompt] = useState("");

  useEffect(() => {
    setLensLanguage(selectedLanguage || "auto");
  }, [selectedLanguage]);

  const effectiveLensLang =
    lensLanguage === "__custom__"
      ? customLensLanguage.trim() || "auto"
      : lensLanguage || selectedLanguage || "auto";
  const shortLang = resolveShortLangCode(effectiveLensLang);
  const isRtl =
    effectiveLensLang === "auto"
      ? ["ar", "ur", "fa", "he", "ps", "ku"].includes(shortLang)
      : isRtlLanguage(effectiveLensLang);
  const resolvedTitle =
    effectiveLensLang !== selectedLanguage
      ? tSmartLens("title", effectiveLensLang)
      : titleLabel || tSmartLens("title", effectiveLensLang);

  const [image, setImage] = useState<CompressedImage | null>(() => {
    try {
      const active = window.sessionStorage.getItem(SNAP_ACTIVE_KEY) === "true";
      const savedImg = window.sessionStorage.getItem(SNAP_IMAGE_KEY) || "";
      return active ? dataUrlToCompressedImage(savedImg) : null;
    } catch {
      return null;
    }
  });
  const [activeAction, setActiveAction] = useState<SmartLensAction | null>(() => {
    try {
      return normalizeRestoredAction(window.sessionStorage.getItem(SNAP_ACTION_KEY));
    } catch {
      return null;
    }
  });
  const [resultText, setResultText] = useState<string>(() => {
    try {
      return window.sessionStorage.getItem(SNAP_RESULT_KEY) || "";
    } catch {
      return "";
    }
  });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sourceChooserAction, setSourceChooserAction] =
    useState<SmartLensAction | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const resultCardRef = useRef<HTMLDivElement | null>(null);
  const pendingAutoRunActionRef = useRef<SmartLensAction | null>(null);
  const autoRunTriggeredRef = useRef(false);
  const runSmartLensActionRef = useRef<
    (action: SmartLensAction, imageOverride?: CompressedImage) => Promise<void>
  >(async () => {});

  const restoreFromSessionStorage = useCallback(() => {
    try {
      const isSnapActive = window.sessionStorage.getItem(SNAP_ACTIVE_KEY) === "true";
      if (!isSnapActive) return;

      const savedDataUrl = window.sessionStorage.getItem(SNAP_IMAGE_KEY) || "";
      const restored = dataUrlToCompressedImage(savedDataUrl);
      if (restored) {
        setImage((prev) => (prev?.dataUrl === restored.dataUrl ? prev : restored));
      }

      const savedAction = normalizeRestoredAction(
        window.sessionStorage.getItem(SNAP_ACTION_KEY)
      );
      if (savedAction) {
        setActiveAction((prev) => prev || savedAction);
      }

      const savedResult = window.sessionStorage.getItem(SNAP_RESULT_KEY) || "";
      if (savedResult) {
        setResultText((prev) => prev || savedResult);
      }

      const shouldAutoRun =
        window.sessionStorage.getItem(SNAP_AUTO_RUN_KEY) === "true";
      if (
        restored &&
        savedAction &&
        shouldAutoRun &&
        !savedResult &&
        !autoRunTriggeredRef.current
      ) {
        autoRunTriggeredRef.current = true;
        window.sessionStorage.removeItem(SNAP_AUTO_RUN_KEY);
        pendingAutoRunActionRef.current = null;
        void runSmartLensActionRef.current(savedAction, restored);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    restoreFromSessionStorage();
    window.addEventListener("focus", restoreFromSessionStorage);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        restoreFromSessionStorage();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", restoreFromSessionStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isOpen, restoreFromSessionStorage]);

  const runSmartLensAction = async (
    action: SmartLensAction,
    imageOverride?: CompressedImage
  ) => {
    const targetImage = imageOverride ?? image;
    if (!targetImage || isAnalyzing) return;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setSourceChooserAction(null);
    setActiveAction(action);
    setIsAnalyzing(true);
    setErrorMsg(null);
    setResultText("");
    setCopied(false);

    try {
      window.sessionStorage.removeItem(SNAP_AUTO_RUN_KEY);
    } catch {
      // ignore
    }

    try {
      const response = await fetch("/api/smart-lens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: targetImage.base64,
          mimeType: targetImage.mimeType,
          action,
          targetLanguage: effectiveLensLang,
          ...(userPrompt.trim() ? { userPrompt: userPrompt.trim() } : {}),
        }),
        signal: controller.signal,
      });

      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok) {
        throw new Error(data.error || tSmartLens("analyze_error", effectiveLensLang));
      }
      const cleanOutput = String(data.text || "").trim();
      setResultText(cleanOutput);
      try {
        window.sessionStorage.setItem(SNAP_ACTION_KEY, action);
        window.sessionStorage.setItem(SNAP_RESULT_KEY, cleanOutput);
      } catch {
        // ignore storage limits
      }
      window.setTimeout(() => {
        resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 60);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tSmartLens("process_error", effectiveLensLang)
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsAnalyzing(false);
    }
  };

  runSmartLensActionRef.current = runSmartLensAction;

  if (!isOpen) return null;

  const handleFilePicked = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg(tSmartLens("invalid_image_error", effectiveLensLang));
      return;
    }

    let pendingAction = pendingAutoRunActionRef.current;
    if (!pendingAction) {
      try {
        if (window.sessionStorage.getItem(SNAP_AUTO_RUN_KEY) === "true") {
          pendingAction = normalizeRestoredAction(
            window.sessionStorage.getItem(SNAP_ACTION_KEY)
          );
        }
      } catch {
        // ignore
      }
    }

    pendingAutoRunActionRef.current = null;
    setSourceChooserAction(null);
    setErrorMsg(null);
    setResultText("");
    setActiveAction(pendingAction);
    setCopied(false);

    try {
      const compressed = await compressImageMax800(
        file,
        tSmartLens("process_error", effectiveLensLang),
        tSmartLens("process_error", effectiveLensLang)
      );
      saveSnapToSession(compressed.dataUrl, pendingAction);
      setImage(compressed);
      if (pendingAction) {
        autoRunTriggeredRef.current = true;
        void runSmartLensAction(pendingAction, compressed);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tSmartLens("process_error", effectiveLensLang)
      );
    }
  };

  const handleExplicitClose = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    try {
      window.sessionStorage.removeItem(SNAP_ACTIVE_KEY);
      window.sessionStorage.removeItem(SNAP_IMAGE_KEY);
      window.sessionStorage.removeItem(SNAP_ACTION_KEY);
      window.sessionStorage.removeItem(SNAP_RESULT_KEY);
      window.sessionStorage.removeItem(SNAP_AUTO_RUN_KEY);
    } catch {
      // ignore
    }
    pendingAutoRunActionRef.current = null;
    autoRunTriggeredRef.current = false;
    setSourceChooserAction(null);
    setImage(null);
    setActiveAction(null);
    setResultText("");
    setErrorMsg(null);
    setIsAnalyzing(false);
    setCopied(false);
    onClose();
  };

  const triggerNativePicker = (
    ref: React.RefObject<HTMLInputElement | null>,
    preservePendingAutoRun = false
  ) => {
    try {
      window.sessionStorage.setItem(SNAP_ACTIVE_KEY, "true");
      if (!preservePendingAutoRun) {
        pendingAutoRunActionRef.current = null;
        autoRunTriggeredRef.current = false;
        window.sessionStorage.removeItem(SNAP_AUTO_RUN_KEY);
        if (!image) {
          window.sessionStorage.removeItem(SNAP_ACTION_KEY);
          setActiveAction(null);
        }
      } else if (sourceChooserAction) {
        pendingAutoRunActionRef.current = sourceChooserAction;
        autoRunTriggeredRef.current = false;
        window.sessionStorage.setItem(SNAP_ACTION_KEY, sourceChooserAction);
        window.sessionStorage.setItem(SNAP_AUTO_RUN_KEY, "true");
        setSourceChooserAction(null);
      }
    } catch {
      // ignore
    }
    ref.current?.click();
  };

  const handleModeCardClick = (action: SmartLensAction) => {
    if (isAnalyzing) return;
    if (image) {
      void runSmartLensAction(action);
      return;
    }
    pendingAutoRunActionRef.current = action;
    autoRunTriggeredRef.current = false;
    setErrorMsg(null);
    setActiveAction(action);
    setSourceChooserAction(action);
    try {
      window.sessionStorage.setItem(SNAP_ACTIVE_KEY, "true");
      window.sessionStorage.setItem(SNAP_ACTION_KEY, action);
      window.sessionStorage.setItem(SNAP_AUTO_RUN_KEY, "true");
    } catch {
      // ignore
    }
  };

  const closeSourceChooser = () => {
    setSourceChooserAction(null);
    pendingAutoRunActionRef.current = null;
    autoRunTriggeredRef.current = false;
    if (!image) {
      setActiveAction(null);
    }
    try {
      window.sessionStorage.removeItem(SNAP_AUTO_RUN_KEY);
      if (!image) {
        window.sessionStorage.removeItem(SNAP_ACTION_KEY);
      }
    } catch {
      // ignore
    }
  };

  const handleCopyResult = () => {
    if (!resultText) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(resultText)
        .then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        })
        .catch(() => {});
    }
  };

  const activeModeCard = MODE_CARDS.find((c) => c.id === activeAction);

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      role="region"
      aria-label={resolvedTitle}
      style={{
        backgroundColor: "var(--aura-bg)",
        color: "var(--aura-text)",
      }}
      className="fixed inset-0 z-[75] flex flex-col overflow-hidden"
    >
      {/* Hidden Camera & Gallery File Inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const inputEl = e.currentTarget;
          const picked = inputEl.files?.[0];
          void handleFilePicked(picked).finally(() => {
            inputEl.value = "";
          });
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const inputEl = e.currentTarget;
          const picked = inputEl.files?.[0];
          void handleFilePicked(picked).finally(() => {
            inputEl.value = "";
          });
        }}
      />

      {/* Sticky Dedicated View Header */}
      <header className="h-14 aura-header-bar shrink-0">
        <div className="max-w-3xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl aura-btn-primary flex items-center justify-center shrink-0">
              <Scan className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold leading-tight truncate">
                {resolvedTitle}
              </h2>
              <p className="text-[11px] aura-text-muted truncate">
                {tSmartLens("subtitle", effectiveLensLang)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExplicitClose}
            aria-label={tSmartLens("close_aria", effectiveLensLang)}
            title={tSmartLens("close_aria", effectiveLensLang)}
            className="w-10 h-10 rounded-full aura-btn-secondary flex items-center justify-center hover:opacity-85 active:scale-95 transition-all shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Dedicated Full-Screen Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]">
        <div className="max-w-3xl mx-auto space-y-4">
          {/* Camera & Gallery Capture Options */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => triggerNativePicker(cameraInputRef, false)}
              className="min-h-[52px] px-3 py-2.5 rounded-2xl aura-btn-primary font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              <Camera className="w-4.5 h-4.5 shrink-0" />
              <span>{tSmartLens("take_photo", effectiveLensLang)}</span>
            </button>

            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => triggerNativePicker(galleryInputRef, false)}
              className="min-h-[52px] px-3 py-2.5 rounded-2xl aura-btn-secondary font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              <ImageIcon className="w-4.5 h-4.5 aura-accent-text shrink-0" />
              <span>{tSmartLens("choose_gallery", effectiveLensLang)}</span>
            </button>
          </div>

          {/* All-World-Languages Selector & Optional Multilingual Question */}
          <div
            style={{
              backgroundColor: "var(--aura-surface)",
              borderColor: "var(--aura-border)",
            }}
            className="rounded-2xl border p-3 sm:p-3.5 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="smart-lens-lang"
                  className="flex items-center gap-1.5 text-[11px] font-semibold aura-text-muted"
                >
                  <Globe className="w-3.5 h-3.5 aura-accent-text shrink-0" />
                  <span>{tSmartLens("output_lang_label", effectiveLensLang)}</span>
                </label>
                <select
                  id="smart-lens-lang"
                  value={lensLanguage}
                  onChange={(e) => setLensLanguage(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl aura-input text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
                >
                  {WORLD_LANGUAGES.map((lang) => (
                    <option
                      key={lang.id}
                      value={lang.id}
                      style={{
                        backgroundColor: "var(--aura-surface)",
                        color: "var(--aura-text)",
                      }}
                    >
                      {lang.nativeLabel}
                      {lang.id !== "auto" && lang.nativeLabel !== lang.label
                        ? ` · ${lang.label}`
                        : ""}
                    </option>
                  ))}
                  <option
                    value="__custom__"
                    style={{
                      backgroundColor: "var(--aura-surface)",
                      color: "var(--aura-text)",
                    }}
                  >
                    {tSmartLens("other_lang_option", effectiveLensLang)}
                  </option>
                </select>
                {lensLanguage === "__custom__" && (
                  <input
                    type="text"
                    dir="auto"
                    value={customLensLanguage}
                    onChange={(e) => setCustomLensLanguage(e.target.value)}
                    placeholder={tSmartLens("custom_lang_placeholder", effectiveLensLang)}
                    className="w-full h-9 px-3 rounded-xl aura-input text-xs focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="smart-lens-note"
                  className="flex items-center gap-1.5 text-[11px] font-semibold aura-text-muted"
                >
                  <MessageSquare className="w-3.5 h-3.5 aura-accent-text shrink-0" />
                  <span>{tSmartLens("note_label", effectiveLensLang)}</span>
                </label>
                <input
                  id="smart-lens-note"
                  type="text"
                  dir="auto"
                  value={userPrompt}
                  onChange={(e) => setUserPrompt(e.target.value)}
                  placeholder={tSmartLens("note_placeholder", effectiveLensLang)}
                  className="w-full h-10 px-3 rounded-xl aura-input text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
                />
              </div>
            </div>
          </div>

          {/* Empty Helper State before Image Selection */}
          {!image && !errorMsg && (
            <div
              style={{
                backgroundColor: "var(--aura-surface)",
                borderColor: "var(--aura-border)",
              }}
              className="rounded-3xl border p-5 sm:p-6 text-center space-y-2"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl aura-accent-pill flex items-center justify-center">
                <Scan className="w-6 h-6" />
              </div>
              <h3 className="text-sm sm:text-base font-bold">
                {tSmartLens("empty_title", effectiveLensLang)}
              </h3>
              <p className="text-xs sm:text-sm aura-text-muted max-w-md mx-auto leading-relaxed">
                {tSmartLens("empty_desc", effectiveLensLang)}
              </p>
            </div>
          )}

          {/* Image Preview */}
          {image && (
            <div className="w-full rounded-xl overflow-hidden flex items-center justify-center">
              <img
                src={image.dataUrl}
                alt={tSmartLens("preview_alt", effectiveLensLang)}
                className="w-full max-h-72 sm:max-h-80 object-contain rounded-xl block"
              />
            </div>
          )}

          {/* 3 Interactive Mode Cards (visible immediately on initial screen & after capture) */}
          <div className="space-y-2">
            <p className="text-xs font-semibold aura-text-muted">
              {tSmartLens("choose_action", effectiveLensLang)}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MODE_CARDS.map((card) => {
                const isActive = activeAction === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleModeCardClick(card.id)}
                    style={
                      isActive
                        ? undefined
                        : {
                            backgroundColor: "var(--aura-surface)",
                            borderColor: "var(--aura-border)",
                          }
                    }
                    className={`rounded-2xl border p-3.5 text-start flex flex-col gap-1 transition-all active:scale-[0.98] disabled:opacity-60 ${
                      isActive
                        ? "aura-btn-primary border-transparent shadow-md"
                        : "hover:border-[var(--aura-border-accent)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs sm:text-sm font-bold leading-snug">
                        {tSmartLens(card.titleKey, effectiveLensLang)}
                      </span>
                      {card.hasNewBadge && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            isActive
                              ? "bg-white/20 text-current"
                              : "aura-accent-pill"
                          }`}
                        >
                          {tSmartLens("badge_new", effectiveLensLang)}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] sm:text-xs leading-relaxed ${
                        isActive ? "opacity-90" : "aura-text-muted"
                      }`}
                    >
                      {tSmartLens(card.descKey, effectiveLensLang)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Loading Feedback */}
          {isAnalyzing && (
            <div
              style={{
                backgroundColor: "var(--aura-surface)",
                borderColor: "var(--aura-border)",
              }}
              className="rounded-2xl border px-4 py-4 flex items-center gap-3"
            >
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--aura-accent)] animate-aura-typing-dot" />
                <span
                  style={{ animationDelay: "150ms" }}
                  className="w-2 h-2 rounded-full bg-[var(--aura-accent)] animate-aura-typing-dot"
                />
                <span
                  style={{ animationDelay: "300ms" }}
                  className="w-2 h-2 rounded-full bg-[var(--aura-accent)] animate-aura-typing-dot"
                />
              </span>
              <span className="text-xs sm:text-sm font-semibold">
                {tSmartLens("analyzing", effectiveLensLang)}
              </span>
            </div>
          )}

          {/* Error Display */}
          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-400 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Formatted Result + One-Tap Copy Button */}
          {resultText && !isAnalyzing && (
            <div
              ref={resultCardRef}
              style={{
                backgroundColor: "var(--aura-surface)",
                borderColor: "var(--aura-border)",
              }}
              className="rounded-3xl border p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--aura-border)]">
                <span className="text-xs sm:text-sm font-bold aura-accent-text">
                  {activeModeCard
                    ? tSmartLens(activeModeCard.titleKey, effectiveLensLang)
                    : tSmartLens("result_fallback", effectiveLensLang)}
                </span>
                <button
                  type="button"
                  onClick={handleCopyResult}
                  className="h-8 px-3.5 rounded-full aura-btn-secondary text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{tSmartLens("copied", effectiveLensLang)}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>{tSmartLens("copy_answer", effectiveLensLang)}</span>
                    </>
                  )}
                </button>
              </div>
              <div
                dir="auto"
                className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words select-text aura-text"
              >
                {resultText}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Image Source Picker Modal when Mode Card is tapped before Uploading */}
      {sourceChooserAction && !image && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={closeSourceChooser}
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "var(--aura-surface)",
              borderColor: "var(--aura-border)",
            }}
            className="w-full max-w-sm rounded-3xl border p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <h3 className="text-sm sm:text-base font-bold leading-snug">
                  {(() => {
                    const card = MODE_CARDS.find((c) => c.id === sourceChooserAction);
                    return card
                      ? tSmartLens(card.titleKey, effectiveLensLang)
                      : resolvedTitle;
                  })()}
                </h3>
                <p className="text-xs sm:text-sm aura-text-muted">
                  {tSmartLens("choose_source_title", effectiveLensLang)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeSourceChooser}
                aria-label={tSmartLens("cancel", effectiveLensLang)}
                className="w-8 h-8 rounded-full aura-btn-secondary flex items-center justify-center shrink-0 hover:opacity-85 active:scale-95 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => triggerNativePicker(cameraInputRef, true)}
                className="w-full min-h-[50px] px-4 py-2.5 rounded-2xl aura-btn-primary font-semibold text-sm flex items-center justify-center gap-2.5 hover:brightness-110 active:scale-[0.98] transition-all"
              >
                <Camera className="w-4.5 h-4.5 shrink-0" />
                <span>{tSmartLens("take_photo", effectiveLensLang)}</span>
              </button>

              <button
                type="button"
                onClick={() => triggerNativePicker(galleryInputRef, true)}
                className="w-full min-h-[50px] px-4 py-2.5 rounded-2xl aura-btn-secondary font-semibold text-sm flex items-center justify-center gap-2.5 hover:opacity-90 active:scale-[0.98] transition-all"
              >
                <ImageIcon className="w-4.5 h-4.5 aura-accent-text shrink-0" />
                <span>{tSmartLens("choose_gallery", effectiveLensLang)}</span>
              </button>

              <button
                type="button"
                onClick={closeSourceChooser}
                className="w-full h-10 rounded-2xl text-xs sm:text-sm font-semibold aura-text-muted hover:opacity-80 transition-opacity"
              >
                {tSmartLens("cancel", effectiveLensLang)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
