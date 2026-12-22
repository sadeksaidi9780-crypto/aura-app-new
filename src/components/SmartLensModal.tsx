import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  FileText,
  Flame,
  GraduationCap,
  Image as ImageIcon,
  Scan,
  Sparkles,
  X,
} from "lucide-react";

type SmartLensAction = "explain" | "solve" | "extract" | "nutrition";

const SNAP_ACTIVE_KEY = "snap_active";
const SNAP_IMAGE_KEY = "snap_image";
const SNAP_ACTION_KEY = "snap_action";
const SNAP_RESULT_KEY = "snap_result";

interface SmartLensModalProps {
  isOpen: boolean;
  onClose: () => void;
  titleLabel?: string;
}

interface CompressedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

const ACTION_OPTIONS: Array<{
  id: SmartLensAction;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "explain", label: "اشرح لي ما في الصورة", icon: Sparkles },
  { id: "solve", label: "حل التمرين / السؤال", icon: GraduationCap },
  { id: "extract", label: "استخرج النص", icon: FileText },
  { id: "nutrition", label: "فحص الأكل والسعرات", icon: Flame },
];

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

function saveSnapToSession(dataUrl: string): void {
  try {
    window.sessionStorage.setItem(SNAP_IMAGE_KEY, dataUrl);
    window.sessionStorage.setItem(SNAP_ACTIVE_KEY, "true");
    window.sessionStorage.removeItem(SNAP_ACTION_KEY);
    window.sessionStorage.removeItem(SNAP_RESULT_KEY);
  } catch {
    // Fallback if image exceeded browser sessionStorage budget
  }
}

async function compressImageMax800(file: File): Promise<CompressedImage> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("تعذّر قراءة الصورة."));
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

      let outDataUrl = canvas.toDataURL("image/jpeg", 0.78);
      if (outDataUrl.length > 2_400_000) {
        outDataUrl = canvas.toDataURL("image/jpeg", 0.6);
      }
      const base64 = outDataUrl.split(",")[1] || "";
      resolve({
        dataUrl: outDataUrl,
        base64,
        mimeType: "image/jpeg",
      });
    };
    img.onerror = () => reject(new Error("تعذّر تحميل معاينة الصورة."));
    img.src = rawDataUrl;
  });

  return compressed;
}

export const SmartLensModal: React.FC<SmartLensModalProps> = ({
  isOpen,
  onClose,
  titleLabel = "صوّر وافهم",
}) => {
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
      const act = window.sessionStorage.getItem(SNAP_ACTION_KEY);
      if (act === "explain" || act === "solve" || act === "extract" || act === "nutrition") {
        return act;
      }
    } catch {
      // ignore
    }
    return null;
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

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const resultCardRef = useRef<HTMLDivElement | null>(null);

  const restoreFromSessionStorage = useCallback(() => {
    try {
      const isSnapActive = window.sessionStorage.getItem(SNAP_ACTIVE_KEY) === "true";
      if (!isSnapActive) return;

      const savedDataUrl = window.sessionStorage.getItem(SNAP_IMAGE_KEY) || "";
      const restored = dataUrlToCompressedImage(savedDataUrl);
      if (restored) {
        setImage((prev) => (prev?.dataUrl === restored.dataUrl ? prev : restored));
      }

      const savedAction = window.sessionStorage.getItem(SNAP_ACTION_KEY);
      if (
        savedAction === "explain" ||
        savedAction === "solve" ||
        savedAction === "extract" ||
        savedAction === "nutrition"
      ) {
        setActiveAction((prev) => prev || savedAction);
      }

      const savedResult = window.sessionStorage.getItem(SNAP_RESULT_KEY) || "";
      if (savedResult) {
        setResultText((prev) => prev || savedResult);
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

  if (!isOpen) return null;

  const handleFilePicked = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).");
      return;
    }

    setErrorMsg(null);
    setResultText("");
    setActiveAction(null);
    setCopied(false);

    try {
      const compressed = await compressImageMax800(file);
      saveSnapToSession(compressed.dataUrl);
      setImage(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "تعذّر تجهيز الصورة للتحليل."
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
    } catch {
      // ignore
    }
    setImage(null);
    setActiveAction(null);
    setResultText("");
    setErrorMsg(null);
    setIsAnalyzing(false);
    setCopied(false);
    onClose();
  };

  const triggerNativePicker = (ref: React.RefObject<HTMLInputElement | null>) => {
    try {
      window.sessionStorage.setItem(SNAP_ACTIVE_KEY, "true");
    } catch {
      // ignore
    }
    ref.current?.click();
  };

  const runSmartLensAction = async (action: SmartLensAction) => {
    if (!image || isAnalyzing) return;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setActiveAction(action);
    setIsAnalyzing(true);
    setErrorMsg(null);
    setResultText("");
    setCopied(false);

    try {
      const response = await fetch("/api/smart-lens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
          action,
        }),
        signal: controller.signal,
      });

      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok) {
        throw new Error(data.error || "تعذّر تحليل الصورة حالياً.");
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
        err instanceof Error ? err.message : "حدث خطأ أثناء معالجة الصورة."
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsAnalyzing(false);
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

  return (
    <div
      dir="rtl"
      role="region"
      aria-label={titleLabel}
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
          const picked = e.target.files?.[0];
          void handleFilePicked(picked).finally(() => {
            e.target.value = "";
          });
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          void handleFilePicked(picked).finally(() => {
            e.target.value = "";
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
                {titleLabel}
              </h2>
              <p className="text-[11px] aura-text-muted truncate">
                عدسة أورا الذكية لتحليل الصور والتمارين والنصوص فوراً
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExplicitClose}
            aria-label="إغلاق"
            title="إغلاق"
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
              onClick={() => triggerNativePicker(cameraInputRef)}
              className="min-h-[52px] px-3 py-2.5 rounded-2xl aura-btn-primary font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              <Camera className="w-4.5 h-4.5 shrink-0" />
              <span>التقط صورة بالكاميرا</span>
            </button>

            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => triggerNativePicker(galleryInputRef)}
              className="min-h-[52px] px-3 py-2.5 rounded-2xl aura-btn-secondary font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              <ImageIcon className="w-4.5 h-4.5 aura-accent-text shrink-0" />
              <span>اختر من المعرض</span>
            </button>
          </div>

          {/* Empty Helper State before Image Selection */}
          {!image && !errorMsg && (
            <div
              style={{
                backgroundColor: "var(--aura-surface)",
                borderColor: "var(--aura-border)",
              }}
              className="rounded-3xl border p-6 sm:p-8 text-center space-y-2.5"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl aura-accent-pill flex items-center justify-center">
                <Scan className="w-7 h-7" />
              </div>
              <h3 className="text-sm sm:text-base font-bold">
                التقط صورة أو اخترها من المعرض للبدء
              </h3>
              <p className="text-xs sm:text-sm aura-text-muted max-w-md mx-auto leading-relaxed">
                بمجرد اختيار الصورة ستبقى محفوظة أمامك تلقائياً لتشرحها أو تحل التمارين أو تستخرج النص أو تحسب السعرات بلمسة واحدة.
              </p>
            </div>
          )}

          {/* Image Preview + 4 Instant One-Tap Action Chips */}
          {image && (
            <div className="space-y-3.5">
              <div
                style={{
                  backgroundColor: "var(--aura-surface)",
                  borderColor: "var(--aura-border)",
                }}
                className="rounded-3xl border overflow-hidden flex items-center justify-center p-2.5"
              >
                <img
                  src={image.dataUrl}
                  alt="معاينة الصورة"
                  className="max-h-64 sm:max-h-80 w-auto max-w-full rounded-2xl object-contain"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold aura-text-muted">
                  اختر إجراءً فورياً بلمسة واحدة:
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {ACTION_OPTIONS.map((chip) => {
                    const Icon = chip.icon;
                    const isActive = activeAction === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => void runSmartLensAction(chip.id)}
                        className={`min-h-[48px] px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-60 text-center ${
                          isActive
                            ? "aura-btn-primary border border-transparent"
                            : "aura-btn-secondary hover:opacity-90"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="leading-snug">{chip.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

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
                جاري التحليل الفوري بالذكاء الاصطناعي...
              </span>
            </div>
          )}

          {/* Error Display */}
          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-400 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Formatted Arabic Result + One-Tap Copy Button */}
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
                  {ACTION_OPTIONS.find((a) => a.id === activeAction)?.label || "النتيجة"}
                </span>
                <button
                  type="button"
                  onClick={handleCopyResult}
                  className="h-8 px-3.5 rounded-full aura-btn-secondary text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>نسخ الإجابة</span>
                    </>
                  )}
                </button>
              </div>
              <div className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words select-text aura-text">
                {resultText}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
