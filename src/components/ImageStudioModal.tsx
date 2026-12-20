import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  X,
  Sparkles,
  Sliders,
  Crop,
  RotateCw,
  FlipHorizontal,
  Download,
  Send,
  Eye,
  Undo2,
  Check,
  FileText,
  Wand2,
  Layers,
} from "lucide-react";

export interface ImageStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  imageName?: string;
  onApply: (editedDataUrl: string, editedBase64: string, actionPrompt?: string) => void;
}

type StudioTab = "enhance" | "crop" | "remix";

interface FilterSettings {
  autoEnhance: boolean;
  sharpen: number; // 0 to 100
  deblur: boolean;
  docMode: boolean; // High contrast document / lab paper mode
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  saturation: number; // 0 to 200 (100 is normal)
  rotation: number; // 0, 90, 180, 270
  flipH: boolean;
  cropAspect: "original" | "1:1" | "4:3" | "16:9";
  remixTheme: string | null;
  remixOpacity: number; // 20 to 100
}

const DEFAULT_SETTINGS: FilterSettings = {
  autoEnhance: false,
  sharpen: 0,
  deblur: false,
  docMode: false,
  brightness: 0,
  contrast: 0,
  saturation: 100,
  rotation: 0,
  flipH: false,
  cropAspect: "original",
  remixTheme: null,
  remixOpacity: 80,
};

const REMIX_PRESETS = [
  {
    id: "lion",
    title: "أسد مهيب 🦁",
    subtitle: "رمز الهيبة والافتراس",
    color: "#F59E0B",
    badgeEmoji: "🦁",
    badgeLabel: "KING OF THE SAVANNA",
    tagline: "قوة، شجاعة، وقيادة أسطورية",
  },
  {
    id: "tiger",
    title: "نمر بري 🐯",
    subtitle: "عين النمر والرشاقة",
    color: "#EA580C",
    badgeEmoji: "🐯",
    badgeLabel: "WILD PREDATOR",
    tagline: "سرعة وثقة لا تضاهى",
  },
  {
    id: "falcon",
    title: "صقر العزة 🦅",
    subtitle: "نظرة حادة وشموخ",
    color: "#D97706",
    badgeEmoji: "🦅",
    badgeLabel: "ROYAL FALCON",
    tagline: "تحليق في قمم المجد",
  },
  {
    id: "dolphin",
    title: "دلفين المحيط 🐬",
    subtitle: "ذكاء ومرح بحري",
    color: "#06B6D4",
    badgeEmoji: "🐬",
    badgeLabel: "OCEAN GUARDIAN",
    tagline: "ذكاء وحرية بلا حدود",
  },
  {
    id: "red_carpet",
    title: "سجادة حمراء 🎬",
    subtitle: "نجم السينما وأضواء كان",
    color: "#E11D48",
    badgeEmoji: "🎬",
    badgeLabel: "HOLLYWOOD PREMIERE",
    tagline: "أضواء النجومية والمشاهير VIP",
  },
  {
    id: "oscar",
    title: "بطل الأوسكار 🏆",
    subtitle: "الجائزة الذهبية للتميز",
    color: "#EAB308",
    badgeEmoji: "🏆",
    badgeLabel: "BEST ACTOR & VISION",
    tagline: "تتويج الأساطير وصناع الإلهام",
  },
  {
    id: "magazine",
    title: "غلاف مجلة VIP 🌟",
    subtitle: "غلاف مجلة المشاهير الأولى",
    color: "#8B5CF6",
    badgeEmoji: "🌟",
    badgeLabel: "GLOBAL CELEBRITY EDITION",
    tagline: "الشخصية الأكثر إلهاماً للعام",
  },
  {
    id: "astronaut",
    title: "رائد فضاء 🚀",
    subtitle: "مغامرة في أعماق الكون",
    color: "#3B82F6",
    badgeEmoji: "🚀",
    badgeLabel: "GALAXY EXPLORER 2026",
    tagline: "اكتشاف عوالم ما وراء النجوم",
  },
];

export const ImageStudioModal: React.FC<ImageStudioModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  imageName,
  onApply,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>("enhance");
  const [settings, setSettings] = useState<FilterSettings>(DEFAULT_SETTINGS);
  const [isProcessing, setIsProcessing] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalImageRef = useRef<HTMLImageElement | null>(null);

  // Load base image into memory
  useEffect(() => {
    if (!isOpen || !imageUrl) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageUrl;
    img.onload = () => {
      originalImageRef.current = img;
      renderCanvas();
    };
  }, [isOpen, imageUrl]);

  // Apply convolution kernel (for real sharpening / unblurring)
  const applyConvolution = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    weights: number[],
    strength = 1
  ) => {
    const imgData = ctx.getImageData(0, 0, width, height);
    const src = imgData.data;
    const output = ctx.createImageData(width, height);
    const dst = output.data;

    const side = Math.round(Math.sqrt(weights.length));
    const halfSide = Math.floor(side / 2);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dstOff = (y * width + x) * 4;
        let r = 0,
          g = 0,
          b = 0;

        for (let cy = 0; cy < side; cy++) {
          for (let cx = 0; cx < side; cx++) {
            const scy = Math.min(height - 1, Math.max(0, y + cy - halfSide));
            const scx = Math.min(width - 1, Math.max(0, x + cx - halfSide));
            const srcOff = (scy * width + scx) * 4;
            const wt = weights[cy * side + cx];
            r += src[srcOff] * wt;
            g += src[srcOff + 1] * wt;
            b += src[srcOff + 2] * wt;
          }
        }

        // Blend with original according to strength
        const origR = src[dstOff];
        const origG = src[dstOff + 1];
        const origB = src[dstOff + 2];

        dst[dstOff] = Math.min(255, Math.max(0, origR * (1 - strength) + r * strength));
        dst[dstOff + 1] = Math.min(255, Math.max(0, origG * (1 - strength) + g * strength));
        dst[dstOff + 2] = Math.min(255, Math.max(0, origB * (1 - strength) + b * strength));
        dst[dstOff + 3] = src[dstOff + 3]; // Preserve alpha
      }
    }
    ctx.putImageData(output, 0, 0);
  };

  // Render canvas with all filters applied
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = originalImageRef.current;
    if (!canvas || !img || !img.complete || img.naturalWidth === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let targetWidth = img.naturalWidth;
    let targetHeight = img.naturalHeight;

    // Aspect ratio cropping calculation
    let srcX = 0;
    let srcY = 0;
    let srcW = targetWidth;
    let srcH = targetHeight;

    if (settings.cropAspect === "1:1") {
      const minDim = Math.min(targetWidth, targetHeight);
      srcX = (targetWidth - minDim) / 2;
      srcY = (targetHeight - minDim) / 2;
      srcW = minDim;
      srcH = minDim;
    } else if (settings.cropAspect === "4:3") {
      const desiredAspect = 4 / 3;
      if (targetWidth / targetHeight > desiredAspect) {
        srcW = targetHeight * desiredAspect;
        srcX = (targetWidth - srcW) / 2;
      } else {
        srcH = targetWidth / desiredAspect;
        srcY = (targetHeight - srcH) / 2;
      }
    } else if (settings.cropAspect === "16:9") {
      const desiredAspect = 16 / 9;
      if (targetWidth / targetHeight > desiredAspect) {
        srcW = targetHeight * desiredAspect;
        srcX = (targetWidth - srcW) / 2;
      } else {
        srcH = targetWidth / desiredAspect;
        srcY = (targetHeight - srcH) / 2;
      }
    }

    const isRotated90or270 = settings.rotation === 90 || settings.rotation === 270;
    const finalW = isRotated90or270 ? srcH : srcW;
    const finalH = isRotated90or270 ? srcW : srcH;

    canvas.width = finalW;
    canvas.height = finalH;

    ctx.save();
    ctx.clearRect(0, 0, finalW, finalH);

    // Apply Rotation & Flip
    ctx.translate(finalW / 2, finalH / 2);
    if (settings.rotation) {
      ctx.rotate((settings.rotation * Math.PI) / 180);
    }
    if (settings.flipH) {
      ctx.scale(-1, 1);
    }

    // Color adjustments CSS filter
    let bVal = 100 + settings.brightness;
    let cVal = 100 + settings.contrast;
    let sVal = settings.saturation;

    if (settings.autoEnhance) {
      bVal += 8;
      cVal += 15;
      sVal += 12;
    }

    ctx.filter = `brightness(${bVal}%) contrast(${cVal}%) saturate(${sVal}%)`;

    ctx.drawImage(
      img,
      srcX,
      srcY,
      srcW,
      srcH,
      -srcW / 2,
      -srcH / 2,
      srcW,
      srcH
    );
    ctx.restore();

    // Reset filter for pixel operations
    ctx.filter = "none";

    // 1. High-Pass Sharpen Convolution Kernel
    if (settings.sharpen > 0 || settings.autoEnhance) {
      const sharpenStrength = (settings.sharpen || (settings.autoEnhance ? 35 : 0)) / 100;
      // Standard 3x3 unsharp convolution kernel
      const unsharpKernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
      applyConvolution(ctx, finalW, finalH, unsharpKernel, sharpenStrength);
    }

    // 2. Extra Super De-blur Kernel
    if (settings.deblur) {
      const deblurKernel = [-1, -1, -1, -1, 9, -1, -1, -1, -1];
      applyConvolution(ctx, finalW, finalH, deblurKernel, 0.45);
    }

    // 3. Document / Lab Test High-Contrast Cleaner Mode
    if (settings.docMode) {
      const imgData = ctx.getImageData(0, 0, finalW, finalH);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        // Luminance
        const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
        // High contrast S-curve binarization for document clarity
        const enhanced = lum > 140 ? Math.min(255, lum * 1.25) : Math.max(0, lum * 0.7);
        data[i] = enhanced;
        data[i + 1] = enhanced;
        data[i + 2] = enhanced;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    // 4. Creative Celebrity / Animal Remix Overlays
    if (settings.remixTheme) {
      const preset = REMIX_PRESETS.find((p) => p.id === settings.remixTheme);
      if (preset) {
        const opacity = (settings.remixOpacity || 80) / 100;
        ctx.save();
        ctx.globalAlpha = opacity;

        // Cinematic top and bottom badges
        const bannerHeight = Math.max(48, Math.round(finalH * 0.13));

        // Bottom banner
        const grad = ctx.createLinearGradient(0, finalH - bannerHeight * 1.5, 0, finalH);
        grad.addColorStop(0, "transparent");
        grad.addColorStop(0.3, "rgba(5, 7, 20, 0.85)");
        grad.addColorStop(1, "rgba(5, 7, 20, 0.98)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, finalH - bannerHeight * 1.5, finalW, bannerHeight * 1.5);

        // Frame Border Glow
        ctx.strokeStyle = preset.color;
        ctx.lineWidth = Math.max(4, Math.round(finalW * 0.008));
        ctx.strokeRect(
          ctx.lineWidth / 2,
          ctx.lineWidth / 2,
          finalW - ctx.lineWidth,
          finalH - ctx.lineWidth
        );

        // Badge Pill on top left
        const pillW = Math.min(finalW * 0.5, 260);
        const pillH = Math.max(34, Math.round(finalH * 0.065));
        const pillX = 16;
        const pillY = 16;

        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 12);
        ctx.fill();
        ctx.strokeStyle = preset.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `bold ${Math.max(12, Math.round(pillH * 0.42))}px sans-serif`;
        ctx.textAlign = "left";
        ctx.fillText(
          `${preset.badgeEmoji} ${preset.badgeLabel}`,
          pillX + 10,
          pillY + pillH * 0.65
        );

        // Main Bottom Tagline
        ctx.fillStyle = preset.color;
        ctx.font = `bold ${Math.max(16, Math.round(finalW * 0.038))}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(preset.title, finalW / 2, finalH - bannerHeight * 0.65);

        ctx.fillStyle = "#E2E8F0";
        ctx.font = `${Math.max(11, Math.round(finalW * 0.024))}px sans-serif`;
        ctx.fillText(preset.tagline, finalW / 2, finalH - bannerHeight * 0.25);

        ctx.restore();
      }
    }
  }, [settings]);

  useEffect(() => {
    if (isOpen) {
      renderCanvas();
    }
  }, [isOpen, renderCanvas]);

  if (!isOpen) return null;

  const handleApplyAndSend = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsProcessing(true);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const base64 = dataUrl.replace(/^data:image\/[a-z]+;base64,/, "");

    let promptSuggestion = "حلل هذه الصورة المعدلة بعد التصفية والتحسين.";
    if (settings.remixTheme) {
      const preset = REMIX_PRESETS.find((p) => p.id === settings.remixTheme);
      promptSuggestion = `تم تعديل ودمج الصورة بنجاح مع ثيم (${preset?.title || "المشاهير والحيوانات"}). يرجى تقديم تحليل فني وإبداعي لهذا التعديل.`;
    } else if (settings.docMode) {
      promptSuggestion = "حلل واقرأ هذا المستند وفحص الدم بعد تصفية الخطوط والشوائب بدقة واستخرج كافة النتائج والأرقام.";
    } else if (settings.sharpen > 0 || settings.deblur) {
      promptSuggestion = "تمت تصفية الصورة وإزالة الضبابية وزيادة الحدة. يرجى تحليل محتوياتها بوضوح.";
    }

    onApply(dataUrl, base64, promptSuggestion);
    setIsProcessing(false);
    onClose();
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `aura-enhanced-${Date.now()}.png`;
    a.click();
  };

  const resetAll = () => {
    setSettings(DEFAULT_SETTINGS);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-aura-enter">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-slate-900 border border-white/15 text-white shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 bg-slate-950/70">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Wand2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                <span>استوديو تصفية وتعديل الصور الذكي</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                  AI Studio
                </span>
              </h2>
              <p className="text-xs text-white/60">
                تصفية الضبابية، تنقية مستندات الفحوصات، القص والتدوير، والدمج مع المشاهير والحيوانات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetAll}
              title="إعادة تعيين للأصل"
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs flex items-center gap-1.5 transition-all text-white/80"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إعادة ضبط</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Studio Body: Preview Canvas & Adjustment Panels */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Canvas Preview Area */}
          <div className="lg:col-span-7 bg-black/60 p-4 flex flex-col items-center justify-center relative min-h-[300px] sm:min-h-[380px] overflow-hidden select-none border-b lg:border-b-0 lg:border-r border-white/10">
            <div className="relative max-w-full max-h-[50vh] flex items-center justify-center">
              {compareMode ? (
                <img
                  src={imageUrl}
                  alt="Original preview"
                  className="max-w-full max-h-[46vh] object-contain rounded-xl shadow-2xl border border-white/20"
                />
              ) : (
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[46vh] object-contain rounded-xl shadow-2xl border border-white/20 transition-all"
                />
              )}

              {/* Compare Original Button */}
              <button
                type="button"
                onMouseDown={() => setCompareMode(true)}
                onMouseUp={() => setCompareMode(false)}
                onTouchStart={() => setCompareMode(true)}
                onTouchEnd={() => setCompareMode(false)}
                className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/70 hover:bg-black/90 backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 border border-white/20 text-white/90 shadow-lg active:scale-95 transition-all"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{compareMode ? "عرض الأصلي" : "اضغط لرؤية الأصلي"}</span>
              </button>
            </div>
          </div>

          {/* Controls & Tools Panel */}
          <div className="lg:col-span-5 flex flex-col bg-slate-900/90 p-4 space-y-4 overflow-y-auto max-h-[50vh] lg:max-h-[58vh]">
            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white/5 border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab("enhance")}
                className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === "enhance"
                    ? "bg-amber-500 text-slate-950 font-bold shadow-md"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تصفية وحدة</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("crop")}
                className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === "crop"
                    ? "bg-amber-500 text-slate-950 font-bold shadow-md"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Crop className="w-3.5 h-3.5" />
                <span>قص وتدوير</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("remix")}
                className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === "remix"
                    ? "bg-amber-500 text-slate-950 font-bold shadow-md"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>دمج ومشاهير</span>
              </button>
            </div>

            {/* TAB 1: ENHANCE & UNBLUR */}
            {activeTab === "enhance" && (
              <div className="space-y-3.5 animate-aura-enter text-xs">
                {/* 1-Tap Quick Actions */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        autoEnhance: !prev.autoEnhance,
                        sharpen: prev.autoEnhance ? 0 : 40,
                      }))
                    }
                    className={`p-3 rounded-2xl border text-start flex flex-col gap-1 transition-all ${
                      settings.autoEnhance
                        ? "border-amber-400 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400"
                        : "border-white/10 bg-white/5 hover:bg-white/10 text-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <Wand2 className="w-4 h-4 text-amber-400" />
                        <span>تصفية ذكية فائقة</span>
                      </span>
                      {settings.autoEnhance && <Check className="w-3.5 h-3.5 text-amber-400" />}
                    </div>
                    <span className="text-[11px] text-white/60">
                      تعديل التباين والإضاءة وإزالة الضباب تلقائياً
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        deblur: !prev.deblur,
                        sharpen: prev.deblur ? prev.sharpen : Math.max(prev.sharpen, 50),
                      }))
                    }
                    className={`p-3 rounded-2xl border text-start flex flex-col gap-1 transition-all ${
                      settings.deblur
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400"
                        : "border-white/10 bg-white/5 hover:bg-white/10 text-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-cyan-400" />
                        <span>إزالة الضبابية والشوائب</span>
                      </span>
                      {settings.deblur && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                    </div>
                    <span className="text-[11px] text-white/60">
                      فلتر عالي الدقة لإبراز الحواف وتوضيح المعالم
                    </span>
                  </button>
                </div>

                {/* Document & Lab Test Mode */}
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      docMode: !prev.docMode,
                      contrast: prev.docMode ? prev.contrast : 25,
                      sharpen: prev.docMode ? prev.sharpen : 40,
                    }))
                  }
                  className={`w-full p-3 rounded-2xl border text-start flex items-center justify-between gap-3 transition-all ${
                    settings.docMode
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400"
                      : "border-white/10 bg-white/5 hover:bg-white/10 text-white"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-xs">
                        تنقية أوراق الفحوصات الطبية والمستندات
                      </p>
                      <p className="text-[11px] text-white/60">
                        تباين عالٍ يبرز أرقام التحاليل والنصوص الباهتة بوضوح
                      </p>
                    </div>
                  </div>
                  {settings.docMode && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>

                {/* Fine-Tuning Sliders */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-medium text-white/80">
                      <span>حدة التفاصيل (Sharpening)</span>
                      <span>{settings.sharpen}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.sharpen}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, sharpen: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-medium text-white/80">
                      <span>السطوع والإضاءة (Brightness)</span>
                      <span>{settings.brightness > 0 ? `+${settings.brightness}` : settings.brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={settings.brightness}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-medium text-white/80">
                      <span>التباين (Contrast)</span>
                      <span>{settings.contrast > 0 ? `+${settings.contrast}` : settings.contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={settings.contrast}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-medium text-white/80">
                      <span>تشبع الألوان (Saturation)</span>
                      <span>{settings.saturation}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={settings.saturation}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, saturation: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: CROP & ROTATE */}
            {activeTab === "crop" && (
              <div className="space-y-4 animate-aura-enter text-xs">
                <div>
                  <p className="font-semibold text-white/80 mb-2">أبعاد وقص الصورة:</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "original", label: "الأبعاد الأصلية 🖼️" },
                      { id: "1:1", label: "مربع 1:1 (انستغرام) 🔲" },
                      { id: "4:3", label: "كلاسيكي 4:3 📸" },
                      { id: "16:9", label: "عريض 16:9 (شاشة) 🖥️" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            cropAspect: opt.id as FilterSettings["cropAspect"],
                          }))
                        }
                        className={`p-2.5 rounded-xl border font-medium transition-all ${
                          settings.cropAspect === opt.id
                            ? "border-amber-400 bg-amber-500/20 text-amber-300 ring-1 ring-amber-400"
                            : "border-white/10 bg-white/5 hover:bg-white/10 text-white/80"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10">
                  <p className="font-semibold text-white/80 mb-2">التدوير والانعكاس:</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          rotation: (prev.rotation + 90) % 360,
                        }))
                      }
                      className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center gap-2 font-semibold text-white"
                    >
                      <RotateCw className="w-4 h-4 text-amber-400" />
                      <span>تدوير 90° يميناً</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          flipH: !prev.flipH,
                        }))
                      }
                      className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-semibold transition-all ${
                        settings.flipH
                          ? "border-amber-400 bg-amber-500/20 text-amber-300"
                          : "border-white/10 bg-white/5 hover:bg-white/10 text-white"
                      }`}
                    >
                      <FlipHorizontal className="w-4 h-4 text-amber-400" />
                      <span>قلب أفقي (مرآة)</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: REMIX WITH ANIMALS & CELEBRITIES */}
            {activeTab === "remix" && (
              <div className="space-y-3.5 animate-aura-enter text-xs">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-semibold text-white/90">
                      دمج سينمائي مع الحيوانات والمشاهير:
                    </p>
                    {settings.remixTheme && (
                      <button
                        type="button"
                        onClick={() => setSettings((prev) => ({ ...prev, remixTheme: null }))}
                        className="text-[11px] text-rose-400 hover:underline"
                      >
                        إلغاء الدمج
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 max-h-[30vh] overflow-y-auto pr-1">
                    {REMIX_PRESETS.map((preset) => {
                      const isActive = settings.remixTheme === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({
                              ...prev,
                              remixTheme: isActive ? null : preset.id,
                            }))
                          }
                          className={`p-2.5 rounded-2xl border text-start flex flex-col gap-1 transition-all ${
                            isActive
                              ? "border-amber-400 bg-white/20 shadow-md ring-1 ring-amber-400 text-white"
                              : "border-white/10 bg-white/5 hover:bg-white/10 text-white/80"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-white text-[11px] flex items-center gap-1.5">
                              <span>{preset.badgeEmoji}</span>
                              <span>{preset.title}</span>
                            </span>
                            {isActive && <Check className="w-3.5 h-3.5 text-amber-400" />}
                          </div>
                          <span className="text-[10px] text-white/60 truncate">
                            {preset.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {settings.remixTheme && (
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                    <div className="flex justify-between text-[11px] font-medium text-white/80">
                      <span>شفافية وقوة تأثير الدمج</span>
                      <span>{settings.remixOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={100}
                      value={settings.remixOpacity}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, remixOpacity: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 border-t border-white/10 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleDownload}
            className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-2 transition-all"
          >
            <Download className="w-4 h-4 text-amber-400" />
            <span>حفظ وتحميل الصورة 💾</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white font-medium text-xs transition-all"
            >
              إلغاء
            </button>

            <button
              type="button"
              onClick={handleApplyAndSend}
              disabled={isProcessing}
              className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs flex items-center gap-2 transition-all shadow-lg hover:shadow-amber-500/20 active:scale-95 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>إرسال الصورة المعدلة للذكاء الاصطناعي 🚀</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
