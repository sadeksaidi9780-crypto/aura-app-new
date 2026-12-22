/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import { BottomNav } from "./components/BottomNav";
import { ChatFriendScreen } from "./components/ChatFriendScreen";
import { CvBuilderScreen } from "./components/CvBuilderScreen";
import { FloorPlanScreen } from "./components/FloorPlanScreen";
import { RecipeChefScreen } from "./components/RecipeChefScreen";
import { TvFixerScreen } from "./components/TvFixerScreen";
import { TabErrorBoundary } from "./components/TabErrorBoundary";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { SecretVaultScreen } from "./components/SecretVaultScreen";
import { SmartLensModal } from "./components/SmartLensModal";
import { SmartWriterScreen } from "./components/SmartWriterScreen";
import { ThemeCustomizerModal } from "./components/ThemeCustomizerModal";
import { TopBar } from "./components/TopBar";
import { getTranslations } from "./i18n";
import { AppTab } from "./types";
import {
  checkAndTriggerDueAppointments,
  notifyServiceWorkerSync,
} from "./utils/appointmentReminders";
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
      const stored = localStorage.getItem(STORAGE_LANG_KEY);
      if (stored) return stored;
    } catch {
      // ignore blocked storage and continue to navigator.language detection
    }
    try {
      const navLang = (navigator.language || "").toLowerCase();
      if (navLang.startsWith("ar")) return "Arabic";
      if (navLang.startsWith("fr")) return "French";
      if (navLang.startsWith("es")) return "Spanish";
      if (navLang.startsWith("de")) return "German";
      if (navLang.startsWith("ja")) return "Japanese";
      if (navLang.startsWith("it")) return "Italian";
      if (navLang.startsWith("pt")) return "Portuguese";
      if (navLang.startsWith("tr")) return "Turkish";
      return "auto";
    } catch {
      return "auto";
    }
  });

  const [themeSettings, setThemeSettings] = useState<StoredThemeSettings>(() =>
    loadStoredTheme()
  );
  const [wasContrastAdjusted, setWasContrastAdjusted] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isSmartLensModalOpen, setIsSmartLensModalOpen] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem("snap_active") === "true";
    } catch {
      return false;
    }
  });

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

  // Monitor Secret Vault appointment reminders globally & sync with Service Worker
  useEffect(() => {
    const runCheck = () => {
      void checkAndTriggerDueAppointments(() => {
        window.dispatchEvent(new Event("aura-appointments-updated"));
      });
    };
    runCheck();
    notifyServiceWorkerSync();
    const intervalId = window.setInterval(runCheck, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        runCheck();
        notifyServiceWorkerSync();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Re-sync Smart Lens persistent view if Android browser suspends/reloads tab during native Camera/Gallery capture
  useEffect(() => {
    const syncSnapState = () => {
      try {
        if (window.sessionStorage.getItem("snap_active") === "true") {
          setIsSmartLensModalOpen(true);
        }
      } catch {
        // ignore storage access errors
      }
    };
    syncSnapState();
    window.addEventListener("focus", syncSnapState);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncSnapState();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", syncSnapState);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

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
        isSmartLensOpen={isSmartLensModalOpen}
        onOpenSmartLens={() => {
          try {
            window.sessionStorage.setItem("snap_active", "true");
          } catch {
            // ignore
          }
          setIsSmartLensModalOpen(true);
        }}
      />

      <main
        className={`relative z-10 w-full mx-auto ${
          isChatTab
            ? "flex-1 min-h-0 flex flex-col max-w-5xl px-2 sm:px-6 pt-2 pb-[4.5rem]"
            : "max-w-6xl px-4 sm:px-6 pt-5 pb-24"
        }`}
      >
        <TabErrorBoundary tabKey={activeTab} selectedLanguage={selectedLanguage}>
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

          {activeTab === "floorplan" && (
            <FloorPlanScreen selectedLanguage={selectedLanguage} />
          )}

          {activeTab === "chef" && (
            <RecipeChefScreen selectedLanguage={selectedLanguage} />
          )}

          {activeTab === "tv" && (
            <TvFixerScreen selectedLanguage={selectedLanguage} />
          )}

          {activeTab === "vault" && (
            <SecretVaultScreen
              hasAccess={true}
              selectedLanguage={selectedLanguage}
              onOpenPaywall={() => {}}
            />
          )}
        </TabErrorBoundary>
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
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

      <SmartLensModal
        isOpen={isSmartLensModalOpen}
        selectedLanguage={selectedLanguage}
        onClose={() => {
          try {
            window.sessionStorage.removeItem("snap_active");
            window.sessionStorage.removeItem("snap_image");
            window.sessionStorage.removeItem("snap_action");
            window.sessionStorage.removeItem("snap_result");
          } catch {
            // ignore
          }
          setIsSmartLensModalOpen(false);
        }}
        titleLabel={t.topBar.smartLensLabel}
      />

      <OfflineIndicator selectedLanguage={selectedLanguage} />
    </div>
  );
}
