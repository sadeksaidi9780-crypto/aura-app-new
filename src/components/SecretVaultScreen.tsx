import React, { useEffect, useMemo, useState } from "react";
import {
  BookHeart,
  Check,
  Copy,
  Delete,
  KeyRound,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trash2,
  Crown,
} from "lucide-react";
import { getTranslations } from "../i18n";
import { PREMIUM_PRODUCTS, VaultCategoryId, VaultEntry } from "../types";
import { LockedToolGate } from "./LockedToolGate";

interface SecretVaultScreenProps {
  hasAccess: boolean;
  selectedLanguage: string;
  onOpenPaywall: () => void;
}

const PIN_STORAGE_KEY = "aura_secret_vault_pin_v1";
const ENTRIES_STORAGE_KEY = "aura_secret_vault_items_v1";

export const SecretVaultScreen: React.FC<SecretVaultScreenProps> = ({
  hasAccess,
  selectedLanguage,
  onOpenPaywall,
}) => {
  const t = getTranslations(selectedLanguage);

  const [savedPin, setSavedPin] = useState<string | null>(() => {
    try {
      const pin = localStorage.getItem(PIN_STORAGE_KEY);
      return pin && /^\d{4}$/.test(pin) ? pin : null;
    } catch {
      return null;
    }
  });

  const [entries, setEntries] = useState<VaultEntry[]>(() => {
    try {
      const raw = localStorage.getItem(ENTRIES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (item): item is VaultEntry =>
              Boolean(item) &&
              typeof item === "object" &&
              typeof item.id === "string" &&
              typeof item.title === "string" &&
              typeof item.content === "string" &&
              (item.category === "note" ||
                item.category === "address" ||
                item.category === "diary")
          );
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [vaultOpen, setVaultOpen] = useState(false);
  const [pinStep, setPinStep] = useState<"create" | "confirm" | "enter">(() =>
    savedPin ? "enter" : "create"
  );
  const [draftPin, setDraftPin] = useState("");
  const [firstNewPin, setFirstNewPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  // Vault item editor state
  const [categoryFilter, setCategoryFilter] = useState<"all" | VaultCategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [formCategory, setFormCategory] = useState<VaultCategoryId>("note");
  const [formTitle, setFormTitle] = useState("");
  const [formContent, setFormContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore quota errors
    }
  }, [entries]);

  // Allow keyboard numeric entry on the PIN screen
  useEffect(() => {
    if (!hasAccess || vaultOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleDigitPress(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      } else if (e.key === "Escape") {
        setDraftPin("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const evaluatePinInput = (nextPin: string) => {
    if (nextPin.length < 4) return;

    if (pinStep === "create") {
      setFirstNewPin(nextPin);
      setDraftPin("");
      setPinError(null);
      setPinStep("confirm");
      return;
    }

    if (pinStep === "confirm") {
      if (nextPin === firstNewPin) {
        try {
          localStorage.setItem(PIN_STORAGE_KEY, nextPin);
        } catch {
          // ignore
        }
        setSavedPin(nextPin);
        setDraftPin("");
        setFirstNewPin("");
        setPinError(null);
        setVaultOpen(true);
      } else {
        setDraftPin("");
        setFirstNewPin("");
        setPinStep("create");
        setPinError(t.vault.pinMismatch);
      }
      return;
    }

    if (pinStep === "enter") {
      if (nextPin === savedPin) {
        setDraftPin("");
        setPinError(null);
        setVaultOpen(true);
      } else {
        setDraftPin("");
        setPinError(t.vault.wrongPin);
      }
    }
  };

  const handleDigitPress = (digit: string) => {
    if (draftPin.length >= 4) return;
    setPinError(null);
    const next = draftPin + digit;
    setDraftPin(next);
    if (next.length === 4) {
      window.setTimeout(() => evaluatePinInput(next), 120);
    }
  };

  const handleBackspace = () => {
    setDraftPin((prev) => prev.slice(0, -1));
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) return;

    const nowLabel = new Date().toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    if (editingId) {
      setEntries((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                category: formCategory,
                title: formTitle.trim(),
                content: formContent.trim(),
                updatedAt: nowLabel,
              }
            : item
        )
      );
      setEditingId(null);
    } else {
      const newItem: VaultEntry = {
        id: `v-${Date.now()}`,
        category: formCategory,
        title: formTitle.trim(),
        content: formContent.trim(),
        updatedAt: nowLabel,
      };
      setEntries((prev) => [newItem, ...prev]);
    }

    setFormTitle("");
    setFormContent("");
  };

  const handleStartEdit = (entry: VaultEntry) => {
    setEditingId(entry.id);
    setFormCategory(entry.category);
    setFormTitle(entry.title);
    setFormContent(entry.content);
  };

  const handleDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setFormTitle("");
      setFormContent("");
    }
  };

  const handleCopyEntry = async (entry: VaultEntry) => {
    try {
      await navigator.clipboard.writeText(`${entry.title}\n${entry.content}`);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleLockVault = () => {
    setVaultOpen(false);
    setDraftPin("");
    setPinError(null);
    setPinStep(savedPin ? "enter" : "create");
  };

  const handleStartChangePin = () => {
    setVaultOpen(false);
    setDraftPin("");
    setFirstNewPin("");
    setPinError(null);
    setPinStep("create");
  };

  const handleResetVault = () => {
    try {
      localStorage.removeItem(PIN_STORAGE_KEY);
      localStorage.removeItem(ENTRIES_STORAGE_KEY);
    } catch {
      // ignore
    }
    setSavedPin(null);
    setEntries([]);
    setVaultOpen(false);
    setDraftPin("");
    setFirstNewPin("");
    setPinError(null);
    setConfirmingReset(false);
    setPinStep("create");
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      const catMatch = categoryFilter === "all" || item.category === categoryFilter;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q)
      );
    });
  }, [entries, categoryFilter, searchQuery]);

  if (!hasAccess) {
    return (
      <LockedToolGate
        selectedLanguage={selectedLanguage}
        toolTitle={t.vault.title}
        toolDescription={t.vault.lockedDesc}
        imagePath={PREMIUM_PRODUCTS.vault.imagePath}
        onOpenPaywall={onOpenPaywall}
      />
    );
  }

  // PIN Pad Screen (Create / Confirm / Unlock)
  if (!vaultOpen) {
    const title =
      pinStep === "create"
        ? t.vault.createPinTitle
        : pinStep === "confirm"
        ? t.vault.confirmPinTitle
        : t.vault.enterPinTitle;
    const desc =
      pinStep === "create"
        ? t.vault.createPinDesc
        : pinStep === "confirm"
        ? t.vault.confirmPinDesc
        : t.vault.enterPinDesc;

    return (
      <div className="max-w-md mx-auto aura-glass-elevated rounded-3xl p-6 sm:p-8 space-y-6 text-center animate-aura-enter">
        <div className="w-14 h-14 mx-auto rounded-2xl aura-accent-pill flex items-center justify-center">
          <ShieldCheck className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-semibold aura-text font-display">
            {title}
          </h1>
          <p className="text-xs sm:text-sm aura-text-muted">{desc}</p>
        </div>

        {/* 4 PIN Indicators */}
        <div className="flex items-center justify-center gap-4 py-2" dir="ltr">
          {[0, 1, 2, 3].map((slot) => {
            const filled = slot < draftPin.length;
            return (
              <div
                key={slot}
                style={
                  filled
                    ? {
                        backgroundColor: "var(--aura-accent)",
                        borderColor: "var(--aura-accent)",
                        boxShadow: "0 0 12px var(--aura-accent-glow)",
                      }
                    : undefined
                }
                className={`w-4 h-4 rounded-full border transition-all duration-150 ${
                  filled ? "scale-110" : "aura-subcard"
                }`}
              />
            );
          })}
        </div>

        {pinError && (
          <p className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {pinError}
          </p>
        )}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto" dir="ltr">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigitPress(digit)}
              className="min-h-[54px] rounded-2xl aura-subcard hover:border-[var(--aura-border-accent)] active:scale-95 text-xl font-semibold aura-text font-mono tabular-nums transition-all"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setDraftPin("");
              setPinError(null);
            }}
            className="min-h-[54px] rounded-2xl aura-subcard hover:border-[var(--aura-border-accent)] text-xs font-medium aura-text-muted transition-colors"
          >
            {t.vault.clearPinBtn}
          </button>
          <button
            type="button"
            onClick={() => handleDigitPress("0")}
            className="min-h-[54px] rounded-2xl aura-subcard hover:border-[var(--aura-border-accent)] active:scale-95 text-xl font-semibold aura-text font-mono tabular-nums transition-all"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label={t.vault.backspaceBtn}
            className="min-h-[54px] rounded-2xl aura-subcard hover:border-[var(--aura-border-accent)] flex items-center justify-center aura-text-muted transition-colors"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {savedPin && (
          <div className="pt-2 border-t border-[var(--aura-border)]">
            {confirmingReset ? (
              <div className="flex flex-col items-center gap-2">
                <p className="text-xs text-rose-500">{t.vault.resetConfirmText}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetVault}
                    className="min-h-[38px] px-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-500 hover:bg-rose-500/25"
                  >
                    {t.vault.resetVaultBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="min-h-[38px] px-3.5 rounded-xl aura-btn-secondary text-xs"
                  >
                    {t.vault.cancelEditBtn}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="text-xs aura-text-muted hover:text-rose-500 transition-colors"
              >
                {t.vault.resetVaultBtn}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const categoryIcons: Record<VaultCategoryId, React.ComponentType<{ className?: string }>> = {
    note: StickyNote,
    address: MapPin,
    diary: BookHeart,
  };

  return (
    <div className="space-y-5 animate-aura-enter">
      {/* Header Toolbar */}
      <div className="aura-glass rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold aura-text font-display">
            {t.vault.title}
          </h1>
          <p className="text-xs aura-text-muted mt-0.5">
            {t.vault.subtitle} · <span className="font-mono tabular-nums">{t.vault.itemsCountLabel(entries.length)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleStartChangePin}
            className="min-h-[42px] px-3.5 rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5 aura-accent-text" />
            <span>{t.vault.changePinBtn}</span>
          </button>
          <button
            type="button"
            onClick={handleLockVault}
            className="min-h-[42px] px-4 rounded-xl aura-accent-pill text-xs font-semibold flex items-center gap-1.5 hover:brightness-110 whitespace-nowrap transition-all"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t.vault.lockNowBtn}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Add / Edit Vault Entry */}
        <form
          onSubmit={handleSaveEntry}
          className="lg:col-span-5 aura-glass rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold aura-text font-display">
            {editingId ? t.vault.editEntryTitle : t.vault.addEntryTitle}
          </h2>

          {/* Category Selector */}
          <div className="grid grid-cols-3 gap-2">
            {(["note", "address", "diary"] as VaultCategoryId[]).map((cat) => {
              const Icon = categoryIcons[cat];
              const active = formCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFormCategory(cat)}
                  className={`min-h-[48px] px-2.5 py-2 rounded-2xl text-center flex flex-col items-center justify-center gap-1 transition-all ${
                    active
                      ? "aura-accent-pill"
                      : "aura-subcard aura-text-muted hover:border-[var(--aura-border-accent)]"
                  }`}
                >
                  <Icon className="w-4 h-4 aura-accent-text" />
                  <span className="text-[11px] font-medium truncate max-w-full">
                    {t.vault.categories[cat]}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs aura-text-muted mb-1.5" htmlFor="vault-title">
              {t.vault.titleLabel}
            </label>
            <input
              id="vault-title"
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={t.vault.titlePlaceholder}
              dir={/[\u0600-\u06FF]/.test(formTitle) ? "rtl" : t.isRtl ? "rtl" : "ltr"}
              className="w-full min-h-[44px] px-3.5 rounded-xl aura-input text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
            />
          </div>

          <div>
            <label className="block text-xs aura-text-muted mb-1.5" htmlFor="vault-content">
              {t.vault.contentLabel}
            </label>
            <textarea
              id="vault-content"
              rows={5}
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              placeholder={t.vault.contentPlaceholder}
              dir={/[\u0600-\u06FF]/.test(formContent) ? "rtl" : t.isRtl ? "rtl" : "ltr"}
              className="w-full p-3.5 rounded-2xl aura-input text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="submit"
              disabled={!formTitle.trim() || !formContent.trim()}
              className="flex-1 min-h-[48px] rounded-2xl aura-btn-primary font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-45"
            >
              <Plus className="w-4 h-4" />
              <span>{t.vault.saveBtn}</span>
            </button>

            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setFormTitle("");
                  setFormContent("");
                }}
                className="min-h-[48px] px-4 rounded-2xl aura-btn-secondary text-xs font-medium"
              >
                {t.vault.cancelEditBtn}
              </button>
            )}
          </div>
        </form>

        {/* Right: Saved Entries List */}
        <section className="lg:col-span-7 aura-glass rounded-3xl p-5 sm:p-6 space-y-4 min-h-[440px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "note", "address", "diary"] as Array<"all" | VaultCategoryId>).map((cat) => {
                const active = categoryFilter === cat;
                const label = cat === "all" ? t.vault.categoryAll : t.vault.categories[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? "aura-accent-pill"
                        : "aura-btn-secondary aura-text-muted hover:border-[var(--aura-border-accent)]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Search */}
            <div className="relative flex-1 sm:max-w-[220px]">
              <Search className="w-4 h-4 aura-text-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.vault.searchPlaceholder}
                className="w-full min-h-[40px] ps-9 pe-3 rounded-xl aura-input text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
              />
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShieldCheck className="w-10 h-10 aura-accent-text opacity-80 mx-auto" />
              <p className="text-sm aura-text-muted max-w-sm mx-auto">
                {t.vault.emptyVault}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEntries.map((entry) => {
                const Icon = categoryIcons[entry.category];
                const isCopied = copiedId === entry.id;
                const rtlContent = /[\u0600-\u06FF]/.test(entry.title + entry.content);
                return (
                  <article
                    key={entry.id}
                    className="rounded-2xl aura-subcard p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] aura-text-muted">
                          <Icon className="w-3.5 h-3.5 aura-accent-text shrink-0" />
                          <span>{t.vault.categories[entry.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{entry.updatedAt}</span>
                        </div>
                        <h3
                          dir={rtlContent ? "rtl" : "ltr"}
                          className="text-base font-semibold aura-text mt-1 break-words"
                        >
                          {entry.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyEntry(entry)}
                          aria-label={t.vault.copyBtn}
                          className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] text-xs flex items-center gap-1 transition-colors"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span className="hidden sm:inline">
                            {isCopied ? t.vault.copiedBtn : t.vault.copyBtn}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(entry)}
                          aria-label={t.vault.editEntryTitle}
                          className="min-h-[38px] min-w-[38px] rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] flex items-center justify-center transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          aria-label={t.vault.deleteBtn}
                          className="min-h-[38px] min-w-[38px] rounded-xl aura-btn-secondary hover:bg-rose-500/20 hover:text-rose-500 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p
                      dir={rtlContent ? "rtl" : "ltr"}
                      className="text-sm aura-text-muted whitespace-pre-wrap leading-relaxed break-words"
                    >
                      {entry.content}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
