import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { getTranslations } from "../i18n";

interface OfflineIndicatorProps {
  selectedLanguage: string;
}

function getOfflineMessage(lang: string): string {
  switch (lang) {
    case "Arabic":
      return "وضع عدم الاتصال — يتم استخدام البيانات المحفوظة محلياً.";
    case "French":
      return "Mode hors ligne — Données en cache utilisées.";
    case "Spanish":
      return "Modo sin conexión — Usando datos en caché.";
    default:
      return "Offline Mode — Cached data is being used.";
  }
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  selectedLanguage,
}) => {
  const isOnline = useOnlineStatus();
  const t = getTranslations(selectedLanguage);

  if (isOnline) return null;

  return (
    <div
      dir={t.isRtl ? "rtl" : "ltr"}
      role="status"
      aria-live="polite"
      className="fixed bottom-20 start-4 z-50 flex items-center gap-2 rounded-2xl bg-amber-500/95 border border-amber-300/40 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-xl backdrop-blur-md"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{getOfflineMessage(selectedLanguage)}</span>
    </div>
  );
};
