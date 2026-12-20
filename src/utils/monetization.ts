import { AppTab } from "../types";

export const REWARDED_AD_USES = 1;
export const AD_CAMPAIGN_URL = "https://uplcm.com/4/12515777";

export interface SubscriptionPlan {
  id: "daily" | "weekly" | "monthly" | "yearly";
  name: string;
  price: string;
  amountUsd: number;
  periodLabel: string;
  badge?: string;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: "daily",
    name: "اشتراك يومي",
    price: "$2",
    amountUsd: 2,
    periodLabel: "يوم واحد",
  },
  {
    id: "weekly",
    name: "اشتراك أسبوعي",
    price: "$10",
    amountUsd: 10,
    periodLabel: "7 أيام",
  },
  {
    id: "monthly",
    name: "اشتراك شهري",
    price: "$15",
    amountUsd: 15,
    periodLabel: "شهر كامل",
    badge: "الأكثر طلباً",
  },
  {
    id: "yearly",
    name: "اشتراك سنوي",
    price: "$40",
    amountUsd: 40,
    periodLabel: "سنة كاملة (وفر 75%)",
    badge: "توفير فائق 🌟",
  },
];

export const FULL_UNLOCK_PRICE = "$15"; // Default monthly selection

const ACCESS_STORAGE_KEY = "aura_paid_access_v1";
const RECEIPT_STORAGE_KEY = "aura_pro_receipt_v1";

export interface PaymentReceipt {
  transactionId: string;
  amount: string;
  currency: string;
  timestamp: number;
  paymentMethod: "card" | "paypal" | "external";
  cardLast4?: string;
  payerName?: string;
}

export interface AccessState {
  isUnlocked: boolean;
  singleUsesRemaining: number;
  unlockedTabs: AppTab[];
  receipt?: PaymentReceipt | null;
}

declare global {
  interface Window {
    triggerRewardedAd?: () => Promise<boolean | number | void> | boolean | number | void;
    triggerProPurchase?: () => Promise<boolean | void> | boolean | void;
  }
}

/**
 * Validates a credit card number using the standard Luhn algorithm.
 */
export function validateLuhnCardNumber(cardNumber: string): boolean {
  const sanitized = cardNumber.replace(/\D/g, "");
  if (sanitized.length < 13 || sanitized.length > 19) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = sanitized.length - 1; i >= 0; i--) {
    let digit = parseInt(sanitized.charAt(i), 10);

    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }

    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * Validates card expiration format MM/YY and ensures it's in the future.
 */
export function validateCardExpiry(expiry: string): boolean {
  const parts = expiry.trim().split("/");
  if (parts.length !== 2) return false;

  const month = parseInt(parts[0], 10);
  const yearStr = parts[1].trim();

  if (isNaN(month) || month < 1 || month > 12) return false;

  let fullYear = parseInt(yearStr, 10);
  if (isNaN(fullYear)) return false;
  if (yearStr.length === 2) {
    fullYear += 2000;
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-12

  if (fullYear < currentYear) return false;
  if (fullYear === currentYear && month < currentMonth) return false;
  if (fullYear > currentYear + 20) return false;

  return true;
}

/**
 * Opens the ad URL in the user's browser in a new tab/window via a compliant user-gesture click.
 * Complies with Monetag Direct Link policies (clean navigation, no framing or deception).
 */
export function openAdCampaignUrl(url: string = AD_CAMPAIGN_URL): void {
  if (typeof window === "undefined") return;
  try {
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (!win) {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        if (document.body.contains(a)) document.body.removeChild(a);
      }, 300);
    }
  } catch {
    try {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        if (document.body.contains(a)) document.body.removeChild(a);
      }, 300);
    } catch {
      window.location.href = url;
    }
  }
}

export function loadPaymentReceipt(): PaymentReceipt | null {
  try {
    const raw = localStorage.getItem(RECEIPT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.transactionId === "string" &&
      parsed.transactionId.startsWith("TXN-")
    ) {
      return parsed as PaymentReceipt;
    }
  } catch {
    // ignore
  }
  return null;
}

export function savePaymentReceipt(receipt: PaymentReceipt): void {
  try {
    localStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
  } catch {
    // ignore
  }
}

export function clearPaymentReceipt(): void {
  try {
    localStorage.removeItem(RECEIPT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * All features temporarily unlocked free for all users.
 */
export function loadAccessState(): AccessState {
  const receipt = loadPaymentReceipt();
  return {
    isUnlocked: true,
    singleUsesRemaining: 0,
    unlockedTabs: ["cv", "writer", "animals", "vault"],
    receipt,
  };
}

export function saveAccessState(state: AccessState): void {
  try {
    localStorage.setItem(ACCESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
