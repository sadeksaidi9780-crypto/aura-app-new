import React, { useState } from "react";
import { Download, Share, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { getTranslations } from "../i18n";

interface PWAInstallButtonProps {
  selectedLanguage: string;
}

function getInstallCopy(lang: string) {
  switch (lang) {
    case "Arabic":
      return {
        installBtn: "تثبيت التطبيق",
        iosBtn: "تثبيت على iOS",
        iosTitle: "تثبيت Aura AI على iPhone / iPad",
        iosStep1: "1. اضغط على زر المشاركة (Share) في شريط Safari.",
        iosStep2: "2. مرر للأسفل واختر «إضافة إلى الشاشة الرئيسية».",
        closeBtn: "إغلاق",
      };
    case "French":
      return {
        installBtn: "Installer",
        iosBtn: "Installer iOS",
        iosTitle: "Installer Aura AI sur iPhone / iPad",
        iosStep1: "1. Appuyez sur le bouton Partager dans la barre Safari.",
        iosStep2: "2. Faites défiler et appuyez sur « Sur l'écran d'accueil ».",
        closeBtn: "Fermer",
      };
    case "Spanish":
      return {
        installBtn: "Instalar App",
        iosBtn: "Instalar iOS",
        iosTitle: "Instalar Aura AI en iPhone / iPad",
        iosStep1: "1. Toca el botón Compartir en la barra de Safari.",
        iosStep2: "2. Desplázate y toca «Añadir a pantalla de inicio».",
        closeBtn: "Cerrar",
      };
    default:
      return {
        installBtn: "Install App",
        iosBtn: "Install App",
        iosTitle: "Install Aura AI on iPhone / iPad",
        iosStep1: "1. Tap the Share button in the Safari toolbar.",
        iosStep2: "2. Scroll down and tap Add to Home Screen.",
        closeBtn: "Close",
      };
  }
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  selectedLanguage,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const t = getTranslations(selectedLanguage);
  const copy = getInstallCopy(selectedLanguage);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-xl aura-btn-primary hover:brightness-110 text-xs font-semibold flex items-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{copy.installBtn}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl aura-accent-pill text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 hover:brightness-110"
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.iosBtn}</span>
        </button>

        {showIOSGuide && (
          <div
            dir={t.isRtl ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          >
            <div className="aura-glass-elevated w-full max-w-sm rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold aura-text font-display">
                  {copy.iosTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={copy.closeBtn}
                  className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center aura-text-muted hover:opacity-80"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-sm aura-text-muted leading-relaxed">
                <p>{copy.iosStep1}</p>
                <p>{copy.iosStep2}</p>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-2xl aura-btn-primary text-sm font-semibold hover:brightness-110 transition-all"
              >
                {copy.closeBtn}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
