import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Camera,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Footprints,
  Heart,
  ImagePlus,
  ListChecks,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import {
  getRecipeChefCopy,
  resolveRecipeChefLangCode,
} from "../utils/recipeChefTranslations";

interface RecipeChefScreenProps {
  selectedLanguage: string;
}

export interface RecipeData {
  id: string;
  dishName: string;
  cuisine: string;
  prepTime: string;
  cookTime: string;
  servings: number;
  identifiedFromPhoto?: boolean;
  ingredients: string[];
  steps: string[];
  chefTip: string;
  savedAt?: string;
}

const SAVED_RECIPES_KEY = "aura_saved_recipes_v1";

function loadSavedRecipes(): RecipeData[] {
  try {
    const raw = localStorage.getItem(SAVED_RECIPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSavedRecipes(list: RecipeData[]) {
  try {
    localStorage.setItem(SAVED_RECIPES_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export const RecipeChefScreen: React.FC<RecipeChefScreenProps> = ({
  selectedLanguage,
}) => {
  const copy = getRecipeChefCopy(selectedLanguage);
  const lang2 = resolveRecipeChefLangCode(selectedLanguage);
  const isRtl = ["ar", "ur", "fa", "he", "ps", "ku"].includes(lang2);

  const [query, setQuery] = useState("");
  const [servings, setServings] = useState(4);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [photoBase64, setPhotoBase64] = useState("");
  const [photoMimeType, setPhotoMimeType] = useState("image/jpeg");

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<RecipeData | null>(null);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [isStepMode, setIsStepMode] = useState(false);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  const [savedRecipes, setSavedRecipes] = useState<RecipeData[]>(() => loadSavedRecipes());
  const [showSavedBook, setShowSavedBook] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    persistSavedRecipes(savedRecipes);
  }, [savedRecipes]);

  const readAndResizePhoto = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setErrorMsg(copy.photoInvalidError);
      return;
    }
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxSide = 1024;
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
          setPhotoPreviewUrl(rawDataUrl);
          setPhotoMimeType(file.type || "image/jpeg");
          setPhotoBase64(rawDataUrl.split(",")[1] || "");
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.85);
        setPhotoPreviewUrl(compressed);
        setPhotoMimeType("image/jpeg");
        setPhotoBase64(compressed.split(",")[1] || "");
      };
      img.onerror = () => {
        setPhotoPreviewUrl(rawDataUrl);
        setPhotoMimeType(file.type || "image/jpeg");
        setPhotoBase64(rawDataUrl.split(",")[1] || "");
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) readAndResizePhoto(file);
  };

  const handleRemovePhoto = () => {
    setPhotoPreviewUrl("");
    setPhotoBase64("");
    setPhotoMimeType("image/jpeg");
    setErrorMsg(null);
  };

  const handleGenerate = async (e?: React.FormEvent, dishOverride?: string) => {
    if (e) e.preventDefault();
    const effectiveQuery = (dishOverride ?? query).trim();
    const hasPhoto = Boolean(photoBase64);

    if (!hasPhoto && !effectiveQuery) {
      setErrorMsg(copy.emptyError);
      return;
    }

    if (dishOverride !== undefined) {
      setQuery(dishOverride);
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setShowSavedBook(false);

    try {
      const response = await fetch("/api/recipe-chef", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: effectiveQuery,
          servings,
          targetLanguage: selectedLanguage,
          language: selectedLanguage,
          ...(hasPhoto
            ? {
                dishImage: {
                  mimeType: photoMimeType,
                  base64: photoBase64,
                },
              }
            : {}),
        }),
      });
      const data = (await response.json()) as Partial<RecipeData> & { error?: string };
      if (!response.ok || !data.dishName || !Array.isArray(data.ingredients)) {
        throw new Error(data.error || copy.generateError);
      }

      const newRecipe: RecipeData = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        dishName: String(data.dishName).trim(),
        cuisine: String(data.cuisine || "").trim(),
        prepTime: String(data.prepTime || "").trim(),
        cookTime: String(data.cookTime || "").trim(),
        servings: Number(data.servings) || servings,
        identifiedFromPhoto: Boolean(data.identifiedFromPhoto || hasPhoto),
        ingredients: (data.ingredients || []).map((i) => String(i).trim()).filter(Boolean),
        steps: (data.steps || []).map((s) => String(s).trim()).filter(Boolean),
        chefTip: String(data.chefTip || "").trim(),
      };
      setRecipe(newRecipe);
      setCheckedIngredients({});
      setCurrentStepIdx(0);
      setIsStepMode(false);
      window.setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      setErrorMsg(err instanceof Error && err.message ? err.message : copy.generateError);
    } finally {
      setIsGenerating(false);
    }
  };

  const isCurrentSaved = Boolean(
    recipe &&
      savedRecipes.some(
        (r) => r.id === recipe.id || (r.dishName === recipe.dishName && r.servings === recipe.servings)
      )
  );

  const handleToggleSave = () => {
    if (!recipe) return;
    if (isCurrentSaved) {
      setSavedRecipes((prev) =>
        prev.filter(
          (r) => !(r.id === recipe.id || (r.dishName === recipe.dishName && r.servings === recipe.servings))
        )
      );
    } else {
      setSavedRecipes((prev) => [
        { ...recipe, savedAt: new Date().toISOString() },
        ...prev,
      ]);
    }
  };

  const handleOpenSavedRecipe = (saved: RecipeData) => {
    setRecipe(saved);
    setCheckedIngredients({});
    setCurrentStepIdx(0);
    setIsStepMode(false);
    setShowSavedBook(false);
    window.setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  const handleDeleteSaved = (id: string) => {
    setSavedRecipes((prev) => prev.filter((r) => r.id !== id));
  };

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const checkedCount = Object.values(checkedIngredients).filter(Boolean).length;
  const totalSteps = recipe?.steps.length || 0;
  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="max-w-4xl mx-auto space-y-5">
      {/* Header + Photo Upload + Search Card */}
      <div className="aura-card rounded-3xl p-4 sm:p-6 space-y-5 animate-aura-enter">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--aura-border)]">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl aura-btn-primary flex items-center justify-center shrink-0">
              <ChefHat className="w-5 h-5" />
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
            id="chef-saved-book-btn"
            onClick={() => setShowSavedBook((prev) => !prev)}
            className={`self-start sm:self-center px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
              showSavedBook ? "aura-btn-primary" : "aura-btn-secondary hover:opacity-90"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 shrink-0" />
            <span>
              {copy.savedBookBtn} ({savedRecipes.length})
            </span>
          </button>
        </div>

        {/* Saved Recipes Book Drawer */}
        {showSavedBook && (
          <div
            id="chef-saved-book-panel"
            className="rounded-2xl border border-[var(--aura-border)] bg-[var(--aura-surface-2,rgba(148,163,184,0.06))] p-3.5 sm:p-4 space-y-3 animate-aura-enter"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{copy.savedBookTitle}</span>
              </h2>
            </div>

            {savedRecipes.length === 0 ? (
              <p className="text-xs aura-text-muted leading-relaxed py-2">
                {copy.savedBookEmpty}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {savedRecipes.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--aura-border)] bg-[var(--aura-surface)] p-3 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenSavedRecipe(item)}
                      className="flex-1 min-w-0 text-start space-y-0.5 hover:opacity-80 transition-opacity"
                    >
                      <div className="text-xs sm:text-sm font-bold truncate">
                        {item.dishName}
                      </div>
                      <div className="text-[11px] aura-text-muted truncate">
                        {[item.cuisine, `${item.servings} ${copy.personsUnit}`]
                          .filter(Boolean)
                          .join(" • ")}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(item.id)}
                      aria-label={copy.deleteSavedBtn}
                      title={copy.deleteSavedBtn}
                      className="w-8 h-8 rounded-lg text-rose-500 hover:bg-rose-500/10 flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <form onSubmit={(e) => void handleGenerate(e)} className="space-y-4">
          {/* TikTok / YouTube Screenshot Upload Card */}
          <div className="rounded-2xl border-2 border-dashed border-[var(--aura-border)] bg-[var(--aura-surface-2,rgba(148,163,184,0.06))] p-3.5 sm:p-4 space-y-3">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
              aria-hidden="true"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
              aria-hidden="true"
            />

            <div className="space-y-1">
              <div className="text-xs sm:text-sm font-bold leading-snug">
                {copy.photoTitle}
              </div>
              <p className="text-[11px] sm:text-xs aura-text-muted leading-relaxed">
                {copy.photoHint}
              </p>
            </div>

            {photoPreviewUrl ? (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/95 border border-slate-200">
                <img
                  src={photoPreviewUrl}
                  alt={copy.photoTitle}
                  id="chef-photo-preview"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg object-cover border border-slate-200 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <p className="text-[11px] sm:text-xs font-semibold text-emerald-700 leading-snug">
                    {copy.photoReadyBadge}
                  </p>
                  <button
                    type="button"
                    id="chef-remove-photo"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100 active:scale-95 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.photoRemoveBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  id="chef-photo-camera"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[44px] px-3 py-2 rounded-xl aura-btn-primary text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>{copy.photoCameraBtn}</span>
                </button>
                <button
                  type="button"
                  id="chef-photo-gallery"
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[44px] px-3 py-2 rounded-xl aura-btn-secondary text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 active:scale-[0.98] transition-all"
                >
                  <ImagePlus className="w-4 h-4 aura-accent-text shrink-0" />
                  <span>{copy.photoGalleryBtn}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex-1 h-px bg-[var(--aura-border)]" />
            <span className="text-[11px] aura-text-muted font-medium">
              {copy.photoOrDivider}
            </span>
            <div className="flex-1 h-px bg-[var(--aura-border)]" />
          </div>

          {/* Dish Name Input */}
          <div className="space-y-2">
            <label htmlFor="chef-dish-input" className="block text-xs sm:text-sm font-bold">
              {copy.dishLabel}
            </label>
            <input
              id="chef-dish-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.dishPlaceholder}
              dir="auto"
              className="w-full h-11 px-3.5 rounded-xl aura-input text-sm focus:outline-none focus:ring-2 focus:ring-[var(--aura-accent)]"
            />
            <div className="space-y-1.5 pt-0.5">
              <span className="text-[11px] aura-text-muted block">
                {copy.quickDishesLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {copy.quickDishes.map((dish) => (
                  <button
                    key={dish}
                    type="button"
                    onClick={() => void handleGenerate(undefined, dish)}
                    className="px-2.5 py-1 rounded-lg aura-btn-secondary text-[11px] font-medium hover:opacity-90 active:scale-95 transition-all"
                  >
                    {dish}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Servings Picker */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
              <Users className="w-4 h-4 aura-accent-text shrink-0" />
              <span>{copy.servingsLabel}</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1">
                {[2, 4, 6, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setServings(n)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                      servings === n ? "aura-btn-primary" : "aura-btn-secondary hover:opacity-90"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 aura-input rounded-xl px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  className="w-8 h-8 rounded-lg aura-btn-secondary flex items-center justify-center active:scale-95"
                  aria-label="-"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[58px] text-center text-xs sm:text-sm font-bold tabular-nums">
                  {servings} {copy.personsUnit}
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.min(20, s + 1))}
                  className="w-8 h-8 rounded-lg aura-btn-secondary flex items-center justify-center active:scale-95"
                  aria-label="+"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs sm:text-sm text-rose-400 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Primary CTA */}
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
                <span>{photoBase64 ? copy.photoGeneratingBtn : copy.generatingBtn}</span>
              </>
            ) : (
              <span>{copy.generateBtn}</span>
            )}
          </button>
        </form>
      </div>

      {/* Recipe Result Card */}
      {recipe && !isGenerating && (
        <div ref={resultRef} className="space-y-4 animate-aura-enter">
          {/* Recipe Header + Actions */}
          <div className="aura-card rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {recipe.identifiedFromPhoto && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 text-[11px] font-bold">
                      <Sparkles className="w-3 h-3" />
                      <span>{copy.identifiedBadge}</span>
                    </span>
                  )}
                  {recipe.cuisine && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg aura-btn-secondary text-[11px] font-semibold">
                      <UtensilsCrossed className="w-3 h-3 aura-accent-text" />
                      <span>{recipe.cuisine}</span>
                    </span>
                  )}
                </div>

                <h2
                  id="chef-recipe-title"
                  className="text-xl sm:text-2xl font-bold font-display leading-tight"
                >
                  {recipe.dishName}
                </h2>

                <div className="flex flex-wrap items-center gap-3 text-xs aura-text-muted font-medium">
                  {recipe.prepTime && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 aura-accent-text" />
                      <span>
                        {copy.prepTimeLabel}: {recipe.prepTime}
                      </span>
                    </span>
                  )}
                  {recipe.cookTime && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 aura-accent-text" />
                      <span>
                        {copy.cookTimeLabel}: {recipe.cookTime}
                      </span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 aura-accent-text" />
                    <span>
                      {recipe.servings} {copy.personsUnit}
                    </span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                id="chef-save-recipe-btn"
                onClick={handleToggleSave}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all shrink-0 ${
                  isCurrentSaved
                    ? "bg-rose-500 text-white shadow-sm"
                    : "aura-btn-secondary hover:opacity-90"
                }`}
              >
                <Heart
                  className={`w-4 h-4 shrink-0 ${isCurrentSaved ? "fill-current" : "text-rose-500"}`}
                />
                <span>{isCurrentSaved ? copy.savedRecipeBtn : copy.saveRecipeBtn}</span>
              </button>
            </div>

            {/* Interactive View Switcher */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--aura-border)]">
              <button
                type="button"
                id="chef-full-view-btn"
                onClick={() => setIsStepMode(false)}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
                  !isStepMode ? "aura-btn-primary" : "aura-btn-secondary hover:opacity-90"
                }`}
              >
                <ListChecks className="w-4 h-4 shrink-0" />
                <span>{copy.fullViewModeBtn}</span>
              </button>
              <button
                type="button"
                id="chef-step-mode-btn"
                onClick={() => setIsStepMode(true)}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
                  isStepMode ? "aura-btn-primary" : "aura-btn-secondary hover:opacity-90"
                }`}
              >
                <Footprints className="w-4 h-4 shrink-0" />
                <span>{copy.stepByStepModeBtn}</span>
              </button>
            </div>
          </div>

          {/* Interactive Ingredients Checklist */}
          <div className="aura-card rounded-3xl p-4 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold flex items-center gap-2 aura-accent-text">
                <ListChecks className="w-4 h-4 shrink-0" />
                <span>{copy.ingredientsTitle}</span>
              </h3>
              <span className="text-xs font-bold aura-text-muted tabular-nums">
                {checkedCount} / {recipe.ingredients.length} {copy.ingredientsReady}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {recipe.ingredients.map((item, idx) => {
                const isChecked = Boolean(checkedIngredients[idx]);
                return (
                  <label
                    key={`${idx}-${item}`}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all select-none ${
                      isChecked
                        ? "border-emerald-500/40 bg-emerald-500/10 opacity-75"
                        : "border-[var(--aura-border)] bg-[var(--aura-surface-2,rgba(148,163,184,0.04))] hover:opacity-90"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleIngredient(idx)}
                      className="sr-only"
                    />
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        isChecked
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "border-[var(--aura-border)] bg-[var(--aura-surface)]"
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                    <span
                      className={`text-xs sm:text-sm leading-relaxed ${
                        isChecked ? "line-through aura-text-muted" : "aura-text font-medium"
                      }`}
                    >
                      {item}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Steps: Full List OR Big One-Step-At-A-Time Cooking Mode */}
          {isStepMode ? (
            <div
              id="chef-step-mode-card"
              className="aura-card rounded-3xl p-5 sm:p-8 space-y-6 animate-aura-enter"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold aura-accent-text tabular-nums">
                  {copy.stepCounterLabel} {currentStepIdx + 1} / {totalSteps}
                </span>
                <div className="flex-1 max-w-[200px] h-2 rounded-full bg-[var(--aura-border)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${totalSteps ? ((currentStepIdx + 1) / totalSteps) * 100 : 0}%`,
                      backgroundColor: "var(--aura-accent)",
                    }}
                  />
                </div>
              </div>

              <div className="min-h-[140px] flex items-center justify-center text-center py-4 px-2">
                <p
                  id="chef-active-step-text"
                  className="text-lg sm:text-2xl font-bold leading-relaxed max-w-2xl"
                >
                  {recipe.steps[currentStepIdx]}
                </p>
              </div>

              {currentStepIdx === totalSteps - 1 && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-emerald-500">
                  {copy.doneCookingBadge}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  id="chef-prev-step-btn"
                  disabled={currentStepIdx <= 0}
                  onClick={() => setCurrentStepIdx((i) => Math.max(0, i - 1))}
                  className="min-h-[50px] px-4 rounded-2xl aura-btn-secondary text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-all"
                >
                  <PrevIcon className="w-4 h-4 shrink-0" />
                  <span>{copy.prevStepBtn}</span>
                </button>
                <button
                  type="button"
                  id="chef-next-step-btn"
                  disabled={currentStepIdx >= totalSteps - 1}
                  onClick={() => setCurrentStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
                  className="min-h-[50px] px-4 rounded-2xl aura-btn-primary text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-all"
                >
                  <span>{copy.nextStepBtn}</span>
                  <NextIcon className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          ) : (
            <div className="aura-card rounded-3xl p-4 sm:p-6 space-y-3.5">
              <h3 className="text-sm sm:text-base font-bold flex items-center gap-2 aura-accent-text">
                <Footprints className="w-4 h-4 shrink-0" />
                <span>{copy.stepsTitle}</span>
              </h3>
              <ol className="space-y-3">
                {recipe.steps.map((step, idx) => (
                  <li
                    key={`${idx}-${step.slice(0, 12)}`}
                    className="flex items-start gap-3 p-3 rounded-2xl border border-[var(--aura-border)] bg-[var(--aura-surface-2,rgba(148,163,184,0.04))]"
                  >
                    <span className="w-7 h-7 rounded-xl aura-btn-primary text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-xs sm:text-sm leading-relaxed flex-1">{step}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Chef Secret Tip */}
          {recipe.chefTip && (
            <div className="aura-card rounded-3xl p-4 sm:p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold aura-accent-text">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{copy.chefTipTitle}</span>
              </div>
              <p dir="auto" className="text-xs sm:text-sm leading-relaxed aura-text">{recipe.chefTip}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
