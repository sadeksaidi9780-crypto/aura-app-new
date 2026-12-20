import React from "react";
import {
  BriefcaseBusiness,
  MessageCircleHeart,
  Palette,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { getTranslations } from "../i18n";
import { AppTab } from "../types";

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  selectedLanguage: string;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  selectedLanguage,
}) => {
  const t = getTranslations(selectedLanguage);

  const tabs: Array<{
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "chat", label: t.tabs.chat, icon: MessageCircleHeart },
    { id: "cv", label: t.tabs.cv, icon: BriefcaseBusiness },
    { id: "writer", label: t.tabs.writer, icon: Wand2 },
    { id: "animals", label: t.tabs.animals, icon: Palette },
    { id: "vault", label: t.tabs.vault, icon: ShieldCheck },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 h-16 aura-bottom-nav transition-colors duration-200"
    >
      <div className="max-w-4xl mx-auto h-full grid grid-cols-5 items-center px-1.5 sm:px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className="group relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)] transition-colors"
            >
              <div
                className={`relative flex items-center justify-center px-3 sm:px-4 py-1 rounded-full transition-all duration-200 ${
                  isActive
                    ? "bg-[var(--aura-accent-soft)] aura-accent-text shadow-[0_0_20px_-6px_var(--aura-accent-glow)]"
                    : "aura-text-muted group-hover:opacity-90"
                }`}
              >
                <Icon className="w-[20px] h-[20px]" />
              </div>
              <span
                className={`text-[10px] sm:text-[11px] font-medium tracking-tight whitespace-nowrap truncate max-w-full px-1 ${
                  isActive ? "aura-accent-text" : "aura-text-muted group-hover:opacity-90"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
