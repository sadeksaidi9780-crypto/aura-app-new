import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Download,
  Eraser,
  Globe2,
  Palette,
  PawPrint,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
} from "lucide-react";
import {
  ARABIC_ALPHABET_CARDS,
  LATIN_ALPHABET_CARDS,
  LetterItem,
} from "../data/alphabetData";
import { ANIMAL_CARDS, AnimalCardItem } from "../data/kidsData";
import { getTranslations } from "../i18n";
import { KidsLangId, PREMIUM_PRODUCTS } from "../types";
import {
  ANIMALS_TTS_STYLE,
  KIDS_LANG_BCP47,
  preloadKidsAnimalsDeck,
  resolveKidsLanguageKey,
} from "../utils/kidsPreload";
import { speakText, stopSpeaking, unlockAudioContext } from "../utils/voice";
import { LockedToolGate } from "./LockedToolGate";

interface KidsAnimalsCanvasScreenProps {
  hasAccess: boolean;
  selectedLanguage: string;
  onOpenPaywall: () => void;
}

const BRUSH_COLORS = [
  "#38BDF8", // Sky Blue
  "#A855F7", // Violet
  "#F43F5E", // Coral Pink
  "#FBBF24", // Sunny Yellow
  "#34D399", // Emerald
  "#FB923C", // Orange
  "#FFFFFF", // Pure White
  "#EC4899", // Magenta
];

const CANVAS_BG = "#0B1120";

const KIDS_LANGUAGES: Array<{
  id: KidsLangId;
  flag: string;
  label: string;
}> = [
  { id: "Arabic", flag: "🇸🇦", label: "العربية" },
  { id: "English", flag: "🇬🇧", label: "English" },
  { id: "French", flag: "🇫🇷", label: "Français" },
  { id: "Spanish", flag: "🇪🇸", label: "Español" },
  { id: "German", flag: "🇩🇪", label: "Deutsch" },
];

export const KidsAnimalsCanvasScreen: React.FC<KidsAnimalsCanvasScreenProps> = ({
  hasAccess,
  selectedLanguage,
  onOpenPaywall,
}) => {
  const t = getTranslations(selectedLanguage);

  const [zoneMode, setZoneMode] = useState<"letters" | "animals" | "canvas">("letters");
  const [activeLang, setActiveLang] = useState<KidsLangId>(() =>
    resolveKidsLanguageKey(selectedLanguage)
  );

  const [selectedAnimal, setSelectedAnimal] = useState<AnimalCardItem>(ANIMAL_CARDS[0]);
  const [selectedLetter, setSelectedLetter] = useState<LetterItem>(ARABIC_ALPHABET_CARDS[0]);
  const [alphabetSubMode, setAlphabetSubMode] = useState<"arabic" | "latin">("arabic");
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<string[]>([]);

  const [brushColor, setBrushColor] = useState(BRUSH_COLORS[0]);
  const [brushSize, setBrushSize] = useState<number>(8);
  const [isEraser, setIsEraser] = useState(false);
  const [canUndo, setCanUndo] = useState(false);

  // Sync active language if user changes global app language
  useEffect(() => {
    setActiveLang(resolveKidsLanguageKey(selectedLanguage));
  }, [selectedLanguage]);

  // Preload audio when active language changes
  useEffect(() => {
    if (!hasAccess) return;
    preloadKidsAnimalsDeck(activeLang);
  }, [hasAccess, activeLang]);

  // Init canvas when opening canvas tab
  useEffect(() => {
    if (!hasAccess || zoneMode !== "canvas") return;
    const canvas = canvasRef.current;
    if (canvas && (!historyRef.current || historyRef.current.length === 0)) {
      const container = canvas.parentElement;
      const width = container ? Math.min(container.clientWidth - 16, 800) : 600;
      const height = 400;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = CANVAS_BG;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        historyRef.current = [canvas.toDataURL()];
        setCanUndo(false);
      }
    }
  }, [hasAccess, zoneMode]);

  const handleAnimalTap = (animal: AnimalCardItem) => {
    unlockAudioContext();
    setSelectedAnimal(animal);
    const animalName = animal.names[activeLang] || animal.names.English;
    const animalFact = animal.facts[activeLang] || animal.facts.English;
    const spoken = `${animalName}. ${animalFact}`;

    speakText(spoken, {
      languageCode: KIDS_LANG_BCP47[activeLang],
      style: ANIMALS_TTS_STYLE,
      preferGeminiAudio: true,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleLetterTap = (letter: LetterItem) => {
    unlockAudioContext();
    setSelectedLetter(letter);
    const spoken = letter.spokenText[activeLang] || letter.spokenText.Arabic || letter.spokenText.English;

    speakText(spoken, {
      languageCode: KIDS_LANG_BCP47[activeLang],
      style: ANIMALS_TTS_STYLE,
      preferGeminiAudio: true,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = getCanvasPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = point;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(point.x, point.y, (isEraser ? brushSize * 2 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? CANVAS_BG : brushColor;
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !lastPointRef.current) return;

    const point = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(point.x, point.y);
    ctx.strokeStyle = isEraser ? CANVAS_BG : brushColor;
    ctx.lineWidth = isEraser ? brushSize * 2 : brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();

    lastPointRef.current = point;
  };

  const handlePointerEnd = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      historyRef.current = [...historyRef.current.slice(-14), canvas.toDataURL()];
      setCanUndo(historyRef.current.length > 1);
    }
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || historyRef.current.length <= 1) return;

    const nextHistory = historyRef.current.slice(0, -1);
    historyRef.current = nextHistory;
    setCanUndo(nextHistory.length > 1);

    const prevSnapshot = nextHistory[nextHistory.length - 1];
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = prevSnapshot;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [canvas.toDataURL()];
    setCanUndo(false);
  };

  const handleSaveDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `aura-kids-art-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  if (!hasAccess) {
    return (
      <LockedToolGate
        selectedLanguage={selectedLanguage}
        toolTitle={t.animals.title}
        toolDescription={t.animals.lockedDesc}
        imagePath={PREMIUM_PRODUCTS.animals.imagePath}
        onOpenPaywall={onOpenPaywall}
      />
    );
  }

  const currentAlphabetCards =
    alphabetSubMode === "arabic" ? ARABIC_ALPHABET_CARDS : LATIN_ALPHABET_CARDS;

  return (
    <div className="space-y-5 animate-aura-enter">
      {/* Top Header & Main 3 Modes: Letters / Animals / Canvas */}
      <div className="aura-glass rounded-3xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold aura-text font-display flex items-center gap-2">
            <span>تعليم الحروف والحيوانات</span>
            <Sparkles className="w-5 h-5 aura-accent-text" />
          </h1>
          <p className="text-xs aura-text-muted mt-0.5">
            استمع لنطق الحروف والكلمات بكل اللغات واستمتع بالرسم والتلوين
          </p>
        </div>

        {/* 3 Zone Tabs */}
        <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl aura-subcard flex-wrap">
          <button
            type="button"
            onClick={() => setZoneMode("letters")}
            className={`min-h-[42px] px-3.5 sm:px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
              zoneMode === "letters"
                ? "aura-btn-primary"
                : "aura-text-muted hover:opacity-80"
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>تعليم الحروف 🔤</span>
          </button>

          <button
            type="button"
            onClick={() => setZoneMode("animals")}
            className={`min-h-[42px] px-3.5 sm:px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
              zoneMode === "animals"
                ? "aura-btn-primary"
                : "aura-text-muted hover:opacity-80"
            }`}
          >
            <PawPrint className="w-4 h-4" />
            <span>الحيوانات 🦁</span>
          </button>

          <button
            type="button"
            onClick={() => setZoneMode("canvas")}
            className={`min-h-[42px] px-3.5 sm:px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
              zoneMode === "canvas"
                ? "aura-btn-primary"
                : "aura-text-muted hover:opacity-80"
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>لوحة الرسم 🎨</span>
          </button>
        </div>
      </div>

      {/* Language Switcher Bar for Audio Pronunciation (Arabic, English, French, Spanish, German) */}
      {zoneMode !== "canvas" && (
        <div className="aura-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 border border-[var(--aura-border-accent)]">
          <div className="flex items-center gap-2 text-xs font-semibold aura-text">
            <Globe2 className="w-4 h-4 aura-accent-text shrink-0" />
            <span>لغة النطق والصوت:</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {KIDS_LANGUAGES.map((lang) => {
              const isSelected = activeLang === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => {
                    setActiveLang(lang.id);
                    stopSpeaking();
                    setIsSpeaking(false);
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    isSelected
                      ? "aura-btn-primary shadow-md scale-105"
                      : "aura-subcard hover:border-[var(--aura-border-accent)] opacity-85 hover:opacity-100"
                  }`}
                >
                  <span>{lang.flag}</span>
                  <span>{lang.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MODE 1: Letters & Alphabet Learning */}
      {zoneMode === "letters" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Spotlight Letter Card */}
          <section
            className={`lg:col-span-4 aura-glass-elevated rounded-3xl p-6 text-center space-y-4 bg-gradient-to-br ${selectedLetter.colorClass}`}
          >
            <div className="text-7xl font-bold leading-none py-3 font-display aura-text">
              {selectedLetter.char}
            </div>

            <div className="text-4xl py-1" aria-hidden="true">
              {selectedLetter.exampleEmoji}
            </div>

            <h2 className="text-2xl font-bold aura-text font-display">
              {selectedLetter.exampleWord[activeLang] || selectedLetter.exampleWord.Arabic}
            </h2>

            <div className="rounded-2xl aura-subcard p-4 space-y-1.5 text-center">
              <p className="text-[11px] font-semibold aura-accent-text">
                النطق والتطبيق
              </p>
              <p className="text-sm aura-text leading-relaxed font-medium">
                {selectedLetter.spokenText[activeLang] || selectedLetter.spokenText.Arabic}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleLetterTap(selectedLetter)}
              className="w-full min-h-[48px] rounded-2xl aura-btn-primary font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all shadow-lg"
            >
              <Volume2 className="w-4 h-4" />
              <span>{isSpeaking ? "جارٍ النطق..." : "استمع لنطق الحرف"}</span>
            </button>
          </section>

          {/* Alphabet Grid */}
          <section className="lg:col-span-8 aura-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold aura-text-muted">
                اضغط على أي حرف للاستماع لنطقه الصحيح باللغة المختارة:
              </p>

              <div className="inline-flex items-center gap-1 p-0.5 rounded-xl aura-subcard text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAlphabetSubMode("arabic");
                    setSelectedLetter(ARABIC_ALPHABET_CARDS[0]);
                  }}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                    alphabetSubMode === "arabic"
                      ? "aura-btn-primary"
                      : "opacity-70 hover:opacity-100"
                  }`}
                >
                  الحروف العربية
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAlphabetSubMode("latin");
                    setSelectedLetter(LATIN_ALPHABET_CARDS[0]);
                  }}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                    alphabetSubMode === "latin"
                      ? "aura-btn-primary"
                      : "opacity-70 hover:opacity-100"
                  }`}
                >
                  ABC الإنجليزية
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-4 gap-3">
              {currentAlphabetCards.map((letter) => {
                const active = selectedLetter.id === letter.id;
                return (
                  <button
                    key={letter.id}
                    type="button"
                    onClick={() => handleLetterTap(letter)}
                    className={`min-h-[105px] p-3 rounded-2xl border bg-gradient-to-br ${letter.colorClass} flex flex-col items-center justify-center gap-1.5 transition-all hover:scale-[1.03] active:scale-95 ${
                      active
                        ? "ring-2 ring-[var(--aura-accent)] shadow-xl scale-105"
                        : "opacity-95 hover:opacity-100"
                    }`}
                  >
                    <span className="text-3xl font-bold font-display aura-text">
                      {letter.char}
                    </span>
                    <span className="text-xl" aria-hidden="true">
                      {letter.exampleEmoji}
                    </span>
                    <span className="text-xs font-semibold aura-text truncate max-w-full">
                      {letter.exampleWord[activeLang] || letter.exampleWord.Arabic}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* MODE 2: Animals Learning Cards */}
      {zoneMode === "animals" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Spotlight Animal Card */}
          <section
            className={`lg:col-span-4 aura-glass-elevated rounded-3xl p-6 text-center space-y-4 bg-gradient-to-br ${selectedAnimal.colorClass}`}
          >
            <div className="text-7xl leading-none py-2" aria-hidden="true">
              {selectedAnimal.emoji}
            </div>
            <h2 className="text-2xl font-bold aura-text font-display">
              {selectedAnimal.names[activeLang] || selectedAnimal.names.English}
            </h2>
            <div className="rounded-2xl aura-subcard p-4 space-y-1.5">
              <p className="text-[11px] font-semibold aura-accent-text">
                {t.animals.funFactLabel}
              </p>
              <p className="text-sm aura-text leading-relaxed">
                {selectedAnimal.facts[activeLang] || selectedAnimal.facts.English}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleAnimalTap(selectedAnimal)}
              className="w-full min-h-[48px] rounded-2xl aura-btn-primary font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all"
            >
              <Volume2 className="w-4 h-4" />
              <span>{isSpeaking ? "جارٍ النطق..." : t.animals.pronounceBtn}</span>
            </button>
          </section>

          {/* 12 Animal Cards Grid */}
          <section className="lg:col-span-8 aura-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <p className="text-xs font-medium aura-text-muted">{t.animals.tapToHear}</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {ANIMAL_CARDS.map((animal) => {
                const active = selectedAnimal.id === animal.id;
                return (
                  <button
                    key={animal.id}
                    type="button"
                    onClick={() => handleAnimalTap(animal)}
                    className={`min-h-[108px] p-3.5 rounded-2xl border bg-gradient-to-br ${animal.colorClass} flex flex-col items-center justify-center gap-2 transition-all hover:scale-[1.03] active:scale-95 ${
                      active
                        ? "ring-2 ring-[var(--aura-accent)] shadow-lg"
                        : "opacity-95 hover:opacity-100"
                    }`}
                  >
                    <span className="text-4xl leading-none" aria-hidden="true">
                      {animal.emoji}
                    </span>
                    <span className="text-sm font-semibold aura-text">
                      {animal.names[activeLang] || animal.names.English}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* MODE 3: Interactive Finger Drawing & Coloring Canvas */}
      {zoneMode === "canvas" && (
        <section className="aura-glass rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--aura-border)]">
            <p className="text-xs sm:text-sm aura-text-muted">{t.animals.canvasHint}</p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEraser((prev) => !prev)}
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  isEraser
                    ? "aura-accent-pill"
                    : "aura-btn-secondary hover:border-[var(--aura-border-accent)]"
                }`}
              >
                <Eraser className="w-4 h-4" />
                <span>{t.animals.eraserBtn}</span>
              </button>

              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                className="min-h-[42px] px-3.5 rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] text-xs font-medium flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
              >
                <Undo2 className="w-4 h-4" />
                <span>{t.animals.undoBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleClearCanvas}
                className="min-h-[42px] px-3.5 rounded-xl aura-btn-secondary hover:bg-rose-500/20 text-xs font-medium hover:text-rose-500 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>{t.animals.clearCanvasBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveDrawing}
                className="min-h-[42px] px-4 rounded-xl aura-btn-primary text-xs font-semibold flex items-center gap-1.5 hover:brightness-110 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>{t.animals.saveDrawingBtn}</span>
              </button>
            </div>
          </div>

          {/* Color Palette & Brush Size Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold aura-text-muted">
                {t.animals.brushColorLabel}:
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {BRUSH_COLORS.map((c) => {
                  const isCurrent = brushColor === c && !isEraser;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setBrushColor(c);
                        setIsEraser(false);
                      }}
                      style={{ backgroundColor: c }}
                      className={`w-7 h-7 rounded-full transition-transform hover:scale-110 focus:outline-none ${
                        isCurrent
                          ? "ring-2 ring-offset-2 ring-white scale-110 shadow-md"
                          : "opacity-85"
                      }`}
                      aria-label={`Color ${c}`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold aura-text-muted">
                {t.animals.brushSizeLabel}:
              </span>
              {[4, 8, 14, 22].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setBrushSize(sz)}
                  className={`w-8 h-8 rounded-xl aura-subcard flex items-center justify-center transition-all ${
                    brushSize === sz
                      ? "ring-2 ring-[var(--aura-accent)] aura-accent-text"
                      : "aura-text-muted"
                  }`}
                >
                  <span
                    style={{ width: Math.min(sz, 14), height: Math.min(sz, 14) }}
                    className="rounded-full bg-current"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Canvas Viewport */}
          <div className="w-full overflow-hidden rounded-2xl border border-[var(--aura-border)] bg-[#0B1120] shadow-inner flex justify-center touch-none">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              className="cursor-crosshair w-full max-w-[800px] h-[360px] sm:h-[420px]"
            />
          </div>
        </section>
      )}
    </div>
  );
};
