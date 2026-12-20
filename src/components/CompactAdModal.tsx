import React, { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { AppTab } from "../types";
import { AD_CAMPAIGN_URL } from "../utils/monetization";

interface CompactAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedLanguage: string;
  targetTab?: AppTab | null;
  targetFeatureName?: string;
  onCompleteAd: (tab?: AppTab | null) => void;
}

function getAdCopy(lang: string, featureName?: string, timeLeft?: number) {
  switch (lang) {
    case "Arabic":
      return {
        badge: "إعلان مميز • فتح تلقائي",
        title: featureName ? `تجهيز ميزة ${featureName}` : "جاري عرض الإعلان",
        subtitle: `يعمل الإعلان في الخلفية وسيتم فتح الميزة تلقائياً خلال (${timeLeft}ث). يمكنك استخدام التطبيق بحرية.`,
        sponsorLabel: "uplcm.com · إعلان آمن",
        closeAria: "إغلاق",
      };
    case "French":
      return {
        badge: "Annonce sponsorisée",
        title: featureName ? `Préparation de ${featureName}` : "Annonce en cours",
        subtitle: `L'annonce est active. Déblocage automatique dans (${timeLeft}s).`,
        sponsorLabel: "uplcm.com · Sécurisé",
        closeAria: "Fermer",
      };
    case "Spanish":
      return {
        badge: "Anuncio patrocinado",
        title: featureName ? `Preparando ${featureName}` : "Anuncio en curso",
        subtitle: `El anuncio está activo. Desbloqueo automático en (${timeLeft}s).`,
        sponsorLabel: "uplcm.com · Seguro",
        closeAria: "Cerrar",
      };
    default:
      return {
        badge: "Sponsor Ad • Auto-unlock",
        title: featureName ? `Unlocking ${featureName}` : "Sponsor Ad Active",
        subtitle: `Ad is running in background. Unlocking automatically in (${timeLeft}s).`,
        sponsorLabel: "uplcm.com · Secure",
        closeAria: "Close",
      };
  }
}

export const CompactAdModal: React.FC<CompactAdModalProps> = ({
  isOpen,
  onClose,
  selectedLanguage,
  targetTab,
  targetFeatureName,
  onCompleteAd,
}) => {
  const [timeLeft, setTimeLeft] = useState(7);

  useEffect(() => {
    if (!isOpen) {
      setTimeLeft(7);
      return;
    }

    setTimeLeft(7);
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          onCompleteAd(targetTab);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isOpen, targetTab, onCompleteAd]);

  if (!isOpen) return null;

  const isRtl = selectedLanguage === "Arabic";
  const copy = getAdCopy(selectedLanguage, targetFeatureName, timeLeft);

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      role="region"
      aria-label="Floating Sponsor Ad"
      className="fixed bottom-20 end-4 sm:end-6 z-50 w-[310px] sm:w-[350px] rounded-2xl aura-glass-elevated border border-[var(--aura-border-accent)] p-3.5 shadow-2xl space-y-2.5 animate-aura-enter backdrop-blur-md bg-[var(--aura-bg)]/95"
    >
      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -end-10 w-28 h-28 rounded-full blur-2xl opacity-30"
        style={{ backgroundColor: "var(--aura-accent)" }}
      />

      {/* Top Header: Badge + Countdown + Close */}
      <div className="flex items-center justify-between gap-2 relative z-10">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg aura-accent-pill text-[11px] font-semibold">
          <Sparkles className="w-3 h-3 shrink-0 animate-pulse" />
          <span>{copy.badge}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold aura-text px-2 py-0.5 rounded bg-black/30">
            {timeLeft}s
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="w-7 h-7 rounded-lg aura-btn-secondary flex items-center justify-center aura-text-muted hover:opacity-90 transition-opacity"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mini Ad Frame Preview */}
      <div className="relative w-full h-24 rounded-xl overflow-hidden border border-[var(--aura-border)] bg-black/55 shadow-inner flex flex-col justify-between">
        <iframe
          src={AD_CAMPAIGN_URL}
          title="Sponsor Advertisement"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          loading="lazy"
          className="w-full h-full border-0 pointer-events-auto"
        />
        <div className="absolute top-1.5 start-1.5 pointer-events-none px-2 py-0.5 rounded bg-black/75 backdrop-blur-sm text-[9px] text-white/80 font-mono">
          {copy.sponsorLabel}
        </div>
      </div>

      {/* Text Details */}
      <div className="space-y-0.5 relative z-10 text-start">
        <h3 className="text-xs font-bold aura-text font-display leading-tight">
          {copy.title}
        </h3>
        <p className="text-[11px] aura-text-muted leading-relaxed">
          {copy.subtitle}
        </p>
      </div>

      {/* Animated progress bar */}
      <div className="w-full h-1 bg-black/30 rounded-full overflow-hidden">
        <div
          className="h-full transition-all duration-1000 ease-linear rounded-full"
          style={{
            width: `${(timeLeft / 7) * 100}%`,
            backgroundColor: "var(--aura-accent)",
          }}
        />
      </div>
    </div>
  );
};
