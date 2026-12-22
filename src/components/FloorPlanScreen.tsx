import React, { useMemo, useRef, useState } from "react";
import {
  Camera,
  Download,
  DraftingCompass,
  Edit3,
  ImagePlus,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  FloorPlanStyle,
  getFloorPlanCopy,
  resolveFloorPlanLangCode,
} from "../utils/floorPlanTranslations";

interface FloorPlanScreenProps {
  selectedLanguage: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

export const FloorPlanScreen: React.FC<FloorPlanScreenProps> = ({
  selectedLanguage,
}) => {
  const copy = getFloorPlanCopy(selectedLanguage);
  const lang2 = resolveFloorPlanLangCode(selectedLanguage);
  const isRtl = ["ar", "ur", "fa", "he", "ps", "ku"].includes(lang2);

  const [dimensions, setDimensions] = useState("");
  const [rooms, setRooms] = useState("");
  const [customLayout, setCustomLayout] = useState("");
  const [style, setStyle] = useState<FloorPlanStyle>("bw");
  const [sketchPreviewUrl, setSketchPreviewUrl] = useState<string>("");
  const [sketchBase64, setSketchBase64] = useState<string>("");
  const [sketchMimeType, setSketchMimeType] = useState<string>("image/jpeg");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [svgMarkup, setSvgMarkup] = useState("");
  const [advice, setAdvice] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const formRef = useRef<HTMLDivElement | null>(null);
  const roomsInputRef = useRef<HTMLTextAreaElement | null>(null);
  const resultSectionRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(
    null
  );
  const pinchStartRef = useRef<{
    distance: number;
    initialZoom: number;
  } | null>(null);

  const svgDataUrl = useMemo(() => {
    if (!svgMarkup) return "";
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  }, [svgMarkup]);

  const clampZoom = (val: number) =>
    Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(val * 100) / 100));

  const clampPan = (x: number, y: number, currentZoom: number) => {
    if (currentZoom <= 1) return { x: 0, y: 0 };
    const rect = viewportRef.current?.getBoundingClientRect();
    const maxX = rect ? (rect.width * (currentZoom - 1)) / 2 : 240;
    const maxY = rect ? (rect.height * (currentZoom - 1)) / 2 : 200;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const applyZoom = (nextZoomRaw: number) => {
    const nextZoom = clampZoom(nextZoomRaw);
    setZoom(nextZoom);
    setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
  };

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleFillSample = () => {
    setDimensions(copy.sampleDimensions);
    setRooms(copy.sampleRooms);
    setCustomLayout(copy.sampleCustomLayout);
    setErrorMsg(null);
  };

  const readAndResizeSketch = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setErrorMsg(copy.sketchInvalidImageError);
      return;
    }
    setErrorMsg(null);
    const reader = new FileReader();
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
          setSketchPreviewUrl(rawDataUrl);
          setSketchMimeType(file.type || "image/jpeg");
          setSketchBase64(rawDataUrl.split(",")[1] || "");
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.85);
        setSketchPreviewUrl(compressedDataUrl);
        setSketchMimeType("image/jpeg");
        setSketchBase64(compressedDataUrl.split(",")[1] || "");
      };
      img.onerror = () => {
        setSketchPreviewUrl(rawDataUrl);
        setSketchMimeType(file.type || "image/jpeg");
        setSketchBase64(rawDataUrl.split(",")[1] || "");
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSketchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) readAndResizeSketch(file);
  };

  const handleRemoveSketch = () => {
    setSketchPreviewUrl("");
    setSketchBase64("");
    setSketchMimeType("image/jpeg");
    setErrorMsg(null);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedDims = dimensions.trim();
    const trimmedRooms = rooms.trim();
    const trimmedCustom = customLayout.trim();
    const hasSketch = Boolean(sketchBase64);

    if (!hasSketch && (!trimmedDims || !trimmedRooms)) {
      setErrorMsg(copy.emptyPromptError);
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/floor-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dimensions: trimmedDims,
          rooms: trimmedRooms,
          customLayout: trimmedCustom,
          style,
          targetLanguage: selectedLanguage,
          language: selectedLanguage,
          ...(hasSketch
            ? {
                sketchImage: {
                  mimeType: sketchMimeType,
                  base64: sketchBase64,
                },
              }
            : {}),
        }),
      });
      const data = (await response.json()) as {
        svg?: string;
        advice?: string;
        error?: string;
      };
      if (!response.ok || !data.svg) {
        throw new Error(data.error || copy.generateError);
      }

      setSvgMarkup(data.svg);
      setAdvice(String(data.advice || "").trim());
      handleResetZoom();
      window.setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 80);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message ? err.message : copy.generateError
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadAsImage = async () => {
    if (!svgMarkup || isDownloading) return;
    setIsDownloading(true);

    const triggerDownload = (href: string, filename: string) => {
      const link = document.createElement("a");
      link.href = href;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    try {
      const svgBlob = new Blob([svgMarkup], {
        type: "image/svg+xml;charset=utf-8",
      });
      const blobUrl = URL.createObjectURL(svgBlob);

      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = 2000;
            canvas.height = 1700;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              triggerDownload(blobUrl, "aura-floor-plan.svg");
              URL.revokeObjectURL(blobUrl);
              resolve();
              return;
            }
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const pngUrl = canvas.toDataURL("image/png");
            triggerDownload(pngUrl, "aura-floor-plan.png");
            URL.revokeObjectURL(blobUrl);
            resolve();
          } catch (canvasErr) {
            URL.revokeObjectURL(blobUrl);
            reject(canvasErr);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(blobUrl);
          reject(new Error("SVG render failed"));
        };
        img.src = blobUrl;
      });
    } catch {
      if (svgDataUrl) {
        triggerDownload(svgDataUrl, "aura-floor-plan.svg");
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const handleEditDesign = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      roomsInputRef.current?.focus();
    }, 260);
  };

  const getTouchDistance = (touches: React.TouchList) => {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      dragStartRef.current = null;
      pinchStartRef.current = {
        distance: getTouchDistance(e.touches),
        initialZoom: zoom,
      };
    } else if (e.touches.length === 1 && zoom > 1) {
      pinchStartRef.current = null;
      dragStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        panX: pan.x,
        panY: pan.y,
      };
      setIsDragging(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dist = getTouchDistance(e.touches);
      if (pinchStartRef.current.distance > 0) {
        const nextZoom = clampZoom(
          pinchStartRef.current.initialZoom * (dist / pinchStartRef.current.distance)
        );
        setZoom(nextZoom);
        setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
      }
    } else if (e.touches.length === 1 && dragStartRef.current && zoom > 1) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      setPan(
        clampPan(
          dragStartRef.current.panX + dx,
          dragStartRef.current.panY + dy,
          zoom
        )
      );
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
    if (e.touches.length === 0) {
      dragStartRef.current = null;
      setIsDragging(false);
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || zoom <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan(
      clampPan(
        dragStartRef.current.panX + dx,
        dragStartRef.current.panY + dy,
        zoom
      )
    );
  };

  const stopMouseDrag = () => {
    dragStartRef.current = null;
    setIsDragging(false);
  };

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="max-w-4xl mx-auto space-y-5">
      {/* Header + Quick Form Card */}
      <div
        ref={formRef}
        className="aura-card rounded-3xl p-4 sm:p-6 space-y-5 animate-aura-enter"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--aura-border)]">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl aura-btn-primary flex items-center justify-center shrink-0">
              <DraftingCompass className="w-5 h-5" />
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

          <button
            type="button"
            onClick={handleFillSample}
            className="self-start sm:self-center px-3.5 py-2 rounded-xl aura-btn-secondary text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 active:scale-[0.98] transition-all shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 aura-accent-text shrink-0" />
            <span>{copy.sampleBtn}</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="space-y-4">
          {/* Hand-Drawn Sketch Upload Card */}
          <div className="rounded-2xl border-2 border-dashed border-[var(--aura-border)] bg-[var(--aura-surface-2,rgba(148,163,184,0.06))] p-3.5 sm:p-4 space-y-3 transition-colors">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleSketchInputChange}
              className="hidden"
              aria-hidden="true"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleSketchInputChange}
              className="hidden"
              aria-hidden="true"
            />

            <div className="space-y-1">
              <div className="text-xs sm:text-sm font-bold leading-snug">
                {copy.sketchTitle}
              </div>
              <p className="text-[11px] sm:text-xs aura-text-muted leading-relaxed">
                {copy.sketchHint}
              </p>
            </div>

            {sketchPreviewUrl ? (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/95 border border-slate-200">
                <img
                  src={sketchPreviewUrl}
                  alt={copy.sketchTitle}
                  id="floorplan-sketch-preview"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg object-cover border border-slate-200 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <p className="text-[11px] sm:text-xs font-semibold text-emerald-700 leading-snug">
                    {copy.sketchReadyBadge}
                  </p>
                  <button
                    type="button"
                    id="floorplan-remove-sketch"
                    onClick={handleRemoveSketch}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100 active:scale-95 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.sketchRemoveBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  id="floorplan-sketch-camera"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[44px] px-3 py-2 rounded-xl aura-btn-primary text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>{copy.sketchCameraBtn}</span>
                </button>
                <button
                  type="button"
                  id="floorplan-sketch-gallery"
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[44px] px-3 py-2 rounded-xl aura-btn-secondary text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 active:scale-[0.98] transition-all"
                >
                  <ImagePlus className="w-4 h-4 aura-accent-text shrink-0" />
                  <span>{copy.sketchGalleryBtn}</span>
                </button>
              </div>
            )}
          </div>

          {/* Subtle Divider */}
          <div className="flex items-center gap-2.5">
            <div className="flex-1 h-px bg-[var(--aura-border)]" />
            <span className="text-[11px] aura-text-muted font-medium">
              {copy.sketchOrDivider}
            </span>
            <div className="flex-1 h-px bg-[var(--aura-border)]" />
          </div>

          {/* Plot Dimensions */}
          <div className="space-y-2">
            <label
              htmlFor="floorplan-dimensions"
              className="block text-xs sm:text-sm font-bold"
            >
              {copy.dimensionsLabel}
            </label>
            <input
              id="floorplan-dimensions"
              type="text"
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              placeholder={copy.dimensionsPlaceholder}
              dir="auto"
              className="w-full h-11 px-3.5 rounded-xl aura-input text-sm focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {copy.quickSizes.map((sizePreset) => (
                <button
                  key={sizePreset}
                  type="button"
                  onClick={() => setDimensions(sizePreset)}
                  className="px-2.5 py-1 rounded-lg aura-btn-secondary text-[11px] font-medium hover:opacity-90 active:scale-95 transition-all"
                >
                  {sizePreset}
                </button>
              ))}
            </div>
          </div>

          {/* Required Rooms & Facilities */}
          <div className="space-y-2">
            <label
              htmlFor="floorplan-rooms"
              className="block text-xs sm:text-sm font-bold"
            >
              {copy.roomsLabel}
            </label>
            <textarea
              ref={roomsInputRef}
              id="floorplan-rooms"
              rows={3}
              value={rooms}
              onChange={(e) => setRooms(e.target.value)}
              placeholder={copy.roomsPlaceholder}
              dir="auto"
              className="w-full px-3.5 py-2.5 rounded-xl aura-input text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
            />
          </div>

          {/* Custom Layout & Positions (Optional) */}
          <div className="space-y-2">
            <label
              htmlFor="floorplan-custom-layout"
              className="block text-xs sm:text-sm font-bold"
            >
              {copy.customLayoutLabel}
            </label>
            <textarea
              id="floorplan-custom-layout"
              rows={2}
              value={customLayout}
              onChange={(e) => setCustomLayout(e.target.value)}
              placeholder={copy.customLayoutPlaceholder}
              dir="auto"
              className="w-full px-3.5 py-2.5 rounded-xl aura-input text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
            />
          </div>

          {/* Design Style Selector */}
          <div className="space-y-2">
            <span className="block text-xs sm:text-sm font-bold">
              {copy.styleLabel}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStyle("bw")}
                className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold text-start transition-all ${
                  style === "bw"
                    ? "aura-btn-primary border-transparent shadow-sm"
                    : "aura-btn-secondary"
                }`}
              >
                {copy.styleBw}
              </button>
              <button
                type="button"
                onClick={() => setStyle("modern")}
                className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold text-start transition-all ${
                  style === "modern"
                    ? "aura-btn-primary border-transparent shadow-sm"
                    : "aura-btn-secondary"
                }`}
              >
                {copy.styleModern}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs sm:text-sm text-rose-400 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Primary Draw CTA */}
          <button
            type="submit"
            disabled={isGenerating}
            className="w-full min-h-[52px] px-5 py-3 rounded-2xl aura-btn-primary text-sm sm:text-base font-bold flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-65"
          >
            {isGenerating ? (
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
                <span>{sketchBase64 ? copy.sketchGeneratingBtn : copy.generatingBtn}</span>
              </>
            ) : (
              <span>{copy.generateBtn}</span>
            )}
          </button>
        </form>
      </div>

      {/* Rendered Floor Plan Result + Interactive Zoom / Pan + Download / Edit + Engineering Advice */}
      {svgDataUrl && !isGenerating && (
        <div ref={resultSectionRef} className="space-y-4 animate-aura-enter">
          <div className="aura-card rounded-3xl p-4 sm:p-6 space-y-3.5">
            {/* Result Header + Zoom Controls Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="text-sm sm:text-base font-bold aura-accent-text">
                  {copy.resultTitle}
                </h2>
                <p className="text-[11px] aura-text-muted">{copy.zoomHint}</p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyZoom(zoom - ZOOM_STEP)}
                  disabled={zoom <= MIN_ZOOM}
                  aria-label={copy.zoomOut}
                  title={copy.zoomOut}
                  className="w-9 h-9 rounded-xl aura-btn-secondary flex items-center justify-center hover:opacity-90 active:scale-95 transition-all disabled:opacity-40"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>

                <span
                  aria-live="polite"
                  className="min-w-[50px] text-center text-xs font-bold tabular-nums px-1.5"
                >
                  {Math.round(zoom * 100)}%
                </span>

                <button
                  type="button"
                  onClick={() => applyZoom(zoom + ZOOM_STEP)}
                  disabled={zoom >= MAX_ZOOM}
                  aria-label={copy.zoomIn}
                  title={copy.zoomIn}
                  className="w-9 h-9 rounded-xl aura-btn-secondary flex items-center justify-center hover:opacity-90 active:scale-95 transition-all disabled:opacity-40"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>

                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={handleResetZoom}
                    aria-label={copy.resetZoom}
                    title={copy.resetZoom}
                    className="w-9 h-9 rounded-xl aura-btn-secondary flex items-center justify-center hover:opacity-90 active:scale-95 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5 aura-accent-text" />
                  </button>
                )}
              </div>
            </div>

            {/* Pure White Architectural Blueprint Frame with Pinch-to-Zoom & Drag Pan */}
            <div
              ref={viewportRef}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={stopMouseDrag}
              onMouseLeave={stopMouseDrag}
              onDoubleClick={() => applyZoom(zoom > 1 ? 1 : 1.75)}
              style={{ touchAction: zoom > 1 ? "none" : "pan-y pinch-zoom" }}
              className={`w-full bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-sm overflow-hidden select-none ${
                zoom > 1
                  ? isDragging
                    ? "cursor-grabbing"
                    : "cursor-grab"
                  : "cursor-zoom-in"
              }`}
            >
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: "center center",
                  transition: isDragging ? "none" : "transform 150ms ease-out",
                }}
                className="w-full flex items-center justify-center"
              >
                <img
                  src={svgDataUrl}
                  alt={copy.resultTitle}
                  draggable={false}
                  className="w-full h-auto max-h-[600px] object-contain mx-auto block pointer-events-none"
                />
              </div>
            </div>

            {/* Download Image + Edit Design Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => void handleDownloadAsImage()}
                className="min-h-[48px] px-4 py-2.5 rounded-xl aura-btn-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-60"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{copy.downloadBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleEditDesign}
                className="min-h-[48px] px-4 py-2.5 rounded-xl aura-btn-secondary text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all"
              >
                <Edit3 className="w-4 h-4 aura-accent-text shrink-0" />
                <span>{copy.editBtn}</span>
              </button>
            </div>
          </div>

          {advice && (
            <div className="aura-card rounded-3xl p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold aura-accent-text">
                <Lightbulb className="w-4 h-4 shrink-0" />
                <span>{copy.adviceTitle}</span>
              </div>
              <p dir="auto" className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap aura-text">
                {advice}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
