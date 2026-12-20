import React from "react";
import { AD_CAMPAIGN_URL } from "../utils/monetization";

interface PassiveAdBannerProps {
  selectedLanguage: string;
}

export const PassiveAdBanner: React.FC<PassiveAdBannerProps> = ({
  selectedLanguage,
}) => {
  const isRtl = selectedLanguage === "Arabic";

  const label =
    selectedLanguage === "Arabic"
      ? "إعلان مميز برعاية Aura AI"
      : selectedLanguage === "French"
      ? "Annonce sponsorisée • Aura AI"
      : selectedLanguage === "Spanish"
      ? "Anuncio patrocinado • Aura AI"
      : "Sponsored Ad • Aura AI";

  return (
    <aside
      dir={isRtl ? "rtl" : "ltr"}
      aria-label="Passive Sponsor Ad Banner"
      className="fixed bottom-[64px] left-3 right-3 sm:left-auto sm:right-4 sm:w-[320px] z-40 aura-glass-elevated border border-[var(--aura-border)] rounded-2xl p-2 shadow-xl flex items-center justify-between gap-3 backdrop-blur-md bg-[var(--aura-bg)]/90 pointer-events-auto"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="relative w-20 h-9 rounded-xl overflow-hidden border border-[var(--aura-border)] bg-black/60 shrink-0 shadow-inner">
          <iframe
            src={AD_CAMPAIGN_URL}
            title="Sponsor Passive Banner"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            loading="lazy"
            className="w-full h-full border-0 pointer-events-auto opacity-85"
          />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold aura-text truncate font-display">
            {label}
          </p>
          <p className="text-[9px] aura-text-muted truncate">
            uplcm.com · secure ad
          </p>
        </div>
      </div>

      <div className="shrink-0">
        <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
      </div>
    </aside>
  );
};
