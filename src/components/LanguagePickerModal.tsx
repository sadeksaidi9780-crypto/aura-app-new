import React, { useMemo, useState } from "react";
import { Check, Globe, Plus, Search, X } from "lucide-react";
import { WORLD_LANGUAGES } from "../data/worldLanguages";
import { getTranslations } from "../i18n";

interface LanguagePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedLanguage: string;
  onSelectLanguage: (langId: string) => void;
}

export const LanguagePickerModal: React.FC<LanguagePickerModalProps> = ({
  isOpen,
  onClose,
  selectedLanguage,
  onSelectLanguage,
}) => {
  const [query, setQuery] = useState("");

  const t = getTranslations(selectedLanguage);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WORLD_LANGUAGES;
    return WORLD_LANGUAGES.filter(
      (lang) =>
        lang.label.toLowerCase().includes(q) ||
        lang.nativeLabel.toLowerCase().includes(q) ||
        lang.id.toLowerCase().includes(q) ||
        lang.bcp47.toLowerCase().includes(q)
    );
  }, [query]);

  if (!isOpen) return null;

  const trimmedQuery = query.trim();
  const hasExactMatch = WORLD_LANGUAGES.some(
    (l) =>
      l.id.toLowerCase() === trimmedQuery.toLowerCase() ||
      l.label.toLowerCase() === trimmedQuery.toLowerCase() ||
      l.nativeLabel.toLowerCase() === trimmedQuery.toLowerCase()
  );

  return (
    <div
      dir={t.isRtl ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-lang-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "var(--aura-surface)",
          color: "var(--aura-text)",
          borderColor: "var(--aura-border)",
        }}
        className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden animate-aura-enter max-h-[85vh] flex flex-col"
      >
        {/* Header */}
        <div
          style={{ borderColor: "var(--aura-border)" }}
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl aura-accent-pill flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="world-lang-title" className="text-base sm:text-lg font-semibold aura-text truncate">
                جميع لغات العالم · All World Languages
              </h2>
              <p className="text-xs aura-text-muted truncate">
                اختر أي لغة أو لهجة في العالم للتحدث والترجمة والكتابة بها
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-xl aura-btn-secondary flex items-center justify-center hover:opacity-85 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div
          style={{ borderColor: "var(--aura-border)" }}
          className="p-4 border-b"
        >
          <div
            style={{
              backgroundColor: "var(--aura-bg)",
              borderColor: "var(--aura-border)",
            }}
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border"
          >
            <Search className="w-4 h-4 aura-text-muted shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن أي لغة أو اكتب اسم اللغة (مثل: العربية، Kurdish، Tamazight، 中文)..."
              className="w-full bg-transparent border-0 outline-none text-sm aura-text placeholder:text-[var(--aura-text-muted)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="aura-text-muted hover:opacity-80"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Languages Grid */}
        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
          {trimmedQuery && !hasExactMatch && (
            <button
              type="button"
              onClick={() => {
                onSelectLanguage(trimmedQuery);
                setQuery("");
                onClose();
              }}
              style={{
                borderColor: "var(--aura-accent)",
                backgroundColor: "var(--aura-accent-soft)",
              }}
              className="sm:col-span-2 min-h-[48px] px-4 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-start hover:brightness-110 transition-all"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Plus className="w-4 h-4 aura-accent-text shrink-0" />
                <span className="text-sm font-semibold aura-text truncate">
                  تفعيل هذه اللغة فوراً: "{trimmedQuery}"
                </span>
              </div>
              <span className="text-xs aura-accent-text shrink-0">لغة مخصصة</span>
            </button>
          )}

          {filteredLanguages.map((lang) => {
            const isSelected =
              selectedLanguage.toLowerCase() === lang.id.toLowerCase();
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => {
                  onSelectLanguage(lang.id);
                  setQuery("");
                  onClose();
                }}
                style={{
                  backgroundColor: isSelected
                    ? "var(--aura-accent-soft)"
                    : "var(--aura-bg)",
                  borderColor: isSelected
                    ? "var(--aura-accent)"
                    : "var(--aura-border)",
                }}
                className="min-h-[48px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-start hover:opacity-90 transition-all"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold aura-text truncate">
                    {lang.nativeLabel}
                  </p>
                  <p className="text-[11px] aura-text-muted truncate">
                    {lang.label}
                    {lang.isRtl ? " · RTL" : ""}
                  </p>
                </div>

                {isSelected && (
                  <Check className="w-4 h-4 aura-accent-text shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
