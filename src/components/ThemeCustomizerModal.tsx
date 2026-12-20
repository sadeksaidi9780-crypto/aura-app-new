import React from "react";
import { Check, Palette, RotateCcw, ShieldCheck, X } from "lucide-react";
import { getTranslations } from "../i18n";
import {
  StoredThemeSettings,
  THEME_PRESETS,
  ThemeColors,
  ThemePresetDefinition,
} from "../utils/theme";
import { getThemeCopy } from "../utils/themeTranslations";

interface ThemeCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedLanguage: string;
  themeSettings: StoredThemeSettings;
  wasContrastAdjusted: boolean;
  onSelectPreset: (preset: ThemePresetDefinition) => void;
  onChangeColor: (key: keyof ThemeColors, value: string) => void;
  onResetDefault: () => void;
}

export const ThemeCustomizerModal: React.FC<ThemeCustomizerModalProps> = ({
  isOpen,
  onClose,
  selectedLanguage,
  themeSettings,
  wasContrastAdjusted,
  onSelectPreset,
  onChangeColor,
  onResetDefault,
}) => {
  if (!isOpen) return null;

  const t = getTranslations(selectedLanguage);
  const copy = getThemeCopy(selectedLanguage);

  const colorRows: Array<{ key: keyof ThemeColors; label: string }> = [
    { key: "bg", label: copy.fields.bg },
    { key: "surface", label: copy.fields.surface },
    { key: "accent", label: copy.fields.accent },
    { key: "text", label: copy.fields.text },
  ];

  return (
    <div
      dir={t.isRtl ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-customizer-title"
    >
      <div className="aura-glass-elevated w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl overflow-hidden animate-aura-enter max-h-[90vh] flex flex-col">
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-slate-500/50" />
        </div>

        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--aura-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl aura-accent-pill flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="theme-customizer-title"
                className="text-lg font-semibold aura-text font-display truncate"
              >
                {copy.modalTitle}
              </h2>
              <p className="text-xs aura-text-muted truncate">{copy.modalSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="min-w-[44px] min-h-[44px] rounded-xl aura-btn-secondary flex items-center justify-center hover:opacity-85 transition-opacity shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto">
          {/* One-Tap Presets */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold aura-text-muted">
              {copy.presetsHeading}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {THEME_PRESETS.map((preset) => {
                const isSelected = themeSettings.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset)}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-2xl border text-start flex items-center justify-between gap-3 transition-all ${
                      isSelected
                        ? "border-[var(--aura-accent)] bg-[var(--aura-accent-soft)]"
                        : "aura-subcard hover:opacity-90"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="flex items-center -space-x-1.5 shrink-0"
                        dir="ltr"
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-white/25"
                          style={{ backgroundColor: preset.colors.bg }}
                        />
                        <span
                          className="w-5 h-5 rounded-full border border-white/25"
                          style={{ backgroundColor: preset.colors.surface }}
                        />
                        <span
                          className="w-5 h-5 rounded-full border border-white/25"
                          style={{ backgroundColor: preset.colors.accent }}
                        />
                      </span>
                      <span className="text-xs sm:text-sm font-medium aura-text truncate">
                        {copy.presets[preset.id]}
                      </span>
                    </div>

                    {isSelected && (
                      <Check className="w-4 h-4 aura-accent-text shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Pickers */}
          <div className="space-y-3">
            <p className="text-xs font-semibold aura-text-muted">
              {copy.customHeading}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {colorRows.map((row) => {
                const hexVal = themeSettings.colors[row.key];
                const inputId = `aura-color-${row.key}`;
                return (
                  <label
                    key={row.key}
                    htmlFor={inputId}
                    className="aura-subcard rounded-2xl p-3 flex items-center justify-between gap-3 cursor-pointer hover:opacity-95 transition-opacity"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-medium aura-text truncate">
                        {row.label}
                      </p>
                      <p
                        dir="ltr"
                        className="text-[11px] aura-text-muted font-mono tabular-nums uppercase mt-0.5"
                      >
                        {hexVal}
                      </p>
                    </div>

                    <input
                      id={inputId}
                      type="color"
                      value={hexVal}
                      onChange={(e) => onChangeColor(row.key, e.target.value)}
                      className="w-11 h-11 rounded-xl border border-[var(--aura-border)] bg-transparent cursor-pointer shrink-0 p-0.5"
                    />
                  </label>
                );
              })}
            </div>

            {wasContrastAdjusted && (
              <div className="flex items-center gap-2 rounded-xl aura-accent-pill px-3.5 py-2.5 text-xs">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{copy.autoContrastNote}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 border-t border-[var(--aura-border)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onResetDefault}
            className="min-h-[44px] px-4 rounded-xl aura-btn-secondary text-xs sm:text-sm font-medium flex items-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{copy.resetBtn}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl aura-btn-primary text-xs sm:text-sm font-semibold hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap"
          >
            {copy.doneBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
