import { ANIMAL_CARDS } from "../data/kidsData";
import { ARABIC_ALPHABET_CARDS } from "../data/alphabetData";
import { KidsLangId } from "../types";
import { preloadTtsBatch } from "./voice";

export const ANIMALS_TTS_STYLE = "Warm, cheerful children's storyteller";

export const KIDS_LANG_BCP47: Record<KidsLangId, string> = {
  Arabic: "ar-SA",
  English: "en-US",
  French: "fr-FR",
  Spanish: "es-ES",
  German: "de-DE",
};

export function resolveKidsLanguageKey(lang: string): KidsLangId {
  if (
    lang === "Arabic" ||
    lang === "French" ||
    lang === "Spanish" ||
    lang === "German" ||
    lang === "English"
  ) {
    return lang;
  }

  // If "auto" or unrecognized, check if system or document is Arabic
  if (typeof document !== "undefined") {
    if (document.documentElement.lang.startsWith("ar") || document.documentElement.dir === "rtl") {
      return "Arabic";
    }
    if (document.documentElement.lang.startsWith("fr")) {
      return "French";
    }
    if (document.documentElement.lang.startsWith("es")) {
      return "Spanish";
    }
  }

  return "Arabic";
}

export function preloadKidsAnimalsDeck(langId: KidsLangId): void {
  const languageCode = KIDS_LANG_BCP47[langId] || "ar-SA";
  preloadTtsBatch([
    ...ANIMAL_CARDS.map((animal) => ({
      text: `${animal.names[langId] || animal.names.English}. ${animal.facts[langId] || animal.facts.English}`,
      languageCode,
      style: ANIMALS_TTS_STYLE,
    })),
    ...ARABIC_ALPHABET_CARDS.slice(0, 8).map((letter) => ({
      text: letter.spokenText[langId] || letter.spokenText.Arabic,
      languageCode,
      style: ANIMALS_TTS_STYLE,
    })),
  ]);
}
