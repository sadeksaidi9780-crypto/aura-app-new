import React from "react";
import { Crown, HardDrive, Lock } from "lucide-react";
import { getTranslations } from "../i18n";
import { getMonetizationCopy } from "../utils/monetizationTranslations";

interface LockedToolGateProps {
  selectedLanguage: string;
  toolTitle: string;
  toolDescription: string;
  imagePath?: string;
  onOpenPaywall: () => void;
}

export const LockedToolGate: React.FC<LockedToolGateProps> = ({
  selectedLanguage,
  toolTitle,
  toolDescription,
  imagePath,
  onOpenPaywall,
}) => {
  const t = getTranslations(selectedLanguage);
  const copy = getMonetizationCopy(selectedLanguage);

  return (
    <div
      dir={t.isRtl ? "rtl" : "ltr"}
      className="aura-glass-elevated rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch animate-aura-enter"
    >
      {imagePath && (
        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[400px]">
          <img
            src={imagePath}
            alt={toolTitle}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[var(--aura-surface)] via-[var(--aura-surface)]/30 to-transparent" />
        </div>
      )}

      <div
        className={`${
          imagePath ? "lg:col-span-7" : "lg:col-span-12"
        } p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-5`}
      >
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold aura-accent-text">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.lockedGate.badge}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold aura-text font-display">
            {toolTitle}
          </h1>
          <p className="text-sm sm:text-[15px] aura-text-muted leading-relaxed max-w-xl">
            {toolDescription}
          </p>
        </div>

        <div className="rounded-2xl aura-subcard p-3.5 flex items-start gap-2.5 text-xs aura-text-muted">
          <HardDrive className="w-4 h-4 aura-accent-text shrink-0 mt-0.5" />
          <span className="leading-relaxed">{copy.lockedGate.desc}</span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onOpenPaywall}
            className="min-h-[52px] px-8 py-3 rounded-2xl aura-btn-primary hover:brightness-110 active:scale-[0.98] font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-all shadow-xl"
          >
            <Crown className="w-5 h-5 shrink-0" />
            <span>{copy.lockedGate.unlockBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
