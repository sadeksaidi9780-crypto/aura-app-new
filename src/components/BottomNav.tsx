import React from "react";
import {
  BriefcaseBusiness,
  ChefHat,
  DraftingCompass,
  MessageCircleHeart,
  ShieldCheck,
  Tv,
  Wand2,
  Wrench,
} from "lucide-react";
import { getTranslations } from "../i18n";
import { AppTab } from "../types";
import { getFloorPlanCopy } from "../utils/floorPlanTranslations";
import { getRecipeChefCopy } from "../utils/recipeChefTranslations";
import { getTvFixerCopy } from "../utils/tvFixerTranslations";

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  selectedLanguage: string;
}

const TvWrenchIcon: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span className={`relative inline-flex items-center justify-center ${className}`}>
    <Tv className="w-[19px] h-[19px] sm:w-[20px] sm:h-[20px]" />
    <span
      className="absolute -bottom-1 -right-1.5 w-[13px] h-[13px] rounded-full flex items-center justify-center border border-[var(--aura-surface)] shadow-sm"
      style={{ backgroundColor: "var(--aura-accent)", color: "#ffffff" }}
      aria-hidden="true"
    >
      <Wrench className="w-[8px] h-[8px] stroke-[2.5]" />
    </span>
  </span>
);

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  selectedLanguage,
}) => {
  const t = getTranslations(selectedLanguage);
  const fpCopy = getFloorPlanCopy(selectedLanguage);
  const chefCopy = getRecipeChefCopy(selectedLanguage);
  const tvCopy = getTvFixerCopy(selectedLanguage);

  const tabs: Array<{
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "chat", label: t.tabs.chat, icon: MessageCircleHeart },
    { id: "cv", label: t.tabs.cv, icon: BriefcaseBusiness },
    { id: "writer", label: t.tabs.writer, icon: Wand2 },
    { id: "floorplan", label: fpCopy.tabLabel, icon: DraftingCompass },
    { id: "chef", label: chefCopy.tabLabel, icon: ChefHat },
    { id: "tv", label: tvCopy.tabLabel, icon: TvWrenchIcon },
    { id: "vault", label: t.tabs.vault, icon: ShieldCheck },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 h-16 aura-bottom-nav transition-colors duration-200"
    >
      <div className="max-w-4xl mx-auto h-full grid grid-cols-7 items-center px-0.5 sm:px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isCompactLabel = tab.label.length >= 10;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className="group relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)] transition-colors"
            >
              <div
                className={`relative flex items-center justify-center px-2 sm:px-3.5 py-1 rounded-full transition-all duration-200 ${
                  isActive
                    ? "bg-[var(--aura-accent-soft)] aura-accent-text shadow-[0_0_20px_-6px_var(--aura-accent-glow)]"
                    : "aura-text-muted group-hover:opacity-90"
                }`}
              >
                <Icon className="w-[19px] h-[19px] sm:w-[20px] sm:h-[20px]" />
              </div>
              <span
                className={`${
                  isCompactLabel
                    ? "text-[7.5px] sm:text-[10.5px] tracking-tighter"
                    : "text-[9.5px] sm:text-[11px] tracking-tight"
                } font-semibold whitespace-nowrap leading-tight px-0.5 ${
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
