import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Globe, Palette, Scan, X } from "lucide-react";
import { findLanguageOption } from "../data/worldLanguages";
import { getTranslations } from "../i18n";
import { AppTab } from "../types";
import {
  StoredThemeSettings,
  THEME_PRESETS,
  ThemePresetDefinition,
} from "../utils/theme";
import { getThemeCopy } from "../utils/themeTranslations";
import { LanguagePickerModal } from "./LanguagePickerModal";
import { AuraLogo } from "./AuraLogo";
import { PWAInstallButton } from "./PWAInstallButton";

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  selectedLanguage: string;
  onChangeLanguage: (lang: string) => void;
  themeSettings: StoredThemeSettings;
  onSelectThemePreset: (preset: ThemePresetDefinition) => void;
  onOpenThemeCustomizer: () => void;
  isSmartLensOpen?: boolean;
  onOpenSmartLens: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  selectedLanguage,
  onChangeLanguage,
  themeSettings,
  onSelectThemePreset,
  onOpenThemeCustomizer,
  isSmartLensOpen = false,
  onOpenSmartLens,
}) => {
  const [isLangModalOpen, setIsLangModalOpen] = useState(false);
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(false);
  const headerWrapperRef = useRef<HTMLDivElement | null>(null);

  const t = getTranslations(selectedLanguage);
  const themeCopy = getThemeCopy(selectedLanguage);
  const currentLang = findLanguageOption(selectedLanguage);

  useEffect(() => {
    if (!isColorPickerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        headerWrapperRef.current &&
        !headerWrapperRef.current.contains(e.target as Node)
      ) {
        setIsColorPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isColorPickerOpen]);

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: "chat", label: t.tabs.chat },
    { id: "cv", label: t.tabs.cv },
    { id: "writer", label: t.tabs.writer },
    { id: "animals", label: t.tabs.animals },
    { id: "vault", label: t.tabs.vault },
  ];

  return (
    <>
      <div ref={headerWrapperRef} className="sticky top-0 z-30">
        <header className="h-14 aura-header-bar transition-colors duration-200">
          <div className="max-w-6xl mx-auto h-full px-2 sm:px-6 flex items-center justify-between gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => onSelectTab("chat")}
              className="flex items-center gap-1.5 sm:gap-2 text-sm sm:text-lg font-semibold tracking-tight aura-text font-display whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity select-none"
            >
              <AuraLogo className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
              <span>{t.brand}</span>
            </button>

            <nav className="hidden md:flex items-center gap-2.5 lg:gap-5 text-xs lg:text-sm font-medium">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 flex items-center gap-1.5 ${
                      isActive
                        ? "aura-accent-text border-[var(--aura-accent)]"
                        : "aura-text-muted border-transparent hover:opacity-90"
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={onOpenSmartLens}
              aria-label={t.topBar.smartLensLabel}
              aria-pressed={isSmartLensOpen}
              title={t.topBar.smartLensLabel}
              className={`h-8 sm:h-9 px-2 sm:px-3 rounded-full text-[11px] sm:text-sm font-semibold flex items-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shrink-0 max-w-[114px] sm:max-w-none ${
                isSmartLensOpen
                  ? "aura-btn-primary border border-transparent"
                  : "aura-btn-secondary hover:opacity-90"
              }`}
            >
              <Scan className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">{t.topBar.smartLensLabel}</span>
            </button>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <PWAInstallButton selectedLanguage={selectedLanguage} />

              <button
                type="button"
                onClick={() => setIsColorPickerOpen((prev) => !prev)}
                aria-label={t.topBar.chatColorsLabel}
                aria-expanded={isColorPickerOpen}
                title={t.topBar.fullScreenThemeTitle}
                className={`h-8 sm:h-9 px-2 sm:px-3 rounded-full text-[11px] sm:text-sm font-semibold flex items-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shrink-0 max-w-[114px] sm:max-w-none ${
                  isColorPickerOpen
                    ? "aura-btn-primary border border-transparent"
                    : "aura-btn-secondary hover:opacity-90"
                }`}
              >
                <Palette className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="truncate">{t.topBar.chatColorsLabel}</span>
                {isColorPickerOpen ? (
                  <ChevronUp className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                ) : (
                  <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsLangModalOpen(true)}
                aria-label={t.topBar.languageLabel}
                title="جميع لغات العالم"
                className="h-8 sm:h-9 px-2 sm:px-3 rounded-full aura-input text-[11px] sm:text-sm font-medium flex items-center gap-1 sm:gap-1.5 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 max-w-[82px] sm:max-w-[180px]"
              >
                <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 aura-accent-text shrink-0" />
                <span className="truncate">{currentLang.nativeLabel}</span>
                <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 aura-text-muted shrink-0" />
              </button>
            </div>
          </div>
        </header>

        {isColorPickerOpen && (
          <div
            style={{
              backgroundColor: "var(--aura-surface)",
              borderColor: "var(--aura-border)",
              color: "var(--aura-text)",
              boxShadow: "var(--aura-shadow-card)",
            }}
            className="absolute inset-x-0 top-14 border-b z-40 animate-aura-enter transition-colors duration-200 max-h-[80vh] overflow-y-auto"
          >
            <div className="max-w-6xl mx-auto p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Palette className="w-4 h-4 aura-accent-text shrink-0" />
                  <span>{t.topBar.fullScreenThemeTitle}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsColorPickerOpen(false);
                      onOpenThemeCustomizer();
                    }}
                    className="px-2.5 py-1.5 rounded-lg aura-btn-secondary text-[11px] font-medium hover:opacity-90"
                  >
                    تخصيص متقدم
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsColorPickerOpen(false)}
                    aria-label="إغلاق"
                    className="w-7 h-7 rounded-lg aura-btn-secondary flex items-center justify-center hover:opacity-90"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {THEME_PRESETS.map((preset) => {
                  const isSelected = themeSettings.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onSelectThemePreset(preset);
                        setIsColorPickerOpen(false);
                      }}
                      style={{
                        backgroundColor: preset.colors.bg,
                        color: preset.colors.text,
                        borderColor: isSelected
                          ? preset.colors.accent
                          : "var(--aura-border)",
                      }}
                      className={`min-h-[48px] px-3 py-2.5 rounded-2xl border flex items-center justify-between gap-2 transition-all ${
                        isSelected
                          ? "ring-2 ring-[var(--aura-accent)]"
                          : "hover:opacity-90"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-5 h-5 rounded-full border border-current/25 shrink-0"
                          style={{ backgroundColor: preset.colors.accent }}
                        />
                        <span className="text-xs sm:text-sm font-semibold truncate">
                          {themeCopy.presets[preset.id]}
                        </span>
                      </div>
                      {isSelected && (
                        <Check
                          className="w-4 h-4 shrink-0"
                          style={{ color: preset.colors.accent }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      <LanguagePickerModal
        isOpen={isLangModalOpen}
        onClose={() => setIsLangModalOpen(false)}
        selectedLanguage={selectedLanguage}
        onSelectLanguage={onChangeLanguage}
      />
    </>
  );
};
