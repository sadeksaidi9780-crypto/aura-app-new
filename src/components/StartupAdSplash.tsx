import React, { useEffect, useState } from "react";
import { ExternalLink, Sparkles, X } from "lucide-react";
import { AD_CAMPAIGN_URL, openAdCampaignUrl } from "../utils/monetization";

interface StartupAdSplashProps {
  isOpen: boolean;
  onFinish: () => void;
  selectedLanguage: string;
}

export const StartupAdSplash: React.FC<StartupAdSplashProps> = ({
  isOpen,
  onFinish,
  selectedLanguage,
}) => {
  const [timeLeft, setTimeLeft] = useState(5);

  useEffect(() => {
    if (!isOpen) return;

    setTimeLeft(5);
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          onFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [isOpen, onFinish]);

  if (!isOpen) return null;

  const isRtl = selectedLanguage === "Arabic";

  const copy =
    selectedLanguage === "Arabic"
      ? {
          badge: "إعلان مدعوم · Monetag",
          title: "إعلان مميز من الرعاة",
          subtitle: `جاري عرض الإعلان وسينتهي تلقائياً خلال (${timeLeft}ث). يمكنك الضغط لتصفح العرض.`,
          openBtn: "فتح العرض والشريك الإعلاني ↗",
          sponsorDomain: "uplcm.com · شريك Monetag المعتمد",
          skipAria: "تخطي الإعلان والذهاب للتطبيق",
        }
      : selectedLanguage === "French"
      ? {
          badge: "Sponsorisé · Monetag",
          title: "Offre Spéciale Sponsor",
          subtitle: `L'annonce se termine automatiquement dans (${timeLeft}s). Cliquez pour voir l'offre.`,
          openBtn: "Voir l'offre sponsor ↗",
          sponsorDomain: "uplcm.com · Partenaire Monetag",
          skipAria: "Passer l'annonce",
        }
      : selectedLanguage === "Spanish"
      ? {
          badge: "Patrocinado · Monetag",
          title: "Oferta Especial Patrocinador",
          subtitle: `El anuncio terminará automáticamente en (${timeLeft}s). Toque para ver la oferta.`,
          openBtn: "Ver oferta del patrocinador ↗",
          sponsorDomain: "uplcm.com · Socio Monetag",
          skipAria: "Saltar anuncio",
        }
      : {
          badge: "Sponsored · Monetag Partner",
          title: "Sponsor Special Offer",
          subtitle: `Ad ends automatically in (${timeLeft}s). Tap to explore sponsor offer.`,
          openBtn: "Open Sponsor Offer ↗",
          sponsorDomain: "uplcm.com · Verified Monetag Partner",
          skipAria: "Skip ad",
        };

  const handleOpenAd = () => {
    openAdCampaignUrl();
  };

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      role="dialog"
      aria-modal="true"
      aria-label="Monetag Sponsor Ad Splash"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-aura-enter"
    >
      <div
        className="relative z-10 w-full max-w-[320px] sm:max-w-[340px] aura-glass-elevated rounded-3xl p-5 space-y-4 text-center shadow-2xl border border-[var(--aura-border-accent)]"
      >
        {/* Top Header: Badge + Countdown Timer + Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl aura-accent-pill text-[11px] font-semibold">
            <Sparkles className="w-3.5 h-3.5 shrink-0 animate-pulse text-amber-400" />
            <span>{copy.badge}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-2.5 py-0.5 rounded-lg aura-subcard text-xs font-mono font-bold aura-accent-text border border-[var(--aura-border)]">
              {timeLeft}s
            </div>
            <button
              type="button"
              onClick={onFinish}
              aria-label={copy.skipAria}
              className="w-7 h-7 rounded-lg aura-btn-secondary flex items-center justify-center aura-text-muted hover:opacity-90"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Compliant Monetag Direct Link Visual Banner (Clickable in new tab) */}
        <button
          type="button"
          onClick={handleOpenAd}
          className="group relative w-full h-32 rounded-2xl overflow-hidden border border-[var(--aura-border-accent)] bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-900 shadow-inner flex flex-col justify-between p-3.5 text-start transition-all hover:scale-[1.02] active:scale-[0.99]"
        >
          {/* Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -end-8 w-24 h-24 rounded-full blur-xl opacity-40 bg-[var(--aura-accent)]"
          />

          <div className="flex items-center justify-between w-full">
            <span className="px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] text-emerald-400 font-mono border border-emerald-500/30">
              Verified Ad
            </span>
            <ExternalLink className="w-4 h-4 text-white/80 group-hover:text-white transition-colors" />
          </div>

          <div className="space-y-0.5 relative z-10">
            <div className="text-xs font-bold text-white tracking-wide">
              {copy.title}
            </div>
            <div className="text-[10px] text-white/70 font-mono">
              {copy.sponsorDomain}
            </div>
          </div>
        </button>

        {/* Title and Subtitle */}
        <div className="space-y-1">
          <p className="text-xs aura-text-muted leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        {/* Action Button: Opens Monetag SmartLink in Compliant Window */}
        <button
          type="button"
          onClick={handleOpenAd}
          className="w-full min-h-[42px] px-4 rounded-xl aura-btn-primary font-semibold text-xs flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all shadow-md"
        >
          <span>{copy.openBtn}</span>
        </button>

        {/* Progress Bar (Runs smoothly to completion) */}
        <div className="w-full h-1 bg-black/30 rounded-full overflow-hidden">
          <div
            className="h-full transition-all duration-1000 ease-linear rounded-full"
            style={{
              width: `${((5 - timeLeft) / 5) * 100}%`,
              background:
                "linear-gradient(90deg, var(--aura-accent) 0%, var(--aura-accent-2) 100%)",
            }}
          />
        </div>
      </div>
    </div>
  );
};
