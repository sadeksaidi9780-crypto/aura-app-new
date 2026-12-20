import React from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Crown,
  HardDrive,
  Lock,
  Palette,
  ShieldCheck,
  Wand2,
  X,
} from "lucide-react";
import { getTranslations } from "../i18n";
import { PaymentReceipt } from "../utils/monetization";
import { getMonetizationCopy } from "../utils/monetizationTranslations";

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedLanguage: string;
  isUnlocked: boolean;
  receipt?: PaymentReceipt | null;
  onOpenCheckout: () => void;
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen,
  onClose,
  selectedLanguage,
  isUnlocked,
  receipt,
  onOpenCheckout,
}) => {
  if (!isOpen) return null;

  const t = getTranslations(selectedLanguage);
  const copy = getMonetizationCopy(selectedLanguage);

  const toolIcons = {
    cv: BriefcaseBusiness,
    writer: Wand2,
    animals: Palette,
    vault: ShieldCheck,
  };

  return (
    <div
      dir={t.isRtl ? "rtl" : "ltr"}
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-title"
      className="fixed inset-0 z-50 aura-app-bg overflow-y-auto animate-aura-enter"
    >
      {/* Ambient Aura Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-32 start-1/4 w-[420px] h-[420px] rounded-full blur-[150px] opacity-30"
          style={{ backgroundColor: "var(--aura-accent)" }}
        />
        <div
          className="absolute bottom-0 end-1/4 w-[380px] h-[380px] rounded-full blur-[150px] opacity-25"
          style={{ backgroundColor: "var(--aura-accent-2)" }}
        />
      </div>

      <div className="relative z-10 min-h-screen max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-center">
        <div className="aura-glass-elevated rounded-3xl p-5 sm:p-8 space-y-6">
          {/* Top Row: Brand Badge & Close */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl aura-accent-pill text-xs font-semibold select-none">
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.paywall.brandBadge}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={copy.paywall.closeAria}
              className="min-w-[42px] min-h-[42px] rounded-full aura-btn-secondary flex items-center justify-center hover:opacity-85 transition-opacity"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Hero Heading + Real Price */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--aura-border)]">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium aura-accent-text">
                <Lock className="w-3.5 h-3.5" />
                <span>{copy.paywall.priceLabel} · قفل فعلي</span>
              </div>
              <h1
                id="paywall-title"
                className="text-2xl sm:text-3xl font-bold aura-text font-display tracking-tight"
              >
                {isUnlocked ? copy.paywall.activeProTitle : copy.paywall.title}
              </h1>
              <p className="text-sm aura-text-muted leading-relaxed max-w-xl">
                {isUnlocked
                  ? copy.paywall.activeProDesc
                  : "جميع الميزات مقفلة بقفل حقيقي وتتطلب إتمام الدفع الفعلي ($4.99) عبر بوابة الدفع الآمنة للحصول على التفعيل الدائم."}
              </p>
            </div>

            {!isUnlocked && (
              <div className="shrink-0 rounded-2xl aura-subcard px-4 py-3 text-start sm:text-end border border-[var(--aura-border-accent)]">
                <div className="text-2xl sm:text-3xl font-bold aura-text font-mono tabular-nums">
                  {copy.paywall.priceValue}
                </div>
                <div className="text-[11px] font-medium aura-accent-text">
                  دفع حقيقي مؤكد
                </div>
              </div>
            )}
          </div>

          {/* All Included Premium Tools */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider aura-text-muted">
              {copy.paywall.includedHeading}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {copy.paywall.tools.map((tool) => {
                const Icon = toolIcons[tool.id];
                return (
                  <div
                    key={tool.id}
                    className="rounded-2xl aura-subcard p-3.5 flex items-start gap-3"
                  >
                    <div className="w-9 h-9 rounded-xl aura-accent-pill flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold aura-text">
                        {tool.title}
                      </p>
                      <p className="text-xs aura-text-muted mt-0.5 leading-snug">
                        {tool.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Local Device Privacy Guarantee */}
          <div className="rounded-2xl aura-subcard p-3.5 flex items-start gap-2.5 text-xs aura-text-muted">
            <HardDrive className="w-4 h-4 aura-accent-text shrink-0 mt-0.5" />
            <span className="leading-relaxed">{copy.paywall.privacyNote}</span>
          </div>

          {/* Action Buttons: Strict Purchase or Unlocked with verified Receipt */}
          <div className="space-y-2.5 pt-1">
            {isUnlocked ? (
              <div className="space-y-3">
                <div className="w-full min-h-[50px] px-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>تم الدفع والتفعيل الفعلي بنجاح</span>
                  </div>
                  {receipt?.transactionId && (
                    <span className="font-mono text-[11px] text-emerald-300">
                      {receipt.transactionId}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[48px] px-5 rounded-2xl aura-btn-primary hover:brightness-110 font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <span>{copy.paywall.continueBtn}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenCheckout}
                className="w-full min-h-[54px] px-6 rounded-2xl aura-btn-primary hover:brightness-110 active:scale-[0.99] font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-all shadow-xl"
              >
                <Crown className="w-5 h-5 shrink-0" />
                <span>فتح بوابة الدفع الفعلي • $4.99</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
