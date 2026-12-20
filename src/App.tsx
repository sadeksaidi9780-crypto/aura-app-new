/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import { BottomNav } from "./components/BottomNav";
import { ChatFriendScreen } from "./components/ChatFriendScreen";
import { CvBuilderScreen } from "./components/CvBuilderScreen";
import { KidsAnimalsCanvasScreen } from "./components/KidsAnimalsCanvasScreen";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { StartupAdSplash } from "./components/StartupAdSplash";
import { SecretVaultScreen } from "./components/SecretVaultScreen";
import { SmartWriterScreen } from "./components/SmartWriterScreen";
import { ThemeCustomizerModal } from "./components/ThemeCustomizerModal";
import { TopBar } from "./components/TopBar";
import { getTranslations } from "./i18n";
import { AppTab } from "./types";
import {
  preloadKidsAnimalsDeck,
  resolveKidsLanguageKey,
} from "./utils/kidsPreload";
import {
  DEFAULT_THEME_SETTINGS,
  StoredThemeSettings,
  ThemeColors,
  ThemePresetDefinition,
  applyThemeToDocument,
  getRelativeLuminance,
  loadStoredTheme,
  saveStoredTheme,
} from "./utils/theme";

const STORAGE_LANG_KEY = "aura_selected_language_v1";

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("chat");
  const [selectedLanguage, setSelectedLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_LANG_KEY) || "auto";
    } catch {
      return "auto";
    }
  });

  const [themeSettings, setThemeSettings] = useState<StoredThemeSettings>(() =>
    loadStoredTheme()
  );
  const [wasContrastAdjusted, setWasContrastAdjusted] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [showStartupAd, setShowStartupAd] = useState(true);

  const t = getTranslations(selectedLanguage);

  useEffect(() => {
    const result = applyThemeToDocument(themeSettings.colors);
    setWasContrastAdjusted(result.wasContrastAdjusted);
    saveStoredTheme(themeSettings);
  }, [themeSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, selectedLanguage);
    } catch {
      // ignore
    }
    document.documentElement.dir = t.isRtl ? "rtl" : "ltr";
    document.documentElement.lang = t.langCode.split("-")[0] || "en";
  }, [selectedLanguage, t.isRtl, t.langCode]);

  // Preload Arabic, French, or Spanish audio for Kids & Animals
  useEffect(() => {
    const langKey = resolveKidsLanguageKey(selectedLanguage);
    if (langKey === "English") return;
    preloadKidsAnimalsDeck(langKey);
  }, [selectedLanguage]);

  const handleSelectPreset = (preset: ThemePresetDefinition) => {
    setThemeSettings({
      presetId: preset.id,
      colors: { ...preset.colors },
    });
  };

  const handleChangeColor = (key: keyof ThemeColors, value: string) => {
    setThemeSettings((prev) => ({
      presetId: "custom",
      colors: {
        ...prev.colors,
        [key]: value,
      },
    }));
  };

  const handleResetTheme = () => {
    setThemeSettings({
      presetId: DEFAULT_THEME_SETTINGS.presetId,
      colors: { ...DEFAULT_THEME_SETTINGS.colors },
    });
  };

  const isLightTheme = getRelativeLuminance(themeSettings.colors.bg) > 0.42;

  const isChatTab = activeTab === "chat";

  return (
    <div
      dir={t.isRtl ? "rtl" : "ltr"}
      className={`${
        isChatTab ? "h-[100dvh] flex flex-col overflow-hidden" : "min-h-screen"
      } aura-app-bg relative overflow-x-hidden transition-colors duration-200`}
    >
      {!isLightTheme && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div
            className="absolute -top-40 -left-32 w-[480px] h-[480px] rounded-full blur-[140px] opacity-15"
            style={{ backgroundColor: "var(--aura-accent)" }}
          />
          <div
            className="absolute top-1/3 -right-32 w-[460px] h-[460px] rounded-full blur-[150px] opacity-10"
            style={{ backgroundColor: "var(--aura-accent-2)" }}
          />
        </div>
      )}

      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedLanguage={selectedLanguage}
        onChangeLanguage={setSelectedLanguage}
        themeSettings={themeSettings}
        onSelectThemePreset={handleSelectPreset}
        onOpenThemeCustomizer={() => setIsThemeModalOpen(true)}
      />

      <main
        className={`relative z-10 w-full mx-auto ${
          isChatTab
            ? "flex-1 min-h-0 flex flex-col max-w-5xl px-2 sm:px-6 pt-2 pb-[4.5rem]"
            : "max-w-6xl px-4 sm:px-6 pt-5 pb-24"
        }`}
      >
        {activeTab === "chat" && (
          <ChatFriendScreen selectedLanguage={selectedLanguage} />
        )}

        {activeTab === "cv" && (
          <CvBuilderScreen
            hasAccess={true}
            selectedLanguage={selectedLanguage}
            onOpenPaywall={() => {}}
          />
        )}

        {activeTab === "writer" && (
          <SmartWriterScreen
            hasAccess={true}
            selectedLanguage={selectedLanguage}
            onOpenPaywall={() => {}}
          />
        )}

        {activeTab === "animals" && (
          <KidsAnimalsCanvasScreen
            hasAccess={true}
            selectedLanguage={selectedLanguage}
            onOpenPaywall={() => {}}
          />
        )}

        {activeTab === "vault" && (
          <SecretVaultScreen
            hasAccess={true}
            selectedLanguage={selectedLanguage}
            onOpenPaywall={() => {}}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedLanguage={selectedLanguage}
      />

      <StartupAdSplash
        isOpen={showStartupAd}
        onFinish={() => setShowStartupAd(false)}
        selectedLanguage={selectedLanguage}
      />

      <ThemeCustomizerModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        selectedLanguage={selectedLanguage}
        themeSettings={themeSettings}
        wasContrastAdjusted={wasContrastAdjusted}
        onSelectPreset={handleSelectPreset}
        onChangeColor={handleChangeColor}
        onResetDefault={handleResetTheme}
      />

      <OfflineIndicator selectedLanguage={selectedLanguage} />
    </div>
  );
}
