import type { LanguageOption } from "../types";

export const WORLD_LANGUAGES: LanguageOption[] = [
  { id: "auto", label: "Auto-Detect (All Languages)", nativeLabel: "Auto · كشف تلقائي", bcp47: "en-US" },
  { id: "Arabic", label: "Arabic", nativeLabel: "العربية", bcp47: "ar-SA", isRtl: true },
  { id: "English", label: "English", nativeLabel: "English", bcp47: "en-US" },
  { id: "French", label: "French", nativeLabel: "Français", bcp47: "fr-FR" },
  { id: "Spanish", label: "Spanish", nativeLabel: "Español", bcp47: "es-ES" },
  { id: "German", label: "German", nativeLabel: "Deutsch", bcp47: "de-DE" },
  { id: "Italian", label: "Italian", nativeLabel: "Italiano", bcp47: "it-IT" },
  { id: "Portuguese", label: "Portuguese", nativeLabel: "Português", bcp47: "pt-PT" },
  { id: "Russian", label: "Russian", nativeLabel: "Русский", bcp47: "ru-RU" },
  { id: "Chinese", label: "Chinese (Simplified)", nativeLabel: "简体中文", bcp47: "zh-CN" },
  { id: "ChineseTraditional", label: "Chinese (Traditional)", nativeLabel: "繁體中文", bcp47: "zh-TW" },
  { id: "Japanese", label: "Japanese", nativeLabel: "日本語", bcp47: "ja-JP" },
  { id: "Korean", label: "Korean", nativeLabel: "한국어", bcp47: "ko-KR" },
  { id: "Turkish", label: "Turkish", nativeLabel: "Türkçe", bcp47: "tr-TR" },
  { id: "Hindi", label: "Hindi", nativeLabel: "हिन्दी", bcp47: "hi-IN" },
  { id: "Urdu", label: "Urdu", nativeLabel: "اردو", bcp47: "ur-PK", isRtl: true },
  { id: "Persian", label: "Persian (Farsi)", nativeLabel: "فارسی", bcp47: "fa-IR", isRtl: true },
  { id: "Pashto", label: "Pashto", nativeLabel: "پښتو", bcp47: "ps-AF", isRtl: true },
  { id: "Kurdish", label: "Kurdish", nativeLabel: "کوردی / Kurdî", bcp47: "ku-IQ", isRtl: true },
  { id: "Hebrew", label: "Hebrew", nativeLabel: "עברית", bcp47: "he-IL", isRtl: true },
  { id: "Indonesian", label: "Indonesian", nativeLabel: "Bahasa Indonesia", bcp47: "id-ID" },
  { id: "Malay", label: "Malay", nativeLabel: "Bahasa Melayu", bcp47: "ms-MY" },
  { id: "Bengali", label: "Bengali", nativeLabel: "বাংলা", bcp47: "bn-BD" },
  { id: "Punjabi", label: "Punjabi", nativeLabel: "ਪੰਜਾਬੀ", bcp47: "pa-IN" },
  { id: "Tamil", label: "Tamil", nativeLabel: "தமிழ்", bcp47: "ta-IN" },
  { id: "Telugu", label: "Telugu", nativeLabel: "తెలుగు", bcp47: "te-IN" },
  { id: "Marathi", label: "Marathi", nativeLabel: "मराठी", bcp47: "mr-IN" },
  { id: "Gujarati", label: "Gujarati", nativeLabel: "ગુજરાતી", bcp47: "gu-IN" },
  { id: "Kannada", label: "Kannada", nativeLabel: "ಕನ್ನಡ", bcp47: "kn-IN" },
  { id: "Malayalam", label: "Malayalam", nativeLabel: "മലയാളം", bcp47: "ml-IN" },
  { id: "Vietnamese", label: "Vietnamese", nativeLabel: "Tiếng Việt", bcp47: "vi-VN" },
  { id: "Thai", label: "Thai", nativeLabel: "ไทย", bcp47: "th-TH" },
  { id: "Filipino", label: "Filipino / Tagalog", nativeLabel: "Filipino", bcp47: "tl-PH" },
  { id: "Dutch", label: "Dutch", nativeLabel: "Nederlands", bcp47: "nl-NL" },
  { id: "Polish", label: "Polish", nativeLabel: "Polski", bcp47: "pl-PL" },
  { id: "Ukrainian", label: "Ukrainian", nativeLabel: "Українська", bcp47: "uk-UA" },
  { id: "Greek", label: "Greek", nativeLabel: "Ελληνικά", bcp47: "el-GR" },
  { id: "Swedish", label: "Swedish", nativeLabel: "Svenska", bcp47: "sv-SE" },
  { id: "Norwegian", label: "Norwegian", nativeLabel: "Norsk", bcp47: "nb-NO" },
  { id: "Danish", label: "Danish", nativeLabel: "Dansk", bcp47: "da-DK" },
  { id: "Finnish", label: "Finnish", nativeLabel: "Suomi", bcp47: "fi-FI" },
  { id: "Czech", label: "Czech", nativeLabel: "Čeština", bcp47: "cs-CZ" },
  { id: "Slovak", label: "Slovak", nativeLabel: "Slovenčina", bcp47: "sk-SK" },
  { id: "Hungarian", label: "Hungarian", nativeLabel: "Magyar", bcp47: "hu-HU" },
  { id: "Romanian", label: "Romanian", nativeLabel: "Română", bcp47: "ro-RO" },
  { id: "Bulgarian", label: "Bulgarian", nativeLabel: "Български", bcp47: "bg-BG" },
  { id: "Serbian", label: "Serbian", nativeLabel: "Српски", bcp47: "sr-RS" },
  { id: "Croatian", label: "Croatian", nativeLabel: "Hrvatski", bcp47: "hr-HR" },
  { id: "Bosnian", label: "Bosnian", nativeLabel: "Bosanski", bcp47: "bs-BA" },
  { id: "Slovenian", label: "Slovenian", nativeLabel: "Slovenščina", bcp47: "sl-SI" },
  { id: "Albanian", label: "Albanian", nativeLabel: "Shqip", bcp47: "sq-AL" },
  { id: "Macedonian", label: "Macedonian", nativeLabel: "Македонски", bcp47: "mk-MK" },
  { id: "Swahili", label: "Swahili", nativeLabel: "Kiswahili", bcp47: "sw-KE" },
  { id: "Amharic", label: "Amharic", nativeLabel: "አማርኛ", bcp47: "am-ET" },
  { id: "Somali", label: "Somali", nativeLabel: "Soomaali", bcp47: "so-SO" },
  { id: "Hausa", label: "Hausa", nativeLabel: "Hausa", bcp47: "ha-NG" },
  { id: "Yoruba", label: "Yoruba", nativeLabel: "Yorùbá", bcp47: "yo-NG" },
  { id: "Igbo", label: "Igbo", nativeLabel: "Igbo", bcp47: "ig-NG" },
  { id: "Zulu", label: "Zulu", nativeLabel: "isiZulu", bcp47: "zu-ZA" },
  { id: "Afrikaans", label: "Afrikaans", nativeLabel: "Afrikaans", bcp47: "af-ZA" },
  { id: "Tamazight", label: "Tamazight / Amazigh", nativeLabel: "ⵜⴰⵎⴰⵣⵉⵖⵜ · Tamazight", bcp47: "ber-MA" },
  { id: "Azerbaijani", label: "Azerbaijani", nativeLabel: "Azərbaycan", bcp47: "az-AZ" },
  { id: "Uzbek", label: "Uzbek", nativeLabel: "Oʻzbek", bcp47: "uz-UZ" },
  { id: "Kazakh", label: "Kazakh", nativeLabel: "Қазақша", bcp47: "kk-KZ" },
  { id: "Kyrgyz", label: "Kyrgyz", nativeLabel: "Кыргызча", bcp47: "ky-KG" },
  { id: "Tajik", label: "Tajik", nativeLabel: "Тоҷикӣ", bcp47: "tg-TJ" },
  { id: "Turkmen", label: "Turkmen", nativeLabel: "Türkmen", bcp47: "tk-TM" },
  { id: "Georgian", label: "Georgian", nativeLabel: "ქართული", bcp47: "ka-GE" },
  { id: "Armenian", label: "Armenian", nativeLabel: "Հայերեն", bcp47: "hy-AM" },
  { id: "Nepali", label: "Nepali", nativeLabel: "नेपाली", bcp47: "ne-NP" },
  { id: "Sinhala", label: "Sinhala", nativeLabel: "සිංහල", bcp47: "si-LK" },
  { id: "Burmese", label: "Burmese", nativeLabel: "မြန်မာ", bcp47: "my-MM" },
  { id: "Khmer", label: "Khmer", nativeLabel: "ខ្មែរ", bcp47: "km-KH" },
  { id: "Lao", label: "Lao", nativeLabel: "ລາວ", bcp47: "lo-LA" },
  { id: "Mongolian", label: "Mongolian", nativeLabel: "Монгол", bcp47: "mn-MN" },
  { id: "Catalan", label: "Catalan", nativeLabel: "Català", bcp47: "ca-ES" },
  { id: "Basque", label: "Basque", nativeLabel: "Euskara", bcp47: "eu-ES" },
  { id: "Galician", label: "Galician", nativeLabel: "Galego", bcp47: "gl-ES" },
  { id: "Irish", label: "Irish", nativeLabel: "Gaeilge", bcp47: "ga-IE" },
  { id: "Welsh", label: "Welsh", nativeLabel: "Cymraeg", bcp47: "cy-GB" },
  { id: "Icelandic", label: "Icelandic", nativeLabel: "Íslenska", bcp47: "is-IS" },
  { id: "Estonian", label: "Estonian", nativeLabel: "Eesti", bcp47: "et-EE" },
  { id: "Latvian", label: "Latvian", nativeLabel: "Latviešu", bcp47: "lv-LV" },
  { id: "Lithuanian", label: "Lithuanian", nativeLabel: "Lietuvių", bcp47: "lt-LT" },
  { id: "Maltese", label: "Maltese", nativeLabel: "Malti", bcp47: "mt-MT" },
];

const RTL_LANG_IDS = new Set([
  "arabic",
  "urdu",
  "persian",
  "farsi",
  "pashto",
  "kurdish",
  "hebrew",
  "sindhi",
  "uyghur",
  "yiddish",
  "dhivehi",
  "سريانية",
  "العربية",
  "اردو",
  "فارسی",
  "پښتو",
  "کوردی",
  "עברית",
]);

export function findLanguageOption(idOrName: string): LanguageOption {
  const clean = (idOrName || "").trim();
  const lower = clean.toLowerCase();
  const iso2 = lower.slice(0, 2);
  const looksLikeCode = /^[a-z]{2}([-_][a-z0-9]+)?$/i.test(clean);

  const matched = WORLD_LANGUAGES.find(
    (l) =>
      l.id.toLowerCase() === lower ||
      l.label.toLowerCase() === lower ||
      l.nativeLabel.toLowerCase() === lower ||
      l.bcp47.toLowerCase() === lower ||
      (looksLikeCode && l.id !== "auto" && l.bcp47.slice(0, 2).toLowerCase() === iso2)
  );
  if (matched) return matched;
  const isRtl =
    RTL_LANG_IDS.has(lower) ||
    containsRtlScript(clean) ||
    (looksLikeCode && ["ar", "ur", "fa", "ps", "ku", "he"].includes(iso2));
  return {
    id: clean || "auto",
    label: clean || "Auto-Detect",
    nativeLabel: clean || "Auto-Detect",
    bcp47: looksLikeCode ? clean : isRtl ? "ar-SA" : "en-US",
    isRtl,
  };
}

export function containsRtlScript(text: string): boolean {
  return /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(text || "");
}

export function isRtlLanguage(langIdOrText: string): boolean {
  if (!langIdOrText) return false;
  const opt = findLanguageOption(langIdOrText);
  if (opt && opt.id !== "auto") return Boolean(opt.isRtl);
  const lower = langIdOrText.trim().toLowerCase();
  return (
    RTL_LANG_IDS.has(lower) ||
    containsRtlScript(langIdOrText) ||
    ["ar", "ur", "fa", "ps", "ku", "he"].includes(lower.slice(0, 2))
  );
}

export function detectScriptLanguageMeta(
  text: string,
  selectedLanguage: string
): { detectedLanguage: string; languageCode: string; isRtl: boolean } {
  const sample = text || "";

  // Distinctive Urdu / Persian / Pashto / Kurdish Arabic-script letters
  if (/[ٹڈڑںےھ]/.test(sample)) {
    return { detectedLanguage: "اردو", languageCode: "ur-PK", isRtl: true };
  }
  if (/[پچژگ]/.test(sample)) {
    return { detectedLanguage: "فارسی", languageCode: "fa-IR", isRtl: true };
  }
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(sample)) {
    return { detectedLanguage: "العربية", languageCode: "ar-SA", isRtl: true };
  }
  if (/[\u0590-\u05FF]/.test(sample)) {
    return { detectedLanguage: "עברית", languageCode: "he-IL", isRtl: true };
  }
  if (/[\u3040-\u30FF]/.test(sample)) {
    return { detectedLanguage: "日本語", languageCode: "ja-JP", isRtl: false };
  }
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(sample)) {
    return { detectedLanguage: "한국어", languageCode: "ko-KR", isRtl: false };
  }
  if (/[\u4E00-\u9FFF]/.test(sample)) {
    return { detectedLanguage: "中文", languageCode: "zh-CN", isRtl: false };
  }
  if (/[\u0400-\u04FF]/.test(sample)) {
    if (/[іїєґ]/i.test(sample)) {
      return { detectedLanguage: "Українська", languageCode: "uk-UA", isRtl: false };
    }
    return { detectedLanguage: "Русский", languageCode: "ru-RU", isRtl: false };
  }
  if (/[\u0900-\u097F]/.test(sample)) {
    return { detectedLanguage: "हिन्दी", languageCode: "hi-IN", isRtl: false };
  }
  if (/[\u0980-\u09FF]/.test(sample)) {
    return { detectedLanguage: "বাংলা", languageCode: "bn-BD", isRtl: false };
  }
  if (/[\u0B80-\u0BFF]/.test(sample)) {
    return { detectedLanguage: "தமிழ்", languageCode: "ta-IN", isRtl: false };
  }
  if (/[\u0E00-\u0E7F]/.test(sample)) {
    return { detectedLanguage: "ไทย", languageCode: "th-TH", isRtl: false };
  }
  if (/[\u0370-\u03FF]/.test(sample)) {
    return { detectedLanguage: "Ελληνικά", languageCode: "el-GR", isRtl: false };
  }
  if (/[\u10A0-\u10FF]/.test(sample)) {
    return { detectedLanguage: "ქართული", languageCode: "ka-GE", isRtl: false };
  }
  if (/[\u0530-\u058F]/.test(sample)) {
    return { detectedLanguage: "Հայերեն", languageCode: "hy-AM", isRtl: false };
  }
  if (/[\u1200-\u137F]/.test(sample)) {
    return { detectedLanguage: "አማርኛ", languageCode: "am-ET", isRtl: false };
  }

  const opt = findLanguageOption(selectedLanguage);
  if (selectedLanguage && selectedLanguage !== "auto") {
    return {
      detectedLanguage: opt.nativeLabel,
      languageCode: opt.bcp47,
      isRtl: Boolean(opt.isRtl),
    };
  }

  if (/[¿¡ñÑáíóú]|\b(hola|gracias|buenos|cómo|puedo|para)\b/i.test(sample)) {
    return { detectedLanguage: "Español", languageCode: "es-ES", isRtl: false };
  }
  if (/[àâçéèêëîïôùûüÿœ]|\b(bonjour|merci|salut|avec|pour|id[ée]e)\b/i.test(sample)) {
    return { detectedLanguage: "Français", languageCode: "fr-FR", isRtl: false };
  }
  if (/[äöüß]|\b(hallo|danke|guten|wie|und|ich)\b/i.test(sample)) {
    return { detectedLanguage: "Deutsch", languageCode: "de-DE", isRtl: false };
  }
  if (/[ğüşöçıİĞÜŞÖÇ]|\b(merhaba|teşekkür|nasılsın|evet|hayır)\b/i.test(sample)) {
    return { detectedLanguage: "Türkçe", languageCode: "tr-TR", isRtl: false };
  }
  if (/[ãõêôáéíóúç]|\b(olá|obrigado|obrigada|tudo|bem|como|você)\b/i.test(sample)) {
    return { detectedLanguage: "Português", languageCode: "pt-PT", isRtl: false };
  }
  if (/\b(ciao|grazie|buongiorno|come|stai)\b/i.test(sample)) {
    return { detectedLanguage: "Italiano", languageCode: "it-IT", isRtl: false };
  }

  return { detectedLanguage: "English", languageCode: "en-US", isRtl: false };
}
