import { WORLD_LANGUAGES } from "./data/worldLanguages";

export type AppTab = "chat" | "cv" | "writer" | "animals" | "vault";

export type PremiumModuleId = "cv" | "animals" | "vault";

export type SmartWriterMode = "translate" | "summarize" | "email" | "social";

export type SmartWriterTone = "formal" | "friendly" | "persuasive" | "concise";

export interface LanguageOption {
  id: string;
  label: string;
  nativeLabel: string;
  bcp47: string;
  isRtl?: boolean;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = WORLD_LANGUAGES;

export const CV_TARGET_LANGUAGES: Array<{
  id: string;
  nativeLabel: string;
  bcp47: string;
  isRtl?: boolean;
}> = WORLD_LANGUAGES.filter((l) => l.id !== "auto").map((l) => ({
  id: l.id,
  nativeLabel: l.nativeLabel === l.label ? l.nativeLabel : `${l.nativeLabel} · ${l.label}`,
  bcp47: l.bcp47,
  isRtl: l.isRtl,
}));

export const SMART_WRITER_LANGUAGES: Array<{
  id: string;
  nativeLabel: string;
  bcp47: string;
  isRtl?: boolean;
}> = WORLD_LANGUAGES.filter((l) => l.id !== "auto").map((l) => ({
  id: l.id,
  nativeLabel: l.nativeLabel === l.label ? l.nativeLabel : `${l.nativeLabel} · ${l.label}`,
  bcp47: l.bcp47,
  isRtl: l.isRtl,
}));

export type KidsLangId = "Arabic" | "English" | "French" | "Spanish" | "German";

export type VaultCategoryId = "note" | "address" | "diary";

export interface VaultEntry {
  id: string;
  category: VaultCategoryId;
  title: string;
  content: string;
  updatedAt: string;
}

export interface ChatAttachment {
  id: string;
  type: "image" | "document";
  name: string;
  size: number;
  mimeType: string;
  dataUrl: string;
  base64Data: string;
  extractedText?: string;
}

export interface ChatSource {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  attachment?: ChatAttachment;
  sources?: ChatSource[];
  detectedLanguage?: string;
  languageCode?: string;
  isRtl?: boolean;
  timestamp: string;
}

export interface PremiumProductInfo {
  id: PremiumModuleId;
  price: number;
  imagePath: string;
}

export const PREMIUM_PRODUCTS: Record<PremiumModuleId, PremiumProductInfo> = {
  cv: {
    id: "cv",
    price: 10,
    imagePath: "/src/assets/images/cv_builder_hero_1797516611897.jpg",
  },
  animals: {
    id: "animals",
    price: 7,
    imagePath: "/src/assets/images/kids_animals_hero_1797516610606.jpg",
  },
  vault: {
    id: "vault",
    price: 15,
    imagePath: "/src/assets/images/secret_vault_hero_1797516610118.jpg",
  },
};
