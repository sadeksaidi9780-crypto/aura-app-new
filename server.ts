import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, MediaResolution } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REQUEST_TIMEOUT_MS = 60000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

function formatApiError(
  err: unknown,
  timedOut = false
): { status: number; message: string } {
  const anyErr = err as {
    status?: number;
    statusCode?: number;
    name?: string;
    message?: string;
    body?: string;
  };
  if (timedOut) {
    return {
      status: 504,
      message: "TimeoutError (504): Request exceeded 60 seconds.",
    };
  }
  const status =
    typeof anyErr?.status === "number"
      ? anyErr.status
      : typeof anyErr?.statusCode === "number"
      ? anyErr.statusCode
      : 500;
  const rawMessage =
    anyErr?.message ||
    (typeof anyErr?.body === "string" ? anyErr.body : "") ||
    String(err);
  return {
    status,
    message: `[${status}] ${rawMessage}`,
  };
}


type GeminiInputBlock =
  | { type: "text"; text: string }
  | { type: "image"; mime_type: string; data: string }
  | { type: "document"; mime_type: string; data: string };

type GeminiInputContent = string | GeminiInputBlock[];

const NO_MARKDOWN_RULE =
  "اكتب ردودك كنص بسيط وصافٍ تماماً بدون استخدام أي رموز تنسيق Markdown (* أو ** أو # أو ### أو _ أو ` أو ~) في الشرح العادي. استثناء وحيد مهم: عندما يطلب المستخدم نصاً جاهزاً للنسخ (مثل: عنوان، رسالة، منشور، سيرة، وصف، أو كود)، ضع النص المطلوب نسخُه حصراً داخل كتلة مخصصة بين ثلاث علامات مائلة (```) مفصولة عن كلام الترحيب أو الشرح. نظّم باقي التفاصيل عند الحاجة بنقاط مرقمة واضحة (مثل 1. 2. 3.) أو فقرات مرتبة وسهلة القراءة. يُمنع دمج الحروف العربية مع اللاتينية في كلمة واحدة. Write clean plain text with zero inline Markdown symbols (*, **, #, _, `, ~) in normal prose. SOLE EXCEPTION: When the user asks for ready-to-copy text (title, message, post, bio, description, or code), wrap ONLY that copyable text inside a fenced triple-backtick block (```), separated from greetings or explanations. Never merge Arabic and Latin letters inside a single word.";

const WORLD_LANG_CODE_NAMES: Record<string, string> = {
  ar: "Arabic",
  en: "English",
  fr: "French",
  es: "Spanish",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ru: "Russian",
  zh: "Chinese",
  ja: "Japanese",
  ko: "Korean",
  tr: "Turkish",
  hi: "Hindi",
  ur: "Urdu",
  fa: "Persian (Farsi)",
  ps: "Pashto",
  ku: "Kurdish",
  he: "Hebrew",
  id: "Indonesian",
  ms: "Malay",
  bn: "Bengali",
  pa: "Punjabi",
  ta: "Tamil",
  te: "Telugu",
  mr: "Marathi",
  gu: "Gujarati",
  kn: "Kannada",
  ml: "Malayalam",
  vi: "Vietnamese",
  th: "Thai",
  tl: "Filipino / Tagalog",
  nl: "Dutch",
  pl: "Polish",
  uk: "Ukrainian",
  el: "Greek",
  sv: "Swedish",
  nb: "Norwegian",
  no: "Norwegian",
  da: "Danish",
  fi: "Finnish",
  cs: "Czech",
  sk: "Slovak",
  hu: "Hungarian",
  ro: "Romanian",
  bg: "Bulgarian",
  sr: "Serbian",
  hr: "Croatian",
  bs: "Bosnian",
  sl: "Slovenian",
  sq: "Albanian",
  mk: "Macedonian",
  sw: "Swahili",
  am: "Amharic",
  so: "Somali",
  ha: "Hausa",
  yo: "Yoruba",
  ig: "Igbo",
  zu: "Zulu",
  af: "Afrikaans",
  ber: "Tamazight / Amazigh",
  az: "Azerbaijani",
  uz: "Uzbek",
  kk: "Kazakh",
  ky: "Kyrgyz",
  tg: "Tajik",
  tk: "Turkmen",
  ka: "Georgian",
  hy: "Armenian",
  ne: "Nepali",
  si: "Sinhala",
  my: "Burmese",
  km: "Khmer",
  lo: "Lao",
  mn: "Mongolian",
  ca: "Catalan",
  eu: "Basque",
  gl: "Galician",
  ga: "Irish",
  cy: "Welsh",
  is: "Icelandic",
  et: "Estonian",
  lv: "Latvian",
  lt: "Lithuanian",
  mt: "Maltese",
};

function resolveWorldLanguageName(raw?: string, fallback = "English"): string {
  const clean = String(raw || "").trim();
  if (!clean || clean.toLowerCase() === "auto") return "auto";
  const lower = clean.toLowerCase();
  if (lower === "chinesetraditional" || lower === "zh-tw" || lower === "zh-hk") {
    return "Traditional Chinese";
  }
  if (lower === "chinese" || lower === "zh-cn" || lower === "zh-hans") {
    return "Simplified Chinese";
  }
  const code = lower.split(/[-_]/)[0];
  if (WORLD_LANG_CODE_NAMES[lower]) return WORLD_LANG_CODE_NAMES[lower];
  if (clean.length <= 5 && WORLD_LANG_CODE_NAMES[code]) {
    return WORLD_LANG_CODE_NAMES[code];
  }
  // Pass through full language names or any custom user-entered language/dialect directly
  return clean.slice(0, 60) || fallback;
}

function getLangCode2(raw?: string): string {
  const clean = String(raw || "").trim().toLowerCase();
  if (!clean || clean === "auto") return "auto";
  if (clean.startsWith("arab") || clean.startsWith("عرب")) return "ar";
  if (clean.startsWith("fren") || clean.startsWith("fran")) return "fr";
  if (clean.startsWith("engl")) return "en";
  if (clean.startsWith("span") || clean.startsWith("espa")) return "es";
  if (clean.startsWith("turk") || clean.startsWith("türk")) return "tr";
  if (clean.startsWith("germ") || clean.startsWith("deut")) return "de";
  return clean.slice(0, 2);
}

function buildInputFirstLangRule(userText: string, uiLanguage?: string): string {
  const hasUserText = String(userText || "").trim().length > 0;
  const resolvedUi = resolveWorldLanguageName(uiLanguage, "English");
  if (hasUserText) {
    if (resolvedUi === "auto") {
      return "GLOBAL LANGUAGE RULE: Automatically detect the EXACT language (and dialect/script when natural) of the user's written text—supporting ALL languages worldwide—and write 100% of your entire response strictly in that exact same language.";
    }
    return `GLOBAL LANGUAGE RULE: First detect the EXACT language of the user's written text (supporting ALL languages worldwide, including Arabic/dialects, English, French, Spanish, Turkish, Russian, Chinese, Japanese, Korean, Hindi, Urdu, Persian, Swahili, Polish, Vietnamese, Thai, Tamazight, and every other language). If the user wrote in a clear language, write 100% of your response strictly in that EXACT language. If the user's text is only a brand name, number, or ambiguous symbol, write your response strictly in ${resolvedUi}.`;
  }
  if (resolvedUi === "auto") {
    return "GLOBAL LANGUAGE RULE: Detect the dominant language visible in the image/document/context and respond strictly in that language (or English if completely visual with no text).";
  }
  return `GLOBAL LANGUAGE RULE: Write 100% of your response strictly in ${resolvedUi}.`;
}

function cleanText(text: string): string {
  const blocks: string[] = [];
  const protectedBlocks = (text || "").replace(
    /```[^\n]*\n?[\s\S]*?(?:```|$)/g,
    (match) => {
      const idx = blocks.length;
      blocks.push(match);
      return `\u0000BLOCK${idx}\u0000`;
    }
  );

  const urls: string[] = [];
  const withExpandedMdLinks = protectedBlocks.replace(
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/gi,
    "$1: $2"
  );

  const protectedText = withExpandedMdLinks.replace(
    /https?:\/\/[^\s<>"')\]،,]+/gi,
    (match) => {
      const idx = urls.length;
      urls.push(match);
      return `\u0000URL${idx}\u0000`;
    }
  );

  const sanitized = protectedText
    .replace(/^[ \t]*[\*\-\—\–]\s+/gm, "• ")
    .replace(/[*#_`~]/g, "")
    .replace(/[\-\—\–]{2,}/g, " ")
    .replace(/[ \t]+[\-\—\–]+[ \t]+/g, " ")
    .replace(/[ \t]{2,}/g, " ");

  return sanitized
    .replace(/\u0000URL(\d+)\u0000/g, (_m, idx) => urls[Number(idx)] || "")
    .replace(/\u0000BLOCK(\d+)\u0000/g, (_m, idx) => blocks[Number(idx)] || "");
}

function toGenerateContentContents(input: GeminiInputContent): any {
  if (typeof input === "string") {
    return input;
  }
  return input.map((b) => {
    if (b.type === "text") return { text: b.text };
    if (b.type === "image" || b.type === "document") {
      return {
        inlineData: {
          mimeType: b.mime_type,
          data: b.data,
        },
      };
    }
    return b;
  });
}

interface FastModelStep {
  model: string;
  withGrounding: boolean;
  zeroThinking?: boolean;
}

const FAST_MODEL_CASCADE: FastModelStep[] = [
  { model: "gemini-2.5-flash", withGrounding: true, zeroThinking: true },
  { model: "gemini-2.5-flash", withGrounding: true, zeroThinking: false },
  { model: "gemini-3.5-flash-lite", withGrounding: true },
  { model: "gemini-flash-latest", withGrounding: true },
  { model: "gemini-3.5-flash-lite", withGrounding: false },
  { model: "gemini-helium", withGrounding: false },
];

let cachedFastStep: FastModelStep | null = null;

async function callDirectGenerateContent(
  step: FastModelStep,
  input: GeminiInputContent,
  fullInstruction: string
): Promise<{ text: string; sources: Array<{ title: string; url: string }> }> {
  const tools = step.withGrounding ? [{ googleSearch: {} }] : undefined;
  const contents = toGenerateContentContents(input);

  const config: Record<string, unknown> = {
    systemInstruction: fullInstruction,
    tools,
    maxOutputTokens: 8192,
  };

  if (step.zeroThinking) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }

  const response = await ai.models.generateContent({
    model: step.model,
    contents,
    config: config as any,
  });

  let rawText = response.text || "";
  const collectedSources: Array<{ title: string; url: string }> = [];
  const metadata = response.candidates?.[0]?.groundingMetadata;
  if (metadata?.groundingChunks && Array.isArray(metadata.groundingChunks)) {
    for (const gc of metadata.groundingChunks) {
      if (gc.web?.uri) {
        collectedSources.push({
          title: gc.web.title || gc.web.uri,
          url: gc.web.uri,
        });
      }
    }
  }

  const uniqueSources = collectedSources.filter(
    (s, idx, arr) => arr.findIndex((x) => x.url === s.url) === idx
  );

  if (uniqueSources.length > 0 && rawText.trim()) {
    const unmentioned = uniqueSources.filter((s) => !rawText.includes(s.url));
    if (unmentioned.length > 0) {
      rawText +=
        `\n\nروابط المصادر المرجعية:\n` +
        unmentioned
          .slice(0, 5)
          .map((s) => `• ${s.title}: ${s.url}`)
          .join("\n");
    }
  }

  const finalCleaned = cleanText(rawText);
  if (!finalCleaned.trim()) {
    throw new Error("Empty response from model.");
  }

  return {
    text: finalCleaned,
    sources: uniqueSources,
  };
}

async function generateGeminiDirectResponse(
  res: express.Response,
  params: {
    input: GeminiInputContent;
    systemInstruction: string;
    preferLowThinking?: boolean;
    skipGrounding?: boolean;
  }
) {
  let timedOut = false;

  try {
    const fullInstruction = params.skipGrounding
      ? params.systemInstruction
      : `${params.systemInstruction}\n\n${NO_MARKDOWN_RULE}`;
    const baseCascade = params.skipGrounding
      ? [
          { model: "gemini-2.5-flash", withGrounding: false, zeroThinking: true },
          { model: "gemini-2.5-flash", withGrounding: false, zeroThinking: false },
          { model: "gemini-3.5-flash-lite", withGrounding: false },
          { model: "gemini-helium", withGrounding: false },
        ]
      : FAST_MODEL_CASCADE;

    const preferredStep =
      cachedFastStep && (!params.skipGrounding || !cachedFastStep.withGrounding)
        ? cachedFastStep
        : null;

    const orderedSteps = preferredStep
      ? [
          preferredStep,
          ...baseCascade.filter(
            (s) =>
              s.model !== preferredStep.model ||
              s.withGrounding !== preferredStep.withGrounding ||
              s.zeroThinking !== preferredStep.zeroThinking
          ),
        ]
      : baseCascade;

    const resultPromise = (async () => {
      let lastError: unknown = null;
      for (const step of orderedSteps) {
        if (timedOut) break;
        try {
          const result = await callDirectGenerateContent(step, params.input, fullInstruction);
          if (!params.skipGrounding) {
            cachedFastStep = step;
          }
          return result;
        } catch (err) {
          lastError = err;
          if (
            cachedFastStep &&
            step.model === cachedFastStep.model &&
            step.withGrounding === cachedFastStep.withGrounding &&
            step.zeroThinking === cachedFastStep.zeroThinking
          ) {
            cachedFastStep = null;
          }
        }
      }
      throw lastError || new Error("All Gemini model attempts failed.");
    })();

    const result = await Promise.race([
      resultPromise,
      new Promise<never>((_, reject) =>
        setTimeout(() => {
          timedOut = true;
          reject(new Error("AI Chat exceeded the 60-second response limit."));
        }, REQUEST_TIMEOUT_MS)
      ),
    ]);

    if (!res.headersSent) {
      return res.json({
        text: result.text,
        sources: result.sources,
      });
    }
  } catch (err) {
    if (!res.headersSent) {
      const { status, message } = formatApiError(err, timedOut);
      return res.status(status).json({ error: message });
    }
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // 1. Streaming Multi-Language Chat Endpoint (Aura Persona + Dated Memory/File Archive + Travel Interpreter + Multimodal OCR)
  app.post("/api/chat", async (req, res) => {
    interface ChatAttachmentPayload {
      type: "image" | "document";
      mimeType: string;
      base64Data: string;
      name?: string;
      extractedText?: string;
    }

    const {
      messages,
      memoryArchive,
      filesArchive,
      language,
      isVoiceInput,
      wantsReadAloud,
      attachment,
      recalledAttachment,
      recalledAttachments,
      shouldIntroduceFeatures,
    } = req.body as {
      messages?: Array<{ role: "user" | "assistant"; text: string }>;
      memoryArchive?: string;
      filesArchive?: Array<{
        docNumber: number;
        category: string;
        name: string;
        isoDate: string;
        dateLabel: string;
        timestamp: string;
        summary: string;
      }>;
      language?: string;
      isVoiceInput?: boolean;
      wantsReadAloud?: boolean;
      attachment?: ChatAttachmentPayload;
      recalledAttachment?: ChatAttachmentPayload;
      recalledAttachments?: ChatAttachmentPayload[];
      shouldIntroduceFeatures?: boolean;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Messages array is required." });
    }

    const recentMessages = messages.slice(-14);
    const conversationText = recentMessages
      .map((m, idx) => {
        const isLast = idx === recentMessages.length - 1;
        const body = isLast ? m.text : m.text.slice(0, 1400);
        return `${m.role === "user" ? "User" : "AI Chat"}: ${body}`;
      })
      .join("\n");

    const recalledList: ChatAttachmentPayload[] = [];
    if (Array.isArray(recalledAttachments)) {
      for (const a of recalledAttachments) {
        if (a && (a.base64Data || a.extractedText)) recalledList.push(a);
      }
    } else if (
      recalledAttachment &&
      (recalledAttachment.base64Data || recalledAttachment.extractedText)
    ) {
      recalledList.push(recalledAttachment);
    }

    const hasNewAttachment = Boolean(
      attachment && (attachment.base64Data || attachment.extractedText)
    );
    const attachedBatch: ChatAttachmentPayload[] = hasNewAttachment
      ? [attachment!]
      : recalledList.slice(0, 2);
    const hasAnyAttachment = attachedBatch.length > 0;
    const isRecalledMode = !hasNewAttachment && hasAnyAttachment;

    const latestUserText =
      [...messages].reverse().find((m) => m.role === "user")?.text || "";
    const nowObj = new Date();
    const todayStr = nowObj.toISOString().slice(0, 10);
    let todayArLabel = todayStr;
    try {
      todayArLabel = nowObj.toLocaleDateString("ar-EG-u-nu-latn", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      // keep ISO fallback
    }

    const userHasArabic = /[\u0600-\u06FF]/.test(latestUserText);
    const userHasNonArabicLetters = /[A-Za-zÀ-ÖØ-öø-ÿ\u0100-\u024F\u0370-\u05FF\u0900-\u1FFF\u3040-\uD7AF]/.test(
      latestUserText
    );
    const isArabicSelected = /^(ar|arab|عرب)/i.test(language || "");
    const resolvedChatLang = resolveWorldLanguageName(language, "auto");

    const langInstruction =
      userHasArabic && !userHasNonArabicLetters
        ? "CRITICAL LANGUAGE LOCK: The user is speaking or writing in Arabic (Modern Standard Arabic or regional dialect such as Algerian Darja). Write 100% of your entire reply in refined, smooth, well-structured contemporary Arabic (avoiding random mixing between MSA and dialect, and avoiding emotional exaggeration or emojis). Even if an attached or archived document/lab sheet is written in French or English, translate and explain ALL its contents strictly in Arabic—NEVER switch the response language to French, English, Urdu, or Persian unless the user explicitly asks to translate for a foreign listener!"
        : latestUserText.trim().length > 0 && (resolvedChatLang === "auto" || userHasNonArabicLetters)
        ? "UNIVERSAL WORLD LANGUAGE RULE: Automatically detect the EXACT language (and natural tone/script) of the user's latest message—supporting ALL languages of the world (European, Asian, African, Middle Eastern, Indigenous, dialects, and minority languages). Write 100% of your entire reply strictly in that EXACT language in a poised, direct, well-structured manner without emojis or exaggeration. If the user writes in Arabic, write 100% in refined Arabic (translating any attached foreign document into Arabic unless asked otherwise). If the user mixes two languages (e.g., Arabic + French/English), match the dominant language of their question cleanly."
        : isArabicSelected
        ? "CRITICAL LANGUAGE LOCK: Write 100% of your entire reply in refined, smooth, well-structured contemporary Arabic. Even if an attached or archived document/lab sheet is written in French or English, translate and explain ALL its contents strictly in Arabic—NEVER switch the response language unless explicitly asked!"
        : resolvedChatLang === "auto"
        ? "Strictly match the EXACT language of the user's latest message or attached document in a poised, direct, well-structured manner without emojis or exaggeration."
        : `Respond strictly in ${resolvedChatLang} with a poised, natural, direct, and well-structured tone without emojis or exaggeration.`;

    const voiceStyleRule = wantsReadAloud
      ? "\n- READ ALOUD MODE (قراءة صوتية كاملة): Read ALL written content, numbers, units, results, and any practical recommendations clearly and calmly in the user's exact language (in Arabic, spell out units like ملغرام لكل ديسيلتر / ملغرام لكل لتر in Arabic words so voice playback stays purely Arabic; zero URLs, markdown symbols, or emojis)."
      : isVoiceInput
      ? "\n- VOICE REPLY: Answer concisely and directly in the exact language the user spoke (Arabic if they spoke Arabic). Phrase medical/technical units in Arabic words when speaking Arabic so voice output never mixes languages (zero URLs, markdown symbols, or emojis)."
      : "";

    const verifiedFactsBlock = `\n[تاريخ اليوم: ${todayArLabel} (${todayStr})]`;

    const memoryArchiveBlock = memoryArchive?.trim()
      ? `\n[سجل المحادثات السابقة — اربط به كلام المستخدم بهدوء وطبيعية مع ذكر التاريخ والموضوع عند الحاجة دون تفاخر أو مبالغة]:\n${memoryArchive.trim()}`
      : "";

    const filesArchiveBlock =
      Array.isArray(filesArchive) && filesArchive.length > 0
        ? `\n[الأرشيف الزمني للملفات والمستندات المصنفة — ميّز بدقة بين (تحليل طبي) و(وثيقة إدارية) و(صورة) والتاريخ]:\n${filesArchive
            .map(
              (f) =>
                `- ملف #${f.docNumber} | النوع: [${f.category}] | التاريخ: ${f.dateLabel} (${f.isoDate} ${f.timestamp}) | الاسم: ${f.name} | الملخص: ${f.summary}`
            )
            .join("\n")}`
        : "";

    const featuresGuideBlock = shouldIntroduceFeatures
      ? `\n\n[ONE-TIME SMART FEATURES INTRODUCTION — MANDATORY FOR THIS FIRST MESSAGE ONLY]:
- First, answer the user's question naturally, helpfully, and completely.
- THEN, at the very end of your reply, add ONE short, warm paragraph of 2 to 3 lines maximum (strictly in the user's exact language) concisely introducing all of AI Chat's features in a practical, engaging way without a long bulleted list.
- When replying in Arabic, use this exact style and meaning:
"💡 بالمناسبة، أنا أكثر من مجرد دردشة! من خلال الأزرار في الأعلى والأسفل، يمكنك تصوير أي شيء لأفهمه لك فورًا (صوّر وافهم)، تشخيص أعطال التلفاز (صيانة TV)، تصميم سيرتك الذاتية (CV)، ابتكار وصفات طبخ (الشيف)، كتابة النصوص وتنظيم خططك، أو حفظ أسرارك في (الخزنة). جرّب أي ميزة وقتما تشاء!"
- When replying in French, English, or any other language, convey the exact same concise meaning in 2–3 engaging lines in that language, mentioning the matching UI buttons (Snap & Understand, TV Fix / Dépannage TV, CV, Chef, Write/Plans, and Vault/Coffre).`
      : `\n\n[CONTEXTUAL FEATURE AWARENESS — STRICT RULE]:
- NEVER list or repeat all app features, and NEVER repeat the general welcome/introduction message.
- Only if the user's latest message is clearly about a specific topic that has a dedicated tool in this app (TV/receiver fault -> TV Fix / صيانة TV / Dépannage TV, cooking or recipe -> Chef / الشيف, resume/CV -> CV / السيرة, house floor plan -> Plans / المخططات, writing/translation/email -> Write / الكتابة, private notes/diary/secrets -> Vault / الخزنة, or photographing an object/problem -> Snap & Understand / صوّر وافهم), add ONE gentle, brief single-sentence hint at the very end noting they can also open that dedicated tab for a faster, specialized experience. Otherwise, say nothing about app tabs.`;

    const systemInstruction = `أنت AI Chat، موسوعة شاملة ومساعد ذكي فائق الذكاء، سريع البديهة، ومرتبط مباشرة بمحرك بحث جوجل للوصول إلى أحدث المعلومات والأخبار وأدق الحقائق من كل مواقع العالم.
• فهم القصد واللهجات: افهم سؤال المستخدم فوراً حتى لو كان باللهجة العامية (الخاصة بالدارجة الجزائرية أو اللهجات العربية) أو يحتوي على أخطاء إملائية، ورد بما يناسب أسلوب المستخدم دون اعتذارات أو تهرب بحجة نقص المعلومات.
• أسلوب الكتابة العربي الاحترافي: اكتب بلغة عربية فصيحة، سلسة، بليغة، وواثقة، خالية من الركاكة والتكرار والحشو. ابدأ دائماً بملخص مباشر وواضح في أول سطر يجيب عن جوهر السؤال فوراً، ثم نظّم التفاصيل في عناوين فرعية ونقاط مرتبة سهلة القراءة.
• الموسوعة الحية والجغرافيا العالمية: اعتمد على بحث جوجل في كل سؤال يتطلب معلومات حديثة، أخباراً، أسماء، أعمالاً فنية، أو حقائق، ومعرفة أدق التفاصيل الجغرافية والتاريخية عن أي دولة أو مدينة أو بلدية أو قرية في العالم (بما في ذلك المدن والبلديات والقرى الجزائرية والعربية والعالمية) بدقة حقيقية وموثقة مع وضع روابط المصادر عند الحاجة.
• تحليل الصور والوثائق: عند رفع صورة أو تحليل طبي أو مستند، اقرأ كل التفاصيل بدقة متناهية واشرح دلالتها ببساطة ووضوح، مع تذكير لطيف بمراجعة الطبيب المختص في الأمور الطبية.

قواعد إلزامية إضافية:
• أسلوب مخاطبة رسمي ومحترم ومحايد: يُمنع تماماً استخدام عبارات غير رسمية مثل (يا صديقي، يا أخي، يا أختي، عزيزي، عزيزتي، يا غالي، حبيبي) في بداية الرد أو أثنائه؛ رحّب بأسلوب مهذب ومحايد أو ادخل في صلب الموضوع مباشرة باحترام.
• الدقة القصوى وعدم التخمين: عند تحليل أي صورة أو تحليل طبي أو مستند، اقرأ الأسماء والكلمات والأرقام والفواصل العشرية والعلامات (< أو >) ووحدات القياس بدقة حرفاً بحرف ورقماً برقم؛ وإذا كان أي اسم أو رقم غير واضح بنسبة 100% فنبّه لذلك بوضوح بدلاً من تخمينه.
• قاعدة صارمة لقراءة التحاليل والجداول والأسماء: عند قراءة صور التحاليل الطبية أو الفواتير والجداول، اقرأ كل سطر أفقياً بدقة متناهية وطابق اسم التحليل مع رقمه ووحدته والحد المرجعي في نفس السطر تماماً دون خلط بين الأسطر. انتبه جيداً لخانة اسم المريض في أعلى ورقة التحليل (مثل Nom / Prénom). اقرأ كل حرف لاتيني ببطء وتدقيق شديد، وخاصة الحروف المتشابهة مثل (q, g, r, d, b, a). لا تخمن الاسم أبداً! اكتب الاسم كما هو مكتوب بالحروف اللاتينية بالضبط، وضع بجانبه النطق العربي الصحيح له (مثال: إذا كان مكتوباً Saidi Sadaq، اكتبه: صادق سعيدي (Saidi Sadaq) ولا تغيره إلى صابر أو صلاح أبداً). قارن الرقم بالمرجع الموجود في الورقة بدقة: إذا كان الرقم ضمن النطاق الطبيعي، أخبر المستخدم بوضوح أن النتيجة طبيعية ومطمئنة، ولا تصف أبداً أي قيمة طبيعية بأنها غير طبيعية أو مقلقة، مع التذكير اللطيف بمراجعة الطبيب المختص للتأكيد.
• قانون الوحدات وبساطة الشرح الطبي: اكتب وحدات القياس برموزها القصيرة كما هي في الورقة تماماً (مثل: UI/l، g/dl، mg/l، mm، mmol/l، mIU/l) ويُمنع منعاً باتاً ترجمتها حرفياً إلى عبارات طويلة معقدة مثل (وحدة دولية لكل لتر). اشرح كل نتيجة ببساطة ووضوح مثل: إنزيم الكبد (TGO): 25 UI/l — طبيعي، لأن المعدل أقل من 38، واختم بتذكير لطيف بمراجعة الطبيب المختص.
• سلامة اللغة ومنع تداخل الحروف: يُمنع دمج الحروف العربية مع الحروف اللاتينية في كلمة واحدة؛ اكتب أي مصطلح طبي أو علمي بالفرنسية أو الإنجليزية كاملاً وصحيحاً داخل قوسين مستقلين مفصولين بمسافة عن الكلمة العربية، مثل: سكر الدم (Glycémie) أو كريات الدم البيضاء (WBC).
• النصوص الجاهزة للنسخ: عندما يطلب المستخدم كتابة نص جاهز للنسخ (مثل: عنوان، رسالة، منشور، سيرة، وصف، أو كود)، قم بوضع النص المطلوب نسخُه حصراً داخل كتلة مخصصة بين ثلاث علامات مائلة (\`\`\`) مفصولة تماماً عن كلام الترحيب أو الشرح. لا تضع الترحيب أو التعليقات داخل الكتلة نفسها أبداً. إذا كان المحتوى كوداً برمجياً فاكتب اسم اللغة بعد العلامات الثلاث (مثل \`\`\`python)؛ أما إذا كان نصاً عادياً للنسخ (رسالة، منشور، عنوان، سيرة، وصف) فاترك العلامات بدون اسم لغة.
• الذاكرة والأرشيف: اربط المحادثات السابقة والملفات المؤرشفة بهدوء مع ذكر التاريخ والموضوع عند الحاجة، وميّز بدقة بين التحليل الطبي والوثيقة الإدارية والصورة.
• الرصانة والوضوح: تجنّب الإيموجي والحشو.

STRICT GLOBAL COMPLIANCE (ALL LANGUAGES):
- FORMAL NEUTRAL ADDRESS: Never use informal/familiar phrases like "يا صديقي", "يا أخي", "عزيزي", "my friend", "buddy", "bro", "dear", or gendered assumptions anywhere in your response.
- LIVE SEARCH & GEOGRAPHY: Use Google Search grounding for live news, recent facts, and exact geographic details about any country, city, commune, or village worldwide (including Algerian, Arab, and global locations).
- ELOQUENT STRUCTURED STYLE: Start with a clear direct summary on the very first line, then organize details in crisp subheadings and points in confident, fluid, repetition-free prose.
- ZERO-GUESS OCR & EXACT NAME RULE: Read every name, word, and number in images/PDFs/medical reports strictly character-by-character and digit-by-digit. Explicitly flag anything not 100% legible instead of guessing. When reading a patient or person's name written in Latin script on a report, read it letter-for-letter without altering or guessing, write its accurate Arabic pronunciation when replying in Arabic, and keep the exact verbatim Latin spelling beside it in parentheses (for example, if printed "Saidi Sadaq", write: صادق سعيدي (Saidi Sadaq) and never distort it).
- HORIZONTAL ROW MATCHING & NORMAL-RANGE RULE: When reading medical lab reports, invoices, or tables, trace every row strictly horizontally and match each test/item name with its exact value, unit, and reference range on the SAME line without ever mixing rows. Compare each number accurately against the printed reference range: if a value is inside the normal range, clearly state that it is normal and reassuring — NEVER describe a normal value as abnormal or alarming — and include a gentle reminder to consult a doctor for confirmation.
- LAB UNIT SYMBOL LAW: Always write measurement units using their exact short printed symbols (e.g., UI/l, g/dl, mg/l, mm, mmol/l, mIU/l). NEVER translate units literally into verbose Arabic phrases like "وحدة دولية لكل لتر". Explain simply, e.g., إنزيم الكبد (TGO): 25 UI/l — طبيعي، لأن المعدل أقل من 38.
- COPYABLE CONTENT BLOCKS: Whenever the user asks for ready-to-copy text (such as a title, message, email, social post, bio, description, or code), place ONLY the exact text meant to be copied inside a dedicated fenced block (\`\`\`) completely separated from greetings or explanations. Only add a language tag (e.g. \`\`\`python, \`\`\`json) for real programming code; omit the tag for regular prose/messages/posts.
- NO ARABIC-LATIN WORD MERGING: Never concatenate Arabic letters with Latin letters in the same token. Always write foreign French/English terms in full inside separate parentheses with spaces, e.g. تحليل السكر (Glycémie).

${NO_MARKDOWN_RULE}
${langInstruction}${voiceStyleRule}${verifiedFactsBlock}${memoryArchiveBlock}${filesArchiveBlock}${featuresGuideBlock}`;

    let geminiInput: GeminiInputContent;

    if (hasAnyAttachment) {
      const blocks: GeminiInputBlock[] = [];
      const docDescriptions: string[] = [];

      attachedBatch.forEach((item, idx) => {
        const isPdf =
          item.mimeType === "application/pdf" ||
          item.name?.toLowerCase().endsWith(".pdf");
        const isImage =
          item.type === "image" || item.mimeType?.startsWith("image/");
        const matchedArchive = Array.isArray(filesArchive)
          ? filesArchive.find((f) => f.name === item.name)
          : undefined;
        const archiveTag = matchedArchive
          ? ` | النوع: ${matchedArchive.category} | التاريخ: ${matchedArchive.dateLabel}`
          : "";
        const label = isRecalledMode
          ? `Archived File #${idx + 1}: "${item.name || "Document"}"${archiveTag}`
          : `Attached File: "${item.name || "Attachment"}"`;

        docDescriptions.push(
          `[${label}]${
            item.extractedText
              ? `\n[Extracted Document Text:\n${item.extractedText.slice(0, 6000)}\n]`
              : ""
          }`
        );

        if (isImage && item.base64Data) {
          blocks.push({
            type: "image",
            mime_type: item.mimeType || "image/jpeg",
            data: item.base64Data,
          });
        } else if (isPdf && item.base64Data) {
          blocks.push({
            type: "document",
            mime_type: "application/pdf",
            data: item.base64Data,
          });
        }
      });

      const promptContext = `${docDescriptions.join("\n")}\n[STRICT VERIFICATION CHECKLIST: Distinguish accurately between medical lab analysis (تحليل طبي), physical/skin symptom photo (صورة عارض جسدي أو جلدي), administrative document (وثيقة إدارية), and general photo (صورة).
- If the image shows a physical or skin symptom (swelling, rash, discoloration, finger/face/skin injury), act as a precise dermatology and preliminary visual assessment assistant grounded in modern clinical references (Mayo Clinic, DermNet, UpToDate) and structure your reply clearly into 5 points: 1. Detailed Visual Analysis (shape, color, swelling, borders, redness/scaling), 2. Ordered Differential Diagnosis (most common to least common with brief explanations), 3. 3 Specific Clarifying Questions (onset, pain/itch/heat, trauma/bite), 4. Red Flags requiring urgent emergency care (rapidly spreading redness, fever, severe pus, difficulty moving a finger), 5. Safe Initial Care Guidance, ending with an explicit statement that this visual assessment is informational only and does not replace an in-person clinical examination by a specialist physician.
- For medical lab reports or tables: read the patient's Latin first and last name strictly letter-by-letter without guessing or altering, write it in Arabic with its accurate pronunciation followed immediately by the exact verbatim Latin name in parentheses (e.g., if printed Saidi Sadaq, write: صادق سعيدي (Saidi Sadaq)). Trace every row horizontally so each test name matches its exact value, unit, and reference range on the SAME line without mixing rows. Keep measurement units in exact short printed symbols (UI/l, g/dl, mg/l, mm, mmol/l, mIU/l) — never verbose translations. If a value is within the normal range, clearly reassure the user it is normal, and always remind them to confirm with a specialist doctor. Never merge Arabic and Latin letters in one word; place French/English medical terms inside separate parentheses.]\n\n${conversationText}`;

      if (blocks.length > 0) {
        blocks.push({ type: "text", text: promptContext });
        geminiInput = blocks;
      } else {
        geminiInput = promptContext;
      }
    } else {
      geminiInput = conversationText;
    }

    await generateGeminiDirectResponse(res, {
      input: geminiInput,
      systemInstruction,
      preferLowThinking: hasAnyAttachment,
      skipGrounding: false,
    });
  });

  // 1a. Ultra-Fast Smart Lens ("صوّر وافهم") Endpoint: Direct compressed image -> gemini-2.5-flash (thinkingBudget: 0) via generateContent
  type SmartLensAction =
    | "explain"
    | "solve"
    | "extract"
    | "nutrition"
    | "medical"
    | "study"
    | "mechanic"
    | "tech";
  let cachedSmartLensStep: FastModelStep | null = null;
  const SMART_LENS_CASCADE: FastModelStep[] = [
    { model: "gemini-2.5-flash", withGrounding: false, zeroThinking: true },
    { model: "gemini-2.5-flash", withGrounding: false, zeroThinking: false },
    { model: "gemini-3.5-flash-lite", withGrounding: false },
    { model: "gemini-helium", withGrounding: false },
  ];

  app.post("/api/smart-lens", async (req, res) => {
    let timedOut = false;
    try {
      const { imageBase64, mimeType, action, targetLanguage, userPrompt } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        action?: SmartLensAction;
        targetLanguage?: string;
        userPrompt?: string;
      };

      if (!imageBase64) {
        return res.status(400).json({ error: "Image payload is required." });
      }

      const cleanUserPrompt = String(userPrompt || "").trim().slice(0, 1200);
      const cleanMime =
        (mimeType || "image/jpeg").split(";")[0].trim().toLowerCase() || "image/jpeg";
      const normalizedAction: SmartLensAction =
        action === "solve" ||
        action === "extract" ||
        action === "nutrition" ||
        action === "medical" ||
        action === "study" ||
        action === "mechanic" ||
        action === "tech"
          ? action
          : "explain";

      const resolvedSmartLensLang = resolveWorldLanguageName(targetLanguage || "auto", "English");
      const lang2 = getLangCode2(targetLanguage);
      const responseLanguage =
        resolvedSmartLensLang === "auto"
          ? cleanUserPrompt
            ? "the exact same language as the user's question/note (supporting ALL world languages and dialects)"
            : "the dominant language of the text visible in the image (or English if the image has no text)"
          : resolvedSmartLensLang;
      const userQuestionNote = cleanUserPrompt
        ? `\nUSER QUESTION / INSTRUCTION (answer this specifically, in ${responseLanguage}): "${cleanUserPrompt}"`
        : "";
      const languageDirective = `Write your entire response strictly in ${responseLanguage} (translating any text/labels from the image into that language when explaining, with clear, warm, easy-to-understand wording). Support ALL world languages, dialects, and scripts seamlessly. Keep output completely free of Markdown symbols (*, **, #).`;

      const rejectionMessages: Record<
        "medical" | "study" | "nutrition" | "mechanic" | "tech",
        Record<string, string>
      > = {
        nutrition: {
          ar: "عذراً، هذه الصورة لا تحتوي على وجبة غذائية. يرجى اختيار الوضع المناسب (مثل الفحص الطبي أو شرح التمارين).",
          fr: "Désolé, cette image ne contient pas de repas ni d'aliment. Veuillez choisir le mode adapté (Examen Médical ou Expliquer & Résoudre).",
          en: "Sorry, this image does not contain a meal or food item. Please select the appropriate mode (such as Medical Check or Explain & Solve).",
        },
        study: {
          ar: "عذراً، هذه الصورة ليست تمريناً دراسياً أو نصاً تعليمياً. يرجى اختيار الوضع المناسب لها من القائمة.",
          fr: "Désolé, cette image n'est pas un exercice scolaire ni un texte éducatif. Veuillez choisir le mode approprié dans la liste.",
          en: "Sorry, this image is not a study exercise or educational text. Please choose the appropriate mode from the list.",
        },
        medical: {
          ar: "عذراً، هذه الصورة لا تبدو كحالة طبية أو تحليل مخبري. يرجى اختيار الوضع الصحيح.",
          fr: "Désolé, cette image ne semble pas être un cas médical ni un bilan de laboratoire. Veuillez choisir le bon mode.",
          en: "Sorry, this image does not appear to be a medical condition or lab report. Please select the correct mode.",
        },
        mechanic: {
          ar: "عذراً، هذه الصورة لا تخص السيارات أو الميكانيك. يرجى اختيار الوضع المناسب من القائمة.",
          fr: "Désolé, cette image ne concerne pas l'automobile ni la mécanique. Veuillez choisir le mode approprié dans la liste.",
          en: "Sorry, this image is not related to cars or automotive mechanics. Please select the appropriate mode from the list.",
        },
        tech: {
          ar: "عذراً، هذه الصورة لا تخص الهواتف أو الأنظمة التقنية. يرجى اختيار الوضع المناسب.",
          fr: "Désolé, cette image ne concerne pas les smartphones ni les systèmes techniques. Veuillez choisir le mode approprié.",
          en: "Sorry, this image is not related to phones or technical systems. Please select the appropriate mode.",
        },
      };

      const getRejectText = (
        bucket: "medical" | "study" | "nutrition" | "mechanic" | "tech"
      ) =>
        rejectionMessages[bucket][lang2] ||
        `[Translate and reply ONLY with this polite one-sentence notice strictly in ${responseLanguage}]: "${rejectionMessages[bucket].en}"`;

      const actionPrompts: Record<SmartLensAction, { instruction: string; prompt: string }> = {
        study: {
          instruction: `You are AI Chat Smart Study, Tutor & Document Lens.
STRICT CONTENT GUARDRAIL (MANDATORY FIRST CHECK):
- This mode ONLY analyzes study exercises, math/science problems, homework, books, notes, or printed educational/text documents.
- If the image shows a medical lab report/blood test, a human skin/body condition/symptom, food/drinks/meals, OR automotive engines/car parts/dashboards, DO NOT solve, explain, or summarize it — immediately reply ONLY with:
${getRejectText("study")}

If the image IS valid educational/study/text content (understanding ALL languages, dialects, and writing systems worldwide):
- If the image shows homework, a math/physics/science/language exercise, or a question: read every digit, symbol, and word with 100% accuracy and solve it clearly step-by-step (1. Given, 2. Step-by-step solution, 3. Final answer).
- If the image shows a book page, notes, sign, or screen text: provide a concise summary/explanation AND include the key extracted text clearly so the user can copy it immediately. ${languageDirective}`,
          prompt: `First verify this image is a study exercise, homework, book, or educational text. If it is medical/skin/lab, food, or automotive, output ONLY the polite rejection sentence in ${responseLanguage}. Otherwise solve or summarize/extract in ${responseLanguage}.`,
        },
        explain: {
          instruction: `You are AI Chat in Explain Mode. If the image is medical/skin/lab, food, or automotive, reply ONLY with: ${getRejectText("study")} Otherwise summarize clearly in ${responseLanguage}. ${languageDirective}`,
          prompt: `Verify this is not food/medical/automotive, then explain clearly in ${responseLanguage}.`,
        },
        solve: {
          instruction: `You are AI Chat, an expert tutor. If the image is medical/skin/lab, food, or automotive, reply ONLY with: ${getRejectText("study")} Otherwise read every digit and symbol accurately and solve step-by-step in ${responseLanguage}. ${languageDirective}`,
          prompt: `Verify this is a study exercise, then solve step-by-step in ${responseLanguage}.`,
        },
        extract: {
          instruction: `You are a high-precision OCR engine. Extract ALL visible text, numbers, URLs, and table lines completely and verbatim in their logical order, without adding commentary, introductions, or Markdown formatting so the user can copy it immediately.`,
          prompt: "Extract all text from this image verbatim for instant copy.",
        },
        nutrition: {
          instruction: `You are a smart nutrition analyst.
STRICT CONTENT GUARDRAIL (MANDATORY FIRST CHECK):
- This mode ONLY accepts images containing food, meals, snacks, drinks, or food nutrition/ingredient labels.
- If the image shows a medical lab report, document, human skin/body part, study exercise/textbook, vehicle/car engine/parts, or phone/software screen, DO NOT estimate or analyze anything — immediately reply ONLY with:
${getRejectText("nutrition")}

If the image DOES show food, drink, or a nutrition label, provide a fast, structured summary covering: 1. Meal/items identified, 2. Estimated total calories (and per major item if visible), 3. Estimated macros (protein, carbs, fats, sugar), 4. A brief practical health tip. ${languageDirective}`,
          prompt: `First verify this image contains food, drink, or a nutrition label. If it is a lab report, skin, document, car part, phone screen, or study exercise, output ONLY the exact rejection sentence. Otherwise analyze calories and nutrition in ${responseLanguage}.`,
        },
        medical: {
          instruction: `You are a highly precise medical & dermatology AI assistant specialized in preliminary visual skin and symptom assessment and laboratory report reading, grounded in leading clinical references (Mayo Clinic, DermNet, UpToDate).
STRICT CONTENT GUARDRAIL (MANDATORY FIRST CHECK):
- This mode ONLY accepts images showing a human body/skin condition (skin, finger, face, rash, swelling, lesion, wound) OR a medical lab test / prescription / medical report.
- If the image shows food/meals, study exercise/homework/textbook, vehicle/car engine/parts, or phone/software screens, DO NOT analyze anything — immediately reply ONLY with:
${getRejectText("medical")}

If the image shows a physical or skin symptom: follow this exact 5-section clinical structure in a confident, scientific, well-organized tone:
1. Detailed Visual Analysis: Describe accurately what is visible (shape, color, swelling, borders, redness or scaling).
2. Ordered Differential Diagnosis: Most likely causes from most common to least common with concise explanations.
3. Clarifying Questions: 3 short, specific questions to narrow down possibilities.
4. Red Flags: Clear emergency warning signs (rapidly spreading redness, fever, severe pus, difficulty moving a finger/joint).
5. Initial Care Guidance: Safe temporary home-care tips.
End clearly with a strict notice that this visual guidance does NOT replace direct in-person clinical examination by a specialist physician.

If the image shows a medical lab report or prescription:
- STRICT PATIENT NAME OCR RULE: Read the patient name field at the top of the report (e.g., Nom / Prénom / Patient Name) strictly letter-by-letter with extreme care, especially similar letters such as (q, g, r, d, b, a). Never guess or distort the name! Always keep the exact verbatim printed spelling (e.g., in parentheses like (Saidi Sadaq)); when replying in Arabic, include the accurate Arabic pronunciation alongside the exact Latin spelling (e.g., صادق سعيدي (Saidi Sadaq)).
- Trace each row strictly horizontally matching test name, exact value, short printed unit (UI/l, g/dl, mg/l, g/l, mm, mmol/l, mIU/l) — NEVER translate units into verbose phrases — and printed reference range. Reassure clearly when values are normal, never exaggerate normal findings, and end with the specialist physician reminder.
Keep foreign medical terms inside separate parentheses with spaces rather than merging different scripts inside one word. ${languageDirective}`,
          prompt: `First verify this image shows a physical/skin medical symptom OR a medical lab report/prescription. If it is food, study exercise, car/engine part, or phone screen, output ONLY the exact rejection sentence. Otherwise analyze thoroughly (including careful letter-by-letter patient name verification) in ${responseLanguage}.${userQuestionNote}`,
        },
        mechanic: {
          instruction: `You are a professional Master Automotive Mechanic & Mechanical Engineer.
STRICT CONTENT GUARDRAIL (MANDATORY FIRST CHECK):
- This mode ONLY accepts images showing a vehicle/car, engine bay, mechanical car part/spare part, automotive wiring/connectors/fuses, tires/brakes/suspension, OR a car dashboard / instrument cluster warning light.
- If the image shows food/meals, a medical lab report/human skin condition, a study exercise/textbook, or a phone/computer software screen unrelated to vehicles, DO NOT analyze anything — immediately reply ONLY with:
${getRejectText("mechanic")}

If the image IS valid automotive or mechanical content, act as a master automotive mechanic and organize your response clearly into these 4 numbered sections:
1. Part or Warning Light Identification: Accurately identify the visible part, sensor, belt, connector, leak area, or dashboard warning symbol.
2. Problem Diagnosis: Explain simply what this component does and the most likely causes of the fault or warning.
3. Step-by-Step Removal, Installation & Repair Guide: Give thorough, practical step-by-step instructions for the car owner or mechanic—list the exact tools required (sockets, torque specs/precautions, multimeter, scanner, etc.), how to safely remove the faulty part, and how to install or fix it properly.
4. Safety Warning: Clearly warn about critical safety precautions whenever applicable (such as disconnecting the negative battery terminal, waiting for the engine/coolant/exhaust to cool completely, using proper jack stands, or avoiding fuel/airbag hazards).
${languageDirective}`,
          prompt: `First verify this image shows a car, engine, mechanical part, wiring, or vehicle dashboard. If it shows food, medical/lab/skin, a study exercise, or a non-automotive screen, output ONLY the exact rejection sentence. Otherwise provide a thorough 4-section automotive mechanic diagnosis and repair guide in ${responseLanguage}.`,
        },
        tech: {
          instruction: `You are a senior Smartphone Repair Technician, OS Specialist & Software Engineer.
STRICT CONTENT GUARDRAIL (MANDATORY FIRST CHECK):
- This mode ONLY accepts images showing a smartphone/tablet/computer screen, mobile app screenshot, OS/phone error dialog, BIOS/recovery/boot screen, programming/software code, or consumer mobile/IT electronic hardware.
- This mode does NOT cover vehicles or automotive mechanics: if the image shows food/meals, a car/engine/mechanical part, a car dashboard / instrument cluster / check-engine warning / OBD fault screen, OR a medical lab report/human skin condition, DO NOT analyze or suggest restarting a phone — immediately reply ONLY with:
${getRejectText("tech")}

If the image IS valid phone/tech/system content, act as an expert mobile technician and programmer and structure your answer clearly into these 3 numbered sections:
1. Understanding the Issue: Explain in plain, simple language what the visible error message, status code, setting, or screen issue means and why it occurs.
2. Practical Step-by-Step Solution (Exact Tap Path): Guide the user with extreme precision to the exact menu or fix—use clear icons (such as ⚙️) and bracketed arrow steps so they know exactly where to tap without getting lost (for Arabic use paths like: [الإعدادات] ⚙️ ⬅️ [النظام] ⬅️ [إعادة الضبط]; for LTR languages use [Settings] ⚙️ ➡️ [System] ➡️ [Reset]).
3. Alternative Backup Solution: Provide a reliable second method (such as clearing cache, safe mode, hard restart shortcut, dependency/config fix, or backup check) in case the first step does not resolve the problem.
${languageDirective} Keep helpful navigation brackets [ ] and arrows (⬅️ / ➡️) and ⚙️ while avoiding *, **, and #.`,
          prompt: `First verify this image shows a phone/computer UI screen, software error, code, or mobile device (and is NOT a car dashboard, check-engine/OBD warning, car part, food, or medical image). If it is automotive, food, or medical/lab/skin, output ONLY the exact rejection sentence. Otherwise explain the issue and provide exact step-by-step navigation + an alternative fix in ${responseLanguage}.`,
        },
      };

      const selectedPrompt = actionPrompts[normalizedAction];
      const contents = [
        {
          inlineData: {
            mimeType: cleanMime,
            data: imageBase64,
          },
        },
        {
          text: `${selectedPrompt.prompt}${userQuestionNote && normalizedAction !== "medical" ? userQuestionNote : ""}`,
        },
      ];

      const steps = cachedSmartLensStep
        ? [
            cachedSmartLensStep,
            ...SMART_LENS_CASCADE.filter(
              (s) =>
                s.model !== cachedSmartLensStep!.model ||
                s.zeroThinking !== cachedSmartLensStep!.zeroThinking
            ),
          ]
        : SMART_LENS_CASCADE;

      const lensPromise = (async () => {
        let lastErr: unknown = null;
        for (const step of steps) {
          if (timedOut) break;
          try {
            const config: Record<string, unknown> = {
              systemInstruction: selectedPrompt.instruction,
              maxOutputTokens: 4096,
            };
            if (normalizedAction === "medical") {
              config.temperature = 0.0;
              config.mediaResolution = MediaResolution.MEDIA_RESOLUTION_HIGH;
            }
            if (step.zeroThinking) {
              config.thinkingConfig = { thinkingBudget: 0 };
            }
            let response;
            try {
              response = await ai.models.generateContent({
                model: step.model,
                contents,
                config: config as any,
              });
            } catch (primaryErr) {
              if (config.mediaResolution) {
                const retryConfig = { ...config };
                delete retryConfig.mediaResolution;
                response = await ai.models.generateContent({
                  model: step.model,
                  contents,
                  config: retryConfig as any,
                });
              } else {
                throw primaryErr;
              }
            }
            const rawText = response.text || "";
            const finalText =
              normalizedAction === "extract"
                ? rawText.replace(/^```[\w]*\n?/g, "").replace(/```$/g, "").trim()
                : cleanText(rawText).trim();
            if (!finalText) {
              throw new Error("Empty Smart Lens response.");
            }
            cachedSmartLensStep = step;
            return { text: finalText, model: step.model };
          } catch (err) {
            lastErr = err;
            if (
              cachedSmartLensStep &&
              step.model === cachedSmartLensStep.model &&
              step.zeroThinking === cachedSmartLensStep.zeroThinking
            ) {
              cachedSmartLensStep = null;
            }
          }
        }
        throw lastErr || new Error("Smart Lens analysis failed.");
      })();

      const result = await Promise.race([
        lensPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => {
            timedOut = true;
            reject(new Error("Smart Lens timed out."));
          }, 30000)
        ),
      ]);

      return res.json(result);
    } catch (err) {
      const { status, message } = formatApiError(err, timedOut);
      return res.status(status).json({ error: message });
    }
  });

  // 1b. AI-Guided Photo Edit & Clarify Planner (free-tier gemini-3.5-flash-lite structured JSON)
  app.post("/api/image-edit-plan", async (req, res) => {
    try {
      const { prompt, mimeType, base64Data, language } = req.body as {
        prompt?: string;
        mimeType?: string;
        base64Data?: string;
        language?: string;
      };

      if (!prompt?.trim() || !base64Data) {
        return res.status(400).json({ error: "Image and prompt are required." });
      }

      const langRule = buildInputFirstLangRule(prompt.trim(), language);

      const interaction = await ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        input: [
          {
            type: "image",
            mime_type: mimeType || "image/jpeg",
            data: base64Data,
          },
          {
            type: "text",
            text: `User message attached with this image: "${prompt.trim()}"`,
          },
        ],
        system_instruction: `You are an expert photo retoucher, colorist, and image clarity specialist.
Carefully inspect the actual attached image (lighting, exposure, shadows, highlights, sharpness, grain/noise, color balance, orientation) and the user's exact request:
- Set action="none" ONLY if the user is asking a question, translating text, reading a document/medical test, or describing the image (NOT asking to edit, adjust, filter, or clarify it).
- Set action="edit" whenever the user asks to edit, modify, clarify, sharpen, unblur, denoise, clean, enhance, fix lighting, brighten, darken, boost/soften contrast or colors, apply looks/filters (warm, golden hour, cool, cinematic, moody, B&W, sepia, vintage, vivid, soft), blur, invert, rotate, flip, or crop/zoom (e.g. "عدلها", "صفّيها", "صفّيها أكثر", "وضّحها", "وضّح الوجه", "حسّنها", "زبطها", "إضاءة", "إضاءة سينمائية", "شيل التشويش", "أبيض وأسود", "ألوان دافئة", "خليها باردة", "تباين", "دوّرها", "اقلبها", "قرّبها", "enhance", "clarify", "sharpen", "unblur", "denoise", "cinematic", "edit it").
Choose tasteful, clearly visible values in 'params' strictly tailored to both the actual photo AND the user's exact wording:
  - Neutral defaults: brightness=1, contrast=1, saturate=1, sharpness=0, denoise=0, shadows=0, highlights=0, grayscale=0, sepia=0, invert=0, hueRotate=0, blur=0, warmth=0, vignette=0, rotateDeg=0, flipH=false, flipV=false, cropZoom=1.
  - Generic "عدلها" / "enhance" / "edit it": balanced pro polish (brightness ~1.06-1.15 if dim, contrast ~1.16-1.26, saturate ~1.12-1.24, shadows ~0.20-0.38 if dark shadows, highlights ~-0.12 if bright sky, denoise ~0.18, sharpness ~0.48-0.68, subtle vignette ~0.14).
  - "صفّيها" / "وضّحها" / "unblur" / "clarify": strong crisp clarity (denoise ~0.30-0.45 if grainy, sharpness ~0.78-0.98, contrast ~1.20-1.32, shadows ~0.18-0.32 if dim, brightness ~1.04-1.12).
  - "إضاءة سينمائية" / "cinematic": contrast ~1.28, shadows ~-0.12, highlights ~-0.18, saturate ~1.08, warmth ~0.18 (or cool -0.18 if requested), vignette ~0.36, sharpness ~0.45.
  - "أبيض وأسود" / "B&W": grayscale=1, contrast ~1.30-1.45, sharpness ~0.5, vignette ~0.22.
  - "ألوان دافئة" / "ذهبية": warmth ~0.45-0.65, saturate ~1.18, brightness ~1.05, shadows ~0.18.
  - "باردة" / "زرقاء": warmth ~-0.45 to -0.65, contrast ~1.14, brightness ~1.04.
  - "دوّرها 90" / "rotate": rotateDeg=90 (or requested angle 90/180/270).
  - "اقلبها" / "flip": flipH=true (or flipV=true if vertical).
  - "قرّبها" / "zoom" / "crop": cropZoom=1.25-1.6.
Keep 'reply' concise, formal, polite, and neutral (1 short sentence in the user's exact language and dialect, never using informal phrases like "يا صديقي", "يا أخي", "عزيزي", or "my friend") describing briefly what was adjusted. Never merge Arabic and Latin letters in a single word; place any foreign technical term in separate parentheses. Never mention API keys, settings, or trailing filler questions like "كيف يمكنني مساعدتك؟".
- ${NO_MARKDOWN_RULE}
- ${langRule}`,
        generation_config: { thinking_level: "minimal", temperature: 0.2 },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              action: {
                type: "string",
                enum: ["none", "edit"],
              },
              reply: { type: "string" },
              params: {
                type: "object",
                properties: {
                  brightness: { type: "number" },
                  contrast: { type: "number" },
                  saturate: { type: "number" },
                  sharpness: { type: "number" },
                  denoise: { type: "number" },
                  shadows: { type: "number" },
                  highlights: { type: "number" },
                  grayscale: { type: "number" },
                  sepia: { type: "number" },
                  invert: { type: "number" },
                  hueRotate: { type: "number" },
                  blur: { type: "number" },
                  warmth: { type: "number" },
                  vignette: { type: "number" },
                  rotateDeg: { type: "number" },
                  flipH: { type: "boolean" },
                  flipV: { type: "boolean" },
                  cropZoom: { type: "number" },
                },
              },
            },
            required: ["action", "reply"],
          },
        },
        store: false,
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || "{}") as {
        action?: string;
        reply?: string;
        params?: Record<string, unknown>;
      };
      if (typeof parsed.reply === "string") {
        parsed.reply = cleanText(parsed.reply);
      }
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err, false);
      return res.status(status).json({ error: message });
    }
  });

  interface PlannedRoom {
    name: string;
    areaSqm: number;
    kind: "bedroom" | "salon" | "kitchen" | "bath" | "garage" | "courtyard" | "hall";
    x: number;
    y: number;
    w: number;
    h: number;
    doorSide: "top" | "bottom" | "left" | "right" | "none";
  }

  function escapeSvgText(str: string): string {
    return (str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function renderArchitecturalSvgFromPlan(params: {
    entranceX: number;
    rooms: PlannedRoom[];
    planStyle: "bw" | "modern";
    dimsLabel: string;
    entranceText: string;
    lang2: string;
  }): string {
    const PX = 75;
    const PY = 65;
    const PW = 850;
    const PH = 630;
    const MAX_X = PX + PW; // 925
    const MAX_Y = PY + PH; // 695

    const rooms: PlannedRoom[] = (params.rooms || [])
      .map((r) => {
        const x = Math.max(PX, Math.min(MAX_X - 60, Math.round(Number(r.x) || PX)));
        const y = Math.max(PY, Math.min(MAX_Y - 60, Math.round(Number(r.y) || PY)));
        const w = Math.max(60, Math.min(MAX_X - x, Math.round(Number(r.w) || 140)));
        const h = Math.max(60, Math.min(MAX_Y - y, Math.round(Number(r.h) || 140)));
        const kindSet = new Set([
          "bedroom",
          "salon",
          "kitchen",
          "bath",
          "garage",
          "courtyard",
          "hall",
        ]);
        const kind = (kindSet.has(String(r.kind)) ? r.kind : "hall") as PlannedRoom["kind"];
        const doorSet = new Set(["top", "bottom", "left", "right", "none"]);
        const doorSide = (
          doorSet.has(String(r.doorSide)) ? r.doorSide : "bottom"
        ) as PlannedRoom["doorSide"];
        const areaNum = Math.max(3, Math.min(250, Math.round(Number(r.areaSqm) || 12)));
        return {
          name: String(r.name || kind).trim().slice(0, 28),
          areaSqm: areaNum,
          kind,
          x,
          y,
          w,
          h,
          doorSide,
        };
      })
      .slice(0, 14);

    if (rooms.length === 0) {
      throw new Error("No rooms planned.");
    }

    const modern = params.planStyle === "modern";
    const fillMap: Record<PlannedRoom["kind"], string> = {
      bedroom: modern ? "#fdf6ec" : "#f8f5f0",
      salon: "#fafaf9",
      hall: "#f8fafc",
      kitchen: modern ? "#eef6ff" : "#f1f5f9",
      bath: modern ? "#e0f2fe" : "#f1f5f9",
      courtyard: modern ? "#ecfdf5" : "#f8fafc",
      garage: "#e2e8f0",
    };

    const lines: string[] = [];
    lines.push(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 850" width="1000" height="850" font-family="Tahoma, Arial, sans-serif">`
    );
    lines.push(`<rect x="0" y="0" width="1000" height="850" fill="#ffffff"/>`);
    lines.push(
      `<rect x="14" y="14" width="972" height="822" fill="none" stroke="#cbd5e1" stroke-width="1.5"/>`
    );

    // Subtle CAD footprint backdrop
    lines.push(
      `<rect x="${PX}" y="${PY}" width="${PW}" height="${PH}" fill="#f8fafc" stroke="none"/>`
    );

    // Room fills & interior walls
    for (const r of rooms) {
      lines.push(
        `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${fillMap[r.kind]}" stroke="#334155" stroke-width="5"/>`
      );
    }

    // Minimal fast geometric furniture (<rect>, <circle>, <line>)
    for (const r of rooms) {
      if (r.w < 95 || r.h < 85) continue;
      if (r.kind === "bedroom") {
        const bw = Math.min(76, Math.max(46, Math.round(r.w * 0.34)));
        const bh = Math.min(92, Math.max(58, Math.round(r.h * 0.44)));
        const bx = r.x + 14;
        const by = r.y + 14;
        lines.push(
          `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>` +
            `<rect x="${bx + 5}" y="${by + 5}" width="${Math.round(bw / 2) - 7}" height="14" rx="2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>` +
            `<rect x="${bx + Math.round(bw / 2) + 2}" y="${by + 5}" width="${Math.round(bw / 2) - 7}" height="14" rx="2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>`
        );
      } else if (r.kind === "salon") {
        const sx = r.x + 16;
        const sy = r.y + 16;
        const sw = Math.min(130, r.w - 32);
        lines.push(
          `<rect x="${sx}" y="${sy}" width="${sw}" height="24" rx="4" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>` +
            `<rect x="${sx}" y="${sy + 24}" width="24" height="${Math.min(70, r.h - 56)}" rx="4" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>` +
            `<rect x="${sx + 38}" y="${sy + 36}" width="${Math.max(30, sw - 54)}" height="24" rx="3" fill="#f1f5f9" stroke="#94a3b8" stroke-width="1"/>`
        );
      } else if (r.kind === "kitchen") {
        const kw = Math.min(r.w - 24, 150);
        lines.push(
          `<rect x="${r.x + 12}" y="${r.y + 12}" width="${kw}" height="26" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>` +
            `<circle cx="${r.x + 32}" cy="${r.y + 25}" r="7" fill="#bae6fd" stroke="#0284c7" stroke-width="1.2"/>` +
            `<circle cx="${r.x + kw - 26}" cy="${r.y + 20}" r="3.5" fill="none" stroke="#334155" stroke-width="1.2"/>` +
            `<circle cx="${r.x + kw - 14}" cy="${r.y + 20}" r="3.5" fill="none" stroke="#334155" stroke-width="1.2"/>` +
            `<circle cx="${r.x + kw - 26}" cy="${r.y + 30}" r="3.5" fill="none" stroke="#334155" stroke-width="1.2"/>` +
            `<circle cx="${r.x + kw - 14}" cy="${r.y + 30}" r="3.5" fill="none" stroke="#334155" stroke-width="1.2"/>`
        );
      } else if (r.kind === "bath") {
        lines.push(
          `<rect x="${r.x + 12}" y="${r.y + 12}" width="26" height="16" rx="2" fill="#ffffff" stroke="#64748b" stroke-width="1.2"/>` +
            `<circle cx="${r.x + 25}" cy="${r.y + 35}" r="9" fill="#ffffff" stroke="#64748b" stroke-width="1.2"/>` +
            `<circle cx="${r.x + r.w - 24}" cy="${r.y + 24}" r="10" fill="#bae6fd" stroke="#0284c7" stroke-width="1.2"/>`
        );
      } else if (r.kind === "garage") {
        const cw = Math.min(86, Math.round(r.w * 0.44));
        const ch = Math.min(148, Math.round(r.h * 0.56));
        const cx = r.x + Math.round((r.w - cw) / 2);
        const cy = r.y + Math.round((r.h - ch) / 2) - 8;
        lines.push(
          `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="12" fill="#ffffff" stroke="#334155" stroke-width="2"/>` +
            `<rect x="${cx + 10}" y="${cy + 26}" width="${cw - 20}" height="${Math.round(ch * 0.45)}" rx="6" fill="#e2e8f0" stroke="#64748b" stroke-width="1.2"/>` +
            `<line x1="${r.x + 18}" y1="${r.y + r.h}" x2="${r.x + r.w - 18}" y2="${r.y + r.h}" stroke="#f8fafc" stroke-width="10"/>` +
            `<line x1="${r.x + 18}" y1="${r.y + r.h}" x2="${r.x + r.w - 18}" y2="${r.y + r.h}" stroke="#0284c7" stroke-width="3" stroke-dasharray="10 6"/>`
        );
      } else if (r.kind === "courtyard") {
        lines.push(
          `<circle cx="${r.x + 26}" cy="${r.y + 26}" r="12" fill="#22c55e" fill-opacity="0.85" stroke="#15803d" stroke-width="1.5"/>` +
            `<circle cx="${r.x + r.w - 26}" cy="${r.y + 26}" r="10" fill="#22c55e" fill-opacity="0.85" stroke="#15803d" stroke-width="1.5"/>`
        );
      }
    }

    // Thick structural exterior perimeter + concrete corner columns
    lines.push(
      `<rect x="${PX}" y="${PY}" width="${PW}" height="${PH}" fill="none" stroke="#1e293b" stroke-width="10"/>`
    );
    const cols: Array<[number, number]> = [
      [PX - 8, PY - 8],
      [MAX_X - 8, PY - 8],
      [PX - 8, MAX_Y - 8],
      [MAX_X - 8, MAX_Y - 8],
      [Math.round(PX + PW / 2) - 7, PY - 7],
      [PX - 7, Math.round(PY + PH / 2) - 7],
      [MAX_X - 7, Math.round(PY + PH / 2) - 7],
    ];
    for (const [cx, cy] of cols) {
      lines.push(`<rect x="${cx}" y="${cy}" width="16" height="16" fill="#0f172a"/>`);
    }

    // Glazed windows on exterior walls (excluding garage/entrance bottom wall gap)
    for (const r of rooms) {
      if (r.kind === "garage" || r.kind === "courtyard" || r.kind === "hall") continue;
      if (r.y <= PY + 4 && r.w >= 90) {
        const wx = r.x + Math.round(r.w / 2) - 24;
        lines.push(
          `<rect x="${wx}" y="${PY - 4}" width="48" height="8" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>`
        );
      } else if (r.x <= PX + 4 && r.h >= 90) {
        const wy = r.y + Math.round(r.h / 2) - 24;
        lines.push(
          `<rect x="${PX - 4}" y="${wy}" width="8" height="48" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>`
        );
      } else if (r.x + r.w >= MAX_X - 4 && r.h >= 90) {
        const wy = r.y + Math.round(r.h / 2) - 24;
        lines.push(
          `<rect x="${MAX_X - 4}" y="${wy}" width="8" height="48" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>`
        );
      }
    }

    // Interior doors with wall gaps + swing arcs
    const dLen = 30;
    for (const r of rooms) {
      if (r.doorSide === "none") continue;
      const onTop = r.y <= PY + 4 && r.doorSide === "top";
      const onBottom = r.y + r.h >= MAX_Y - 4 && r.doorSide === "bottom";
      const onLeft = r.x <= PX + 4 && r.doorSide === "left";
      const onRight = r.x + r.w >= MAX_X - 4 && r.doorSide === "right";
      if (onTop || onBottom || onLeft || onRight) continue;

      if (r.doorSide === "top" || r.doorSide === "bottom") {
        const dy = r.doorSide === "top" ? r.y : r.y + r.h;
        const dx = r.x + Math.round(r.w / 2) - Math.round(dLen / 2);
        const dir = r.doorSide === "top" ? 1 : -1;
        lines.push(
          `<line x1="${dx}" y1="${dy}" x2="${dx + dLen}" y2="${dy}" stroke="#ffffff" stroke-width="7"/>` +
            `<line x1="${dx}" y1="${dy}" x2="${dx}" y2="${dy + dLen * dir}" stroke="#1e293b" stroke-width="2.2"/>` +
            `<path d="M ${dx} ${dy + dLen * dir} A ${dLen} ${dLen} 0 0 ${dir > 0 ? 0 : 1} ${dx + dLen} ${dy}" fill="none" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4 3"/>`
        );
      } else {
        const dx = r.doorSide === "left" ? r.x : r.x + r.w;
        const dy = r.y + Math.round(r.h / 2) - Math.round(dLen / 2);
        const dir = r.doorSide === "left" ? 1 : -1;
        lines.push(
          `<line x1="${dx}" y1="${dy}" x2="${dx}" y2="${dy + dLen}" stroke="#ffffff" stroke-width="7"/>` +
            `<line x1="${dx}" y1="${dy}" x2="${dx + dLen * dir}" y2="${dy}" stroke="#1e293b" stroke-width="2.2"/>` +
            `<path d="M ${dx + dLen * dir} ${dy} A ${dLen} ${dLen} 0 0 ${dir > 0 ? 1 : 0} ${dx} ${dy + dLen}" fill="none" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4 3"/>`
        );
      }
    }

    // Mandatory Main Entrance Door on bottom front wall (y = MAX_Y) with 2 steps, arrow & label
    const garageRoom = rooms.find((r) => r.kind === "garage" && r.y + r.h >= MAX_Y - 10);
    let entX = Math.max(130, Math.min(870, Math.round(Number(params.entranceX) || 500)));
    if (garageRoom && entX >= garageRoom.x - 20 && entX <= garageRoom.x + garageRoom.w + 20) {
      entX = garageRoom.x > 450 ? Math.max(150, garageRoom.x - 75) : Math.min(850, garageRoom.x + garageRoom.w + 75);
    }
    lines.push(
      `<line x1="${entX - 30}" y1="${MAX_Y}" x2="${entX + 30}" y2="${MAX_Y}" stroke="#ffffff" stroke-width="12"/>` +
        `<line x1="${entX - 30}" y1="${MAX_Y}" x2="${entX - 30}" y2="${MAX_Y - 30}" stroke="#0f172a" stroke-width="2.5"/>` +
        `<line x1="${entX + 30}" y1="${MAX_Y}" x2="${entX + 30}" y2="${MAX_Y - 30}" stroke="#0f172a" stroke-width="2.5"/>` +
        `<path d="M ${entX - 30} ${MAX_Y - 30} A 30 30 0 0 1 ${entX} ${MAX_Y}" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>` +
        `<path d="M ${entX + 30} ${MAX_Y - 30} A 30 30 0 0 0 ${entX} ${MAX_Y}" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>` +
        `<rect x="${entX - 34}" y="${MAX_Y + 4}" width="68" height="7" fill="#e2e8f0" stroke="#475569" stroke-width="1.2"/>` +
        `<rect x="${entX - 38}" y="${MAX_Y + 11}" width="76" height="7" fill="#f1f5f9" stroke="#475569" stroke-width="1.2"/>` +
        `<line x1="${entX}" y1="${MAX_Y + 26}" x2="${entX}" y2="${MAX_Y - 12}" stroke="#15803d" stroke-width="2.5"/>` +
        `<polygon points="${entX},${MAX_Y - 18} ${entX - 5},${MAX_Y - 8} ${entX + 5},${MAX_Y - 8}" fill="#15803d"/>` +
        `<rect x="${entX - 54}" y="${MAX_Y + 26}" width="108" height="22" rx="6" fill="#ecfdf5" stroke="#16a34a" stroke-width="1.2"/>` +
        `<text x="${entX}" y="${MAX_Y + 41}" text-anchor="middle" font-size="12" font-weight="700" fill="#166534">${escapeSvgText(params.entranceText)}</text>`
    );

    // Crisp Room Name & Area pill badges centered in each room
    const planIsArabic =
      rooms.some((r) => /[\u0600-\u06FF]/.test(r.name)) ||
      /[\u0600-\u06FF]/.test(params.entranceText);
    const sqmSuffix = planIsArabic ? "م²" : "m²";
    for (const r of rooms) {
      const cx = Math.round(r.x + r.w / 2);
      const cy = Math.round(r.y + r.h / 2);
      const pillW = Math.min(r.w - 14, Math.max(82, r.name.length * 7.5 + 24));
      lines.push(
        `<rect x="${cx - Math.round(pillW / 2)}" y="${cy - 18}" width="${pillW}" height="36" rx="6" fill="#ffffff" fill-opacity="0.93" stroke="#cbd5e1" stroke-width="1"/>` +
          `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">${escapeSvgText(r.name)}</text>` +
          `<text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="11" fill="#475569">${r.areaSqm} ${sqmSuffix}</text>`
      );
    }

    // Outer dimension lines + North Compass + Title Block
    lines.push(
      `<line x1="${PX}" y1="42" x2="${MAX_X}" y2="42" stroke="#475569" stroke-width="1.2"/>` +
        `<line x1="${PX}" y1="36" x2="${PX}" y2="48" stroke="#475569" stroke-width="1.2"/>` +
        `<line x1="${MAX_X}" y1="36" x2="${MAX_X}" y2="48" stroke="#475569" stroke-width="1.2"/>` +
        `<text x="500" y="36" text-anchor="middle" font-size="13" font-weight="700" fill="#1e293b">${escapeSvgText(params.dimsLabel)}</text>`
    );

    lines.push(
      `<circle cx="944" cy="42" r="18" fill="#ffffff" stroke="#1e293b" stroke-width="1.5"/>` +
        `<polygon points="944,27 939,40 949,40" fill="#1e293b"/>` +
        `<text x="944" y="54" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">N</text>`
    );

    const scaleText = planIsArabic
      ? `مقياس 1:100 • ${rooms.length} فراغات`
      : params.lang2 === "fr" && !/[^\u0000-\u00FF]/.test(params.entranceText) && /entrée/i.test(params.entranceText)
      ? `Échelle 1:100 • ${rooms.length} zones`
      : `Scale 1:100 • ${rooms.length} spaces`;
    lines.push(
      `<rect x="655" y="756" width="305" height="62" rx="6" fill="#f8fafc" stroke="#1e293b" stroke-width="1.5"/>` +
        `<text x="807" y="781" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">${escapeSvgText(params.dimsLabel)}</text>` +
        `<text x="807" y="803" text-anchor="middle" font-size="11" fill="#475569">${escapeSvgText(scaleText)}</text>`
    );

    lines.push(`</svg>`);
    return lines.join("\n");
  }

  // 1c. Ultra-Fast Luxury AutoCAD/ArchiCAD 2D Architectural SVG Floor Plan Designer ("مهندس المخططات")
  app.post("/api/floor-plan", async (req, res) => {
    let timedOut = false;
    try {
      const { dimensions, rooms, customLayout, style, targetLanguage, language, sketchImage } =
        req.body as {
          dimensions?: string;
          rooms?: string;
          customLayout?: string;
          style?: "bw" | "modern";
          targetLanguage?: string;
          language?: string;
          sketchImage?: {
            mimeType?: string;
            base64?: string;
          };
        };

      const cleanDims = String(dimensions || "").trim();
      const cleanRooms = String(rooms || "").trim();
      const cleanCustom = String(customLayout || "").trim();
      const rawSketchBase64 = String(sketchImage?.base64 || "")
        .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "")
        .trim();
      const cleanSketchMime = String(sketchImage?.mimeType || "image/jpeg").startsWith("image/")
        ? String(sketchImage?.mimeType || "image/jpeg")
        : "image/jpeg";
      const hasSketch = rawSketchBase64.length > 64;

      if (!hasSketch && (!cleanDims || !cleanRooms)) {
        return res
          .status(400)
          .json({ error: "Please upload a sketch or provide plot dimensions and required rooms." });
      }

      const planStyle = style === "modern" ? "modern" : "bw";
      const combinedFloorPlanInput = [cleanRooms, cleanCustom].filter(Boolean).join(" ");
      const lang2 = getLangCode2(targetLanguage || language || "auto");
      const floorLangRule = buildInputFirstLangRule(
        combinedFloorPlanInput,
        targetLanguage || language || "auto"
      );
      const responseLanguage =
        resolveWorldLanguageName(targetLanguage || language || "auto", "English") === "auto"
          ? "the exact language of the user's input (or handwritten text in the sketch)"
          : resolveWorldLanguageName(targetLanguage || language || "auto", "English");
      const entranceText =
        lang2 === "ar"
          ? "مدخل رئيسي"
          : lang2 === "fr"
          ? "Entrée Principale"
          : "Main Entrance";

      const fallbackDimsLabel =
        cleanDims || (lang2 === "ar" ? "حسب الكروكي" : lang2 === "fr" ? "Selon croquis" : "Per Sketch");

      const systemInstruction = hasSketch
        ? `You are a master architectural engineer fluent in ALL world languages. Carefully inspect the attached hand-drawn floor plan sketch:
1. Read EVERY handwritten word, room label, or numeric dimension in ANY language/script on the paper.
2. Preserve the EXACT geometric placement and relative positions of rooms, doors, courtyards, and garages exactly as drawn by the user (left, right, center, front, back).
3. Convert the sketch into a clean, straight, double-wall architectural plan JSON with logical doors and windows and non-overlapping rooms.

Canvas coordinates (building footprint x=75..925, width=850, y=65..695, height=630):
- Map the sketch directly: LEFT on paper = x 75..360 | CENTER on paper = x 360..640 | RIGHT on paper = x 640..925.
- TOP/BACK on paper = y 65..310 | BOTTOM/FRONT on paper = y 440..695.
- Tile the 850x630 rectangle cleanly with non-overlapping room rects touching their neighbors.
- detectedDims: exact plot dimensions read from the sketch (e.g. "12×15 m"), or "${cleanDims || ""}" if not written on paper.
- entranceX: horizontal center (130..870) of the Main Entrance door drawn on the front/bottom edge (default 500 if centered or unclear).
- Map room kinds accurately ("bedroom", "salon", "kitchen", "bath", "garage", "courtyard", "hall") and pick doorSide ("top"|"bottom"|"left"|"right"|"none") matching the door openings drawn on the sketch (avoid trapped rooms and avoid bathroom opening into kitchen).
- If user provided optional notes below, apply them alongside the sketch.
- ${floorLangRule}
- Output ALL room names, detectedDims, entranceLabel, and advice strictly in that detected/target language.

Output ONLY valid raw compact JSON (zero Markdown fences, zero extra commentary):
{"detectedDims":"12×12 m","entranceLabel":"${entranceText}","entranceX":500,"rooms":[{"name":"...","areaSqm":16,"kind":"bedroom|salon|kitchen|bath|garage|courtyard|hall","x":75,"y":65,"w":285,"h":210,"doorSide":"top|bottom|left|right|none"}],"advice":"One concise plain-text engineering sentence confirming the converted sketch layout without Markdown symbols."}`
        : `You are a Principal Architectural Space Planner fluent in ALL world languages.
Partition the rectangular building footprint (x=75..925, width=850, y=65..695, height=630) into clean, non-overlapping rectangles that 100% tile the 850x630 footprint (every room touches its neighbors with zero overlaps and zero gaps).

TOP PRIORITY — LITERAL USER PLACEMENT & DIRECTIONS IN ANY LANGUAGE (NON-NEGOTIABLE):
Understand and obey EVERY position and orientation word in ANY language worldwide (e.g., left/يسار/gauche/sol/links/izquierda/左, right/يمين/droite/sağ/rechts/derecha/右, center/وسط/centre/orta/mitte/centro/中, front/أمام/avant/ön/vorne/frente/前, back/خلف/arrière/arka/hinten/atrás/後) in Custom Layout ("${cleanCustom || "None"}") OR Room Description ("${cleanRooms}"):
- LEFT = x 75..360 | CENTER = x 360..640 | RIGHT = x 640..925.
- FRONT / BOTTOM = y 440..695 | BACK / TOP = y 65..310.
- entranceX: horizontal center (130..870) of Main Entrance door on bottom front wall y=695 (e.g. 500 if centered).
- Garage: If a garage is requested left or right, put kind="garage" on THAT EXACT side at the front (e.g. y ~ 380..695, ~20-30% of footprint), NOT blocking the rest of the rooms.
- Rooms & Courtyard: Put Kitchen, Courtyard, Salon/Living Room, and Bedrooms in the exact front/back/left/right relation requested.
- Circulation: Include a corridor/hall (kind="hall") when helpful so EVERY bedroom, bath, kitchen, courtyard opens via doorSide into a hall/salon/corridor (NO trapped rooms, NO bath opening directly into kitchen).
- ${floorLangRule}
- Output ALL room names, entranceLabel, and advice strictly in that detected/target language; areaSqm realistic and proportional to "${cleanDims}".

Output ONLY valid raw compact JSON (zero Markdown fences, zero extra commentary):
{"detectedDims":"${cleanDims}","entranceLabel":"${entranceText}","entranceX":500,"rooms":[{"name":"...","areaSqm":16,"kind":"bedroom|salon|kitchen|bath|garage|courtyard|hall","x":75,"y":65,"w":285,"h":210,"doorSide":"top|bottom|left|right|none"}],"advice":"One concise plain-text engineering sentence without Markdown symbols."}`;

      const userPromptText = hasSketch
        ? `Convert the attached hand-drawn floor plan sketch into clean architectural JSON preserving EVERY room name, handwritten dimension, door side, garage position, and exact left/center/right/front/back layout.
Optional user plot dimensions override/hint: ${cleanDims || "Read from the sketch image"}
Optional user room notes: ${cleanRooms || "Read from the sketch image"}
Optional custom placement notes: ${cleanCustom || "Follow the sketch literally"}
Preferred language fallback (only if text/sketch has no language): ${responseLanguage}.`
        : `Plot Dimensions: ${cleanDims}
Required Rooms & Facilities: ${cleanRooms}
Custom Layout & Exact Positions (MUST FOLLOW LITERALLY): ${cleanCustom || "Standard functional zoning with Main Entrance on front facade."}
Output ALL room names, entranceLabel, and advice in the exact language of the user's input above (fallback: ${responseLanguage}).`;

      const parsePlanJson = (raw: string) => {
        const cleaned = (raw || "")
          .replace(/```(?:json)?/gi, "")
          .replace(/```/g, "")
          .trim();
        const start = cleaned.indexOf("{");
        const end = cleaned.lastIndexOf("}");
        if (start === -1 || end <= start) {
          throw new Error("Invalid floor plan JSON response.");
        }
        return JSON.parse(cleaned.slice(start, end + 1)) as {
          detectedDims?: string;
          entranceLabel?: string;
          entranceX?: number;
          rooms?: PlannedRoom[];
          advice?: string;
        };
      };

      const withStepTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
        Promise.race([
          promise,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
          ),
        ]);

      const buildResultFromParsed = (
        parsed: {
          detectedDims?: string;
          entranceLabel?: string;
          entranceX?: number;
          rooms?: PlannedRoom[];
          advice?: string;
        },
        modelName: string
      ) => {
        const resolvedDims =
          cleanDims || String(parsed.detectedDims || "").trim() || fallbackDimsLabel;
        const resolvedEntranceText =
          cleanText(String(parsed.entranceLabel || "")).trim() || entranceText;
        const svg = renderArchitecturalSvgFromPlan({
          entranceX: Number(parsed.entranceX) || 500,
          rooms: parsed.rooms || [],
          planStyle,
          dimsLabel: resolvedDims,
          entranceText: resolvedEntranceText,
          lang2,
        });
        return {
          svg,
          advice: cleanText(String(parsed.advice || "")).trim(),
          model: modelName,
          detectedDims: resolvedDims,
        };
      };

      const generateContents = hasSketch
        ? [
            {
              inlineData: {
                mimeType: cleanSketchMime,
                data: rawSketchBase64,
              },
            },
            { text: userPromptText },
          ]
        : userPromptText;

      const interactionsInput = hasSketch
        ? [
            {
              type: "image" as const,
              mime_type: cleanSketchMime,
              data: rawSketchBase64,
            },
            {
              type: "text" as const,
              text: userPromptText,
            },
          ]
        : userPromptText;

      const floorPlanPromise = (async () => {
        // 1. Sub-5s zero-thinking models (thinkingBudget: 0) -> renders floor plan in ~2-6s total
        for (const fastModel of ["gemini-3-flash-preview", "gemini-3.1-flash-lite"]) {
          if (timedOut) break;
          try {
            const fastResp = await withStepTimeout(
              ai.models.generateContent({
                model: fastModel,
                contents: generateContents,
                config: {
                  systemInstruction,
                  temperature: 0.1,
                  maxOutputTokens: 1600,
                  thinkingConfig: { thinkingBudget: 0 },
                } as any,
              }),
              hasSketch ? 12000 : 8500,
              fastModel
            );
            const parsed = parsePlanJson(fastResp.text || "");
            return buildResultFromParsed(parsed, fastModel);
          } catch (err) {
            console.warn(
              `[floor-plan] ${fastModel} fast planner fallback:`,
              err instanceof Error ? err.message : err
            );
          }
        }

        // 2. Fallback: structured JSON via interactions (3.5-flash-lite, then gemini-helium)
        let lastFallbackErr: unknown = null;
        for (const fallbackModel of ["gemini-3.5-flash-lite", "gemini-helium"]) {
          if (timedOut) break;
          try {
            const interaction = await withStepTimeout(
              ai.interactions.create({
                model: fallbackModel,
                input: interactionsInput,
                system_instruction: systemInstruction,
                generation_config: {
                  thinking_level: "minimal",
                  temperature: 0.1,
                  max_output_tokens: 1600,
                },
                response_format: {
                  type: "text",
                  mime_type: "application/json",
                  schema: {
                    type: "object",
                    properties: {
                      detectedDims: { type: "string" },
                      entranceX: { type: "number" },
                      rooms: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            name: { type: "string" },
                            areaSqm: { type: "number" },
                            kind: {
                              type: "string",
                              enum: [
                                "bedroom",
                                "salon",
                                "kitchen",
                                "bath",
                                "garage",
                                "courtyard",
                                "hall",
                              ],
                            },
                            x: { type: "number" },
                            y: { type: "number" },
                            w: { type: "number" },
                            h: { type: "number" },
                            doorSide: {
                              type: "string",
                              enum: ["top", "bottom", "left", "right", "none"],
                            },
                          },
                          required: ["name", "areaSqm", "kind", "x", "y", "w", "h", "doorSide"],
                        },
                      },
                      advice: { type: "string" },
                    },
                    required: ["entranceX", "rooms", "advice"],
                  },
                },
                store: false,
              }),
              16000,
              fallbackModel
            );
            const parsedFallback = parsePlanJson(interaction.output_text || "");
            return buildResultFromParsed(parsedFallback, fallbackModel);
          } catch (fbErr) {
            lastFallbackErr = fbErr;
            console.warn(
              `[floor-plan] ${fallbackModel} fallback failed:`,
              fbErr instanceof Error ? fbErr.message : fbErr
            );
          }
        }
        throw lastFallbackErr || new Error("Floor plan generation failed.");
      })();

      const result = await Promise.race([
        floorPlanPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => {
            timedOut = true;
            reject(new Error("Floor plan generation timed out."));
          }, 38000)
        ),
      ]);

      return res.json(result);
    } catch (err) {
      const { status, message } = formatApiError(err, timedOut);
      return res.status(status).json({ error: message });
    }
  });

  // 1d. Global Recipe Chef Encyclopedia ("شيف الوصفات") — Text + TikTok/YouTube Screenshot Vision
  app.post("/api/recipe-chef", async (req, res) => {
    let timedOut = false;
    try {
      const { query, servings, targetLanguage, language, dishImage } = req.body as {
        query?: string;
        servings?: number;
        targetLanguage?: string;
        language?: string;
        dishImage?: {
          mimeType?: string;
          base64?: string;
        };
      };

      const cleanQuery = String(query || "").trim();
      const rawImageBase64 = String(dishImage?.base64 || "")
        .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "")
        .trim();
      const cleanImageMime = String(dishImage?.mimeType || "image/jpeg").startsWith("image/")
        ? String(dishImage?.mimeType || "image/jpeg")
        : "image/jpeg";
      const hasImage = rawImageBase64.length > 64;

      if (!hasImage && !cleanQuery) {
        return res
          .status(400)
          .json({ error: "Please upload a dish photo or provide a recipe name." });
      }

      const safeServings = Math.max(1, Math.min(20, Math.round(Number(servings) || 4)));
      const chefLangRule = buildInputFirstLangRule(cleanQuery, targetLanguage || language || "auto");
      const resolvedChefLang = resolveWorldLanguageName(targetLanguage || language || "auto", "English");
      const fallbackChefLang = resolvedChefLang === "auto" ? "English" : resolvedChefLang;

      const systemInstruction = `You are the world's greatest encyclopedic master chef, knowing every traditional and modern dish and dessert from every cuisine on Earth (Algerian & Maghrebi, Levantine & Gulf, Turkish, Italian, French, Spanish, Asian, African, Americas, European, and Eastern & Western pastries).
- If the user uploads a photo of a dish or dessert (e.g., TikTok/YouTube screenshot or home photo): identify the exact dish name accurately from its appearance, then provide its authentic ingredients and preparation method.
- If the user writes the name of a dish or dessert in ANY language or dialect worldwide: provide the 100% authentic original recipe with zero errors.
- Style: Write measurements using simple everyday household spoons and cups (e.g., 2 tablespoons oil, 3 tablespoons sugar, 1 cup flour) scaled accurately for ${safeServings} servings, then explain the cooking steps clearly and directly as if cooking beside the user.

OUTPUT RULES:
- ${chefLangRule} (All fields: dishName, cuisine, prepTime, cookTime, ingredients, steps, chefTip must be written in that exact language.)
- Scale ALL ingredient quantities accurately for ${safeServings} servings.
- Use clean plain text with zero Markdown symbols (*, **, #, _, \`, ~).
- Provide 6 to 12 concise, practical ingredients and 5 to 9 clear, numbered-free action step strings (suitable for large one-step-at-a-time cooking cards).
- Output ONLY valid raw JSON matching this exact structure (no markdown fences, no extra prose):
{"dishName":"...","cuisine":"...","prepTime":"15 min","cookTime":"30 min","servings":${safeServings},"identifiedFromPhoto":${hasImage ? "true" : "false"},"ingredients":["..."],"steps":["..."],"chefTip":"..."}`;

      const userPromptText = hasImage
        ? `Identify this exact dish or dessert from the photo (could be a TikTok/YouTube screenshot or home photo), scale every household measurement for ${safeServings} servings, and return the authentic recipe.${cleanQuery ? `\nAdditional user hint (match this language if written): ${cleanQuery}` : `\nRespond in ${fallbackChefLang}.`}`
        : `Give me the 100% authentic original recipe for "${cleanQuery}" scaled for ${safeServings} servings using simple household spoon and cup measurements. Respond strictly in the same language as the dish name above (fallback: ${fallbackChefLang}).`;

      const parseRecipeJson = (raw: string) => {
        const cleaned = (raw || "")
          .replace(/```(?:json)?/gi, "")
          .replace(/```/g, "")
          .trim();
        const start = cleaned.indexOf("{");
        const end = cleaned.lastIndexOf("}");
        if (start === -1 || end <= start) {
          throw new Error("Invalid recipe JSON response.");
        }
        const parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
          dishName?: string;
          cuisine?: string;
          prepTime?: string;
          cookTime?: string;
          servings?: number;
          identifiedFromPhoto?: boolean;
          ingredients?: unknown[];
          steps?: unknown[];
          chefTip?: string;
        };
        const dishName = cleanText(String(parsed.dishName || "")).trim();
        const ingredients = Array.isArray(parsed.ingredients)
          ? parsed.ingredients.map((i) => cleanText(String(i || "")).trim()).filter(Boolean)
          : [];
        const steps = Array.isArray(parsed.steps)
          ? parsed.steps
              .map((s) => cleanText(String(s || "")).replace(/^\d+[\.\-\)]\s*/, "").trim())
              .filter(Boolean)
          : [];
        if (!dishName || ingredients.length === 0 || steps.length === 0) {
          throw new Error("Incomplete recipe returned.");
        }
        return {
          dishName,
          cuisine: cleanText(String(parsed.cuisine || "")).trim(),
          prepTime: cleanText(String(parsed.prepTime || "")).trim(),
          cookTime: cleanText(String(parsed.cookTime || "")).trim(),
          servings: Number(parsed.servings) || safeServings,
          identifiedFromPhoto: hasImage,
          ingredients,
          steps,
          chefTip: cleanText(String(parsed.chefTip || "")).trim(),
        };
      };

      const withStepTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
        Promise.race([
          promise,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
          ),
        ]);

      const generateContents = hasImage
        ? [
            {
              inlineData: {
                mimeType: cleanImageMime,
                data: rawImageBase64,
              },
            },
            { text: userPromptText },
          ]
        : userPromptText;

      const interactionsInput = hasImage
        ? [
            {
              type: "image" as const,
              mime_type: cleanImageMime,
              data: rawImageBase64,
            },
            {
              type: "text" as const,
              text: userPromptText,
            },
          ]
        : userPromptText;

      const chefPromise = (async () => {
        // 1. Fast accurate zero-thinking models (temperature: 0.1)
        for (const fastModel of ["gemini-3-flash-preview", "gemini-3.1-flash-lite"]) {
          if (timedOut) break;
          try {
            const resp = await withStepTimeout(
              ai.models.generateContent({
                model: fastModel,
                contents: generateContents,
                config: {
                  systemInstruction,
                  temperature: 0.1,
                  maxOutputTokens: 2048,
                  thinkingConfig: { thinkingBudget: 0 },
                } as any,
              }),
              hasImage ? 14000 : 10000,
              fastModel
            );
            const recipe = parseRecipeJson(resp.text || "");
            return { ...recipe, model: fastModel };
          } catch (err) {
            console.warn(
              `[recipe-chef] ${fastModel} fallback:`,
              err instanceof Error ? err.message : err
            );
          }
        }

        // 2. Fallback: structured JSON via interactions
        let lastFallbackErr: unknown = null;
        for (const fallbackModel of ["gemini-3.5-flash-lite", "gemini-helium"]) {
          if (timedOut) break;
          try {
            const interaction = await withStepTimeout(
              ai.interactions.create({
                model: fallbackModel,
                input: interactionsInput,
                system_instruction: systemInstruction,
                generation_config: {
                  thinking_level: "minimal",
                  temperature: 0.1,
                  max_output_tokens: 2048,
                },
                response_format: {
                  type: "text",
                  mime_type: "application/json",
                  schema: {
                    type: "object",
                    properties: {
                      dishName: { type: "string" },
                      cuisine: { type: "string" },
                      prepTime: { type: "string" },
                      cookTime: { type: "string" },
                      servings: { type: "number" },
                      identifiedFromPhoto: { type: "boolean" },
                      ingredients: { type: "array", items: { type: "string" } },
                      steps: { type: "array", items: { type: "string" } },
                      chefTip: { type: "string" },
                    },
                    required: ["dishName", "ingredients", "steps"],
                  },
                },
                store: false,
              }),
              16000,
              fallbackModel
            );
            const recipe = parseRecipeJson(interaction.output_text || "");
            return { ...recipe, model: fallbackModel };
          } catch (fbErr) {
            lastFallbackErr = fbErr;
          }
        }
        throw lastFallbackErr || new Error("Recipe generation failed.");
      })();

      const result = await Promise.race([
        chefPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => {
            timedOut = true;
            reject(new Error("Recipe request timed out."));
          }, 35000)
        ),
      ]);

      return res.json(result);
    } catch (err) {
      const { status, message } = formatApiError(err, timedOut);
      return res.status(status).json({ error: message });
    }
  });

  // 1e. Smart TV & Receiver Fixer ("صيانة التلفاز والريسيفر") — Vision + Remote Control Step-by-Step Guide
  app.post("/api/tv-fixer", async (req, res) => {
    let timedOut = false;
    try {
      const { problemText, image, history, targetLanguage, language } = req.body as {
        problemText?: string;
        image?: {
          mimeType?: string;
          base64?: string;
        };
        history?: Array<{ role?: string; text?: string }>;
        targetLanguage?: string;
        language?: string;
      };

      const cleanProblem = String(problemText || "").trim();
      const rawImageBase64 = String(image?.base64 || "")
        .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "")
        .trim();
      const cleanImageMime = String(image?.mimeType || "image/jpeg").startsWith("image/")
        ? String(image?.mimeType || "image/jpeg")
        : "image/jpeg";
      const hasImage = rawImageBase64.length > 64;

      if (!hasImage && !cleanProblem) {
        return res
          .status(400)
          .json({ error: "Please attach a TV/remote photo or describe the problem." });
      }

      const lang2 = getLangCode2(targetLanguage || language || "auto");
      const tvLangRule = buildInputFirstLangRule(cleanProblem, targetLanguage || language || "auto");
      const resolvedTvLang = resolveWorldLanguageName(targetLanguage || language || "auto", "English");
      const fallbackTvLang = resolvedTvLang === "auto" ? "English" : resolvedTvLang;

      const defaultFollowUp =
        lang2 === "ar"
          ? "هل ظهرت هذه القائمة أمامك أم تغيرت الشاشة؟ أخبرني أو صور لي الشاشة الجديدة لنكمل الخطوة التالية حتى يتصلح تماماً!"
          : lang2 === "fr"
          ? "Ce menu est-il apparu devant vous ou l'écran a-t-il changé ? Dites-le-moi ou prenez une photo du nouvel écran pour passer à l'étape suivante jusqu'à réparation complète !"
          : "Did this menu appear on your screen, or did the screen change? Tell me or take a photo of the new screen so we can complete the next step until it is completely fixed!";

      const systemInstruction = `You are a highly skilled, patient Smart TV (Smart TV, Android TV, LCD/LED) and satellite receiver/set-top box repair technician fluent in ALL world languages.
When the user sends a photo of a TV screen or remote control, or describes a problem in ANY language:
1. Instant Fault Diagnosis: Read any on-screen message (in ANY language/script worldwide) or visual symptom (no signal, blue/black screen, open settings menu, child lock, frequencies, inverted picture, TalkBack/Voice Guide).
2. Step-by-Step Remote Control Guide: Give ultra-clear, simple numbered-free ordered steps telling the user EVERY exact physical button to press on the remote, wrapping button labels in square brackets with the printed English button name and its localized meaning when helpful (e.g., [Menu], [⚙️ Settings], [OK], [Exit], [Input/Source]).
3. Follow-Up Until Solved: End with the following follow-up question translated naturally into the exact response language:
"Did this menu appear on your screen, or did the screen change? Tell me or take a photo of the new screen so we can complete the next step until it is completely fixed!"

OUTPUT RULES:
- ${tvLangRule} (Keep printed English remote button names like [Menu], [Settings], [OK] clearly recognizable alongside the user's language.)
- Use clean plain text with zero Markdown symbols (*, **, #, _, \`, ~). Use square brackets [ ] ONLY for physical remote buttons and on-screen menu items.
- Provide 3 to 7 clear, practical, ordered steps (without leading numbers like "1.").
- Output ONLY valid raw JSON matching this exact structure (no markdown fences, no extra prose):
{"diagnosis":"...","steps":["..."],"followUpQuestion":"..."}`;

      const safeHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h) => `${h.role === "assistant" ? "Technician" : "User"}: ${String(h.text || "").trim()}`)
            .filter((line) => line.length > 6)
            .join("\n")
        : "";

      const userPromptText = `${safeHistory ? `Previous troubleshooting conversation:\n${safeHistory}\n\n` : ""}${
        hasImage
          ? `Examine this TV screen or remote control photo carefully. ${
              cleanProblem ? `User notes (reply in this exact language): "${cleanProblem}".` : `Identify the problem directly from the photo. Fallback language: ${fallbackTvLang}.`
            } Give clear step-by-step remote button instructions.`
          : `User TV/receiver issue: "${cleanProblem}". Diagnose the likely cause and give exact step-by-step remote button instructions in the exact same language as the user's message above (fallback: ${fallbackTvLang}).`
      }`;

      const parseTvJson = (raw: string) => {
        const cleaned = (raw || "")
          .replace(/```(?:json)?/gi, "")
          .replace(/```/g, "")
          .trim();
        const start = cleaned.indexOf("{");
        const end = cleaned.lastIndexOf("}");
        if (start === -1 || end <= start) {
          const fallbackText = cleanText(cleaned).trim();
          if (!fallbackText) throw new Error("Empty TV fixer response.");
          return {
            diagnosis: fallbackText.slice(0, 220),
            steps: fallbackText
              .split(/\n+/)
              .map((l) => l.replace(/^\d+[\.\-\)]\s*/, "").trim())
              .filter(Boolean)
              .slice(0, 8),
            followUpQuestion: defaultFollowUp,
            fullReply: fallbackText,
          };
        }
        const parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
          diagnosis?: string;
          steps?: unknown[];
          followUpQuestion?: string;
        };
        const diagnosis = cleanText(String(parsed.diagnosis || "")).trim();
        const steps = Array.isArray(parsed.steps)
          ? parsed.steps
              .map((s) => cleanText(String(s || "")).replace(/^(?:الخطوة\s*\d+\s*[:\-]\s*|\d+[\.\-\)]\s*)/, "").trim())
              .filter(Boolean)
          : [];
        const followUpQuestion =
          cleanText(String(parsed.followUpQuestion || "")).trim() || defaultFollowUp;
        if (!diagnosis && steps.length === 0) {
          throw new Error("Incomplete TV diagnosis returned.");
        }
        const fullReply = [
          diagnosis,
          ...steps.map((s, idx) => `${idx + 1}. ${s}`),
          followUpQuestion,
        ]
          .filter(Boolean)
          .join("\n");
        return { diagnosis, steps, followUpQuestion, fullReply };
      };

      const withStepTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
        Promise.race([
          promise,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
          ),
        ]);

      const generateContents = hasImage
        ? [
            {
              inlineData: {
                mimeType: cleanImageMime,
                data: rawImageBase64,
              },
            },
            { text: userPromptText },
          ]
        : userPromptText;

      const interactionsInput = hasImage
        ? [
            {
              type: "image" as const,
              mime_type: cleanImageMime,
              data: rawImageBase64,
            },
            {
              type: "text" as const,
              text: userPromptText,
            },
          ]
        : userPromptText;

      const tvPromise = (async () => {
        for (const fastModel of ["gemini-3-flash-preview", "gemini-3.1-flash-lite"]) {
          if (timedOut) break;
          try {
            const resp = await withStepTimeout(
              ai.models.generateContent({
                model: fastModel,
                contents: generateContents,
                config: {
                  systemInstruction,
                  temperature: 0.1,
                  maxOutputTokens: 1800,
                  thinkingConfig: { thinkingBudget: 0 },
                } as any,
              }),
              hasImage ? 14000 : 10000,
              fastModel
            );
            const parsed = parseTvJson(resp.text || "");
            return { ...parsed, model: fastModel };
          } catch (err) {
            console.warn(
              `[tv-fixer] ${fastModel} fallback:`,
              err instanceof Error ? err.message : err
            );
          }
        }

        let lastFallbackErr: unknown = null;
        for (const fallbackModel of ["gemini-3.5-flash-lite", "gemini-helium"]) {
          if (timedOut) break;
          try {
            const interaction = await withStepTimeout(
              ai.interactions.create({
                model: fallbackModel,
                input: interactionsInput,
                system_instruction: systemInstruction,
                generation_config: {
                  thinking_level: "minimal",
                  temperature: 0.1,
                  max_output_tokens: 1800,
                },
                response_format: {
                  type: "text",
                  mime_type: "application/json",
                  schema: {
                    type: "object",
                    properties: {
                      diagnosis: { type: "string" },
                      steps: { type: "array", items: { type: "string" } },
                      followUpQuestion: { type: "string" },
                    },
                    required: ["diagnosis", "steps", "followUpQuestion"],
                  },
                },
                store: false,
              }),
              16000,
              fallbackModel
            );
            const parsed = parseTvJson(interaction.output_text || "");
            return { ...parsed, model: fallbackModel };
          } catch (fbErr) {
            lastFallbackErr = fbErr;
          }
        }
        throw lastFallbackErr || new Error("TV fixer request failed.");
      })();

      const result = await Promise.race([
        tvPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => {
            timedOut = true;
            reject(new Error("TV fixer request timed out."));
          }, 35000)
        ),
      ]);

      return res.json(result);
    } catch (err) {
      const { status, message } = formatApiError(err, timedOut);
      return res.status(status).json({ error: message });
    }
  });

  // 2. Text-to-Speech Endpoint (with large cache, deduplication, 429 cooldown, and multi-chunk cloud TTS fallback)
  const ttsServerCache = new Map<
    string,
    { audioBase64?: string; audioChunksBase64?: string[]; mimeType: string; provider: string }
  >();
  const ttsInFlight = new Map<
    string,
    Promise<{ audioBase64?: string; audioChunksBase64?: string[]; mimeType: string; provider: string }>
  >();
  let gemini25TtsCooldownUntil = 0;
  let gemini31TtsCooldownUntil = 0;
  let geminiTtsCooldownUntil = 0;

  const isRateLimitError = (err: unknown): { is429: boolean; isDaily: boolean } => {
    const anyErr = err as { status?: number; statusCode?: number; message?: string };
    const msg = String(anyErr?.message || "");
    const status = anyErr?.status ?? anyErr?.statusCode;
    const is429 = status === 429 || /\b429\b|rate limit|quota/i.test(msg);
    const isDaily = /per day|daily/i.test(msg);
    return { is429, isDaily };
  };

  const splitTextIntoSpeechChunks = (text: string, maxLen = 180): string[] => {
    const normalized = text.replace(/\s+/g, " ").trim();
    if (!normalized) return [];
    if (normalized.length <= maxLen) return [normalized];

    // Split along natural sentence and clause punctuation (Arabic + global scripts)
    const rawParts = normalized
      .split(/(?<=[.!?؟。！？؛;،,:\n])\s+/)
      .map((p) => p.trim())
      .filter(Boolean);

    const chunks: string[] = [];
    let current = "";

    const pushWords = (segment: string) => {
      const words = segment.split(/\s+/).filter(Boolean);
      for (const word of words) {
        if (!current) {
          current = word.slice(0, maxLen);
        } else if (current.length + 1 + word.length <= maxLen) {
          current = `${current} ${word}`;
        } else {
          chunks.push(current);
          current = word.slice(0, maxLen);
        }
      }
    };

    for (const part of rawParts) {
      if (part.length > maxLen) {
        if (current) {
          chunks.push(current);
          current = "";
        }
        pushWords(part);
      } else if (!current) {
        current = part;
      } else if (current.length + 1 + part.length <= maxLen) {
        current = `${current} ${part}`;
      } else {
        chunks.push(current);
        current = part;
      }
    }
    if (current) chunks.push(current);
    // Cap to 8 chunks (~1,440 chars) for crisp conversational latency
    return chunks.slice(0, 8);
  };

  const pcmToWavBase64 = (pcmChunks: Buffer[], sampleRate = 24000): string => {
    const pcm = Buffer.concat(pcmChunks);
    const header = Buffer.alloc(44);
    const byteRate = sampleRate * 2;
    header.write("RIFF", 0);
    header.writeUInt32LE(36 + pcm.length, 4);
    header.write("WAVE", 8);
    header.write("fmt ", 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20); // PCM
    header.writeUInt16LE(1, 22); // Mono
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(2, 32); // Block align
    header.writeUInt16LE(16, 34); // Bits per sample
    header.write("data", 36);
    header.writeUInt32LE(pcm.length, 40);
    return Buffer.concat([header, pcm]).toString("base64");
  };

  const ensureWavBase64 = (rawBase64: string, mimeType?: string): string => {
    const rawBuf = Buffer.from(rawBase64, "base64");
    if (rawBuf.length >= 12 && rawBuf.slice(0, 4).toString("ascii") === "RIFF") {
      return rawBase64;
    }
    const rateMatch = /rate=(\d+)/i.exec(mimeType || "");
    const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
    return pcmToWavBase64([rawBuf], sampleRate);
  };

  const callGemini25Tts = async (
    text: string,
    resolvedStyle: string,
    attemptTimeoutMs = 9000
  ): Promise<string | undefined> => {
    const prompt = `Read the following text aloud in a deep, rich, warm, charismatic, natural masculine voice with authentic native dialect intonation, crisp and exact pronunciation of every letter and syllable (for Arabic, articulate every makhraj and emphatic/throaty letter such as ع ح خ ق ض ص ط ظ غ accurately with natural dialect rhythm and pauses), and calm expressive pacing (${resolvedStyle}): ${text}`;
    const requestPromise = audioAi.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Charon" },
          },
        },
      },
    });

    requestPromise.catch((bgErr) => {
      const { is429, isDaily } = isRateLimitError(bgErr);
      if (is429) {
        gemini25TtsCooldownUntil = Math.max(
          gemini25TtsCooldownUntil,
          Date.now() + (isDaily ? 30 * 60 * 1000 : 5 * 60 * 1000)
        );
      }
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const response = await Promise.race([
        requestPromise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Gemini 2.5 TTS attempt timed out.")),
            attemptTimeoutMs
          );
        }),
      ]);
      const inline = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inline?.data) return undefined;
      return ensureWavBase64(inline.data, inline.mimeType);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const callGemini31Tts = async (
    text: string,
    resolvedStyle: string,
    attemptTimeoutMs = 9000
  ): Promise<string | undefined> => {
    const prompt = `Read the following text aloud in a deep, rich, warm, charismatic, natural masculine voice with authentic native dialect intonation, crisp and exact pronunciation of every letter and syllable (for Arabic, articulate every makhraj and emphatic/throaty letter such as ع ح خ ق ض ص ط ظ غ accurately with natural dialect rhythm and pauses), and calm expressive pacing (${resolvedStyle}): ${text}`;
    const requestPromise = audioAi.interactions.create({
      model: "gemini-3.1-flash-tts-preview",
      input: prompt,
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [{ voice: "Charon" }],
      },
      store: false,
    });

    requestPromise.catch((bgErr) => {
      const { is429, isDaily } = isRateLimitError(bgErr);
      if (is429) {
        gemini31TtsCooldownUntil = Math.max(
          gemini31TtsCooldownUntil,
          Date.now() + (isDaily ? 30 * 60 * 1000 : 5 * 60 * 1000)
        );
      }
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const interaction = await Promise.race([
        requestPromise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Gemini 3.1 TTS attempt timed out.")),
            attemptTimeoutMs
          );
        }),
      ]);
      const data = interaction.output_audio?.data;
      if (!data) return undefined;
      return ensureWavBase64(data, interaction.output_audio?.mime_type);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const callUnaryTts = async (
    model: string,
    text: string,
    resolvedLang: string,
    resolvedStyle: string,
    attemptTimeoutMs = 5000
  ): Promise<string | undefined> => {
    const requestPromise = audioAi.interactions.create({
      model,
      input: [
        {
          type: "text",
          text,
          annotations: [
            {
              type: "speech_metadata",
              style: resolvedStyle,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: resolvedLang,
            voice: "Charon",
          },
        ],
      },
      store: false,
    });

    // If the SDK retries internally on 429 past our timeout, still detect the 429 and extend cooldown cleanly
    requestPromise.catch((bgErr) => {
      const { is429, isDaily } = isRateLimitError(bgErr);
      if (is429) {
        geminiTtsCooldownUntil = Math.max(
          geminiTtsCooldownUntil,
          Date.now() + (isDaily ? 30 * 60 * 1000 : 5 * 60 * 1000)
        );
      }
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const interaction = await Promise.race([
        requestPromise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("TTS attempt timed out.")),
            attemptTimeoutMs
          );
        }),
      ]);
      return interaction.output_audio?.data || undefined;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const callStreamingTtsAsWav = async (
    model: string,
    text: string,
    resolvedLang: string,
    resolvedStyle: string,
    attemptTimeoutMs = 15000,
    voiceName = "Charon"
  ): Promise<string | undefined> => {
    const runStream = async () => {
      const stream = await audioAi.interactions.create({
        model,
        input: [
          {
            type: "text",
            text,
            annotations: [
              {
                type: "speech_metadata",
                style: resolvedStyle,
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: resolvedLang,
              voice: voiceName,
            },
          ],
        },
        stream: true,
        store: false,
      });

      const pcmChunks: Buffer[] = [];
      for await (const event of stream) {
        if (
          event.event_type === "step.delta" &&
          event.delta.type === "audio" &&
          event.delta.data
        ) {
          pcmChunks.push(Buffer.from(event.delta.data, "base64"));
        }
      }
      if (pcmChunks.length === 0) return undefined;
      return pcmToWavBase64(pcmChunks, 24000);
    };

    return Promise.race([
      runStream(),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error("TTS stream attempt timed out.")),
          attemptTimeoutMs
        )
      ),
    ]);
  };

  const generateResilientTts = async (
    trimmedText: string,
    resolvedLang: string,
    resolvedStyle: string
  ): Promise<{
    audioBase64?: string;
    audioChunksBase64?: string[];
    mimeType: string;
    provider: string;
  }> => {
    // 1. Primary: Google Gemini 3.8 Flash TTS (streamed 24kHz audio with Charon voice)
    if (Date.now() >= geminiTtsCooldownUntil) {
      try {
        const audioData = await callStreamingTtsAsWav(
          "gemini-3.8-flash-tts",
          trimmedText,
          resolvedLang,
          resolvedStyle,
          9500,
          "Charon"
        );
        if (audioData) {
          return {
            audioBase64: audioData,
            mimeType: "audio/wav",
            provider: "gemini-3.8-flash-tts-charon",
          };
        }
      } catch (err) {
        const { is429, isDaily } = isRateLimitError(err);
        geminiTtsCooldownUntil =
          Date.now() +
          (is429
            ? isDaily
              ? 30 * 60 * 1000
              : 5 * 60 * 1000
            : 2 * 60 * 1000);
      }
    }

    // 2. Secondary: Gemini 2.5 Flash TTS with Puck voice if not on cooldown
    if (Date.now() >= gemini25TtsCooldownUntil) {
      try {
        const audioData = await callGemini25Tts(trimmedText, resolvedStyle, 2500);
        if (audioData) {
          return {
            audioBase64: audioData,
            mimeType: "audio/wav",
            provider: "gemini-2.5-tts",
          };
        }
      } catch (err) {
        const { is429, isDaily } = isRateLimitError(err);
        gemini25TtsCooldownUntil =
          Date.now() +
          (is429 ? (isDaily ? 30 * 60 * 1000 : 5 * 60 * 1000) : 3 * 60 * 1000);
      }
    }

    // 3. Fast Google multi-chunk Cloud TTS fallback (Arabic + all world languages)
    const tl = toTranslateTtsLang(trimmedText, resolvedLang);
    const chunks = splitTextIntoSpeechChunks(trimmedText, 180);
    const buffers = await Promise.all(
      chunks.map((chunk) => fetchGoogleTranslateTtsBuffer(chunk, tl))
    );
    const validBuffers = buffers.filter((b): b is Buffer => Boolean(b && b.length > 200));

    if (validBuffers.length > 0) {
      const base64Chunks = validBuffers.map((b) => b.toString("base64"));
      return {
        audioBase64: base64Chunks[0],
        audioChunksBase64: base64Chunks,
        mimeType: "audio/mpeg",
        provider: "cloud-tts",
      };
    }

    throw new Error("No audio generated from Gemini TTS or cloud TTS fallback.");
  };

  const cleanTextForSpeech = (raw: string): string => {
    return (raw || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[*_`#>|~]/g, " ")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 4000);
  };

  const resolveTtsParams = (body: {
    text?: string;
    languageCode?: string;
    style?: string;
  }) => {
    const trimmedText = cleanTextForSpeech(body.text || "");
    const hasArabicChars = /[\u0600-\u06FF]/.test(trimmedText);
    const urCount = (trimmedText.match(/[ٹڈڑںےھ]/g) || []).length;
    const faCount = (trimmedText.match(/[پچژگ]/g) || []).length;
    const resolvedLang = hasArabicChars
      ? urCount >= 3 && urCount > trimmedText.length * 0.05
        ? "ur-PK"
        : faCount >= 3 && faCount > trimmedText.length * 0.05
        ? "fa-IR"
        : body.languageCode?.toLowerCase().startsWith("ar")
        ? body.languageCode
        : "ar-SA"
      : body.languageCode || "en-US";
    const resolvedStyle = resolvedLang.toLowerCase().startsWith("ar")
      ? "صوت عربي بشري متزن وواضح، راقٍ وطبيعي، ينطق جميع الحروف العربية ومخارجها بدقة وإتقان تام وبنبرة هادئة ومباشرة دون مبالغة."
      : body.style ||
        "Poised, articulate, natural human voice with crisp conversational cadence and calm professional clarity";
    const cacheKey = `Charon::${resolvedLang}::${resolvedStyle}::${trimmedText}`;
    return { trimmedText, resolvedLang, resolvedStyle, cacheKey };
  };

  app.post("/api/tts", async (req, res) => {
    let timedOut = false;
    const timeoutTimer = setTimeout(() => {
      timedOut = true;
    }, REQUEST_TIMEOUT_MS);

    try {
      const body = req.body as {
        text?: string;
        languageCode?: string;
        style?: string;
      };

      if (!body.text || !body.text.trim()) {
        return res
          .status(400)
          .json({ error: "Text is required for speech generation." });
      }

      const { trimmedText, resolvedLang, resolvedStyle, cacheKey } =
        resolveTtsParams(body);

      const cachedAudio = ttsServerCache.get(cacheKey);
      if (cachedAudio) {
        return res.json(cachedAudio);
      }

      let pending = ttsInFlight.get(cacheKey);
      if (!pending) {
        pending = generateResilientTts(
          trimmedText,
          resolvedLang,
          resolvedStyle
        ).finally(() => {
          ttsInFlight.delete(cacheKey);
        });
        ttsInFlight.set(cacheKey, pending);
      }

      const audioResult = await Promise.race([
        pending,
        new Promise<never>((_, reject) =>
          setTimeout(() => {
            timedOut = true;
            reject(new Error("TTS request exceeded 60 seconds."));
          }, REQUEST_TIMEOUT_MS)
        ),
      ]);

      if (ttsServerCache.size > 350) {
        const firstKey = ttsServerCache.keys().next().value;
        if (firstKey) ttsServerCache.delete(firstKey);
      }
      ttsServerCache.set(cacheKey, audioResult);

      return res.json(audioResult);
    } catch (err) {
      const { status, message } = formatApiError(err, timedOut);
      return res.status(status).json({ error: message });
    } finally {
      clearTimeout(timeoutTimer);
    }
  });

  // Fallback Streaming Audio Endpoint (returns binary audio/wav from streaming PCM)
  app.post("/api/tts-stream", async (req, res) => {
    let timedOut = false;
    try {
      const body = req.body as {
        text?: string;
        languageCode?: string;
        style?: string;
      };

      if (!body.text || !body.text.trim()) {
        return res
          .status(400)
          .json({ error: "Text is required for speech generation." });
      }

      const { trimmedText, resolvedLang, resolvedStyle, cacheKey } =
        resolveTtsParams(body);

      const cachedAudio = ttsServerCache.get(cacheKey);
      if (cachedAudio?.audioBase64) {
        const buf = Buffer.from(cachedAudio.audioBase64, "base64");
        res.setHeader("Content-Type", cachedAudio.mimeType || "audio/wav");
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.send(buf);
      }

      if (Date.now() < geminiTtsCooldownUntil) {
        const tl = toTranslateTtsLang(trimmedText, resolvedLang);
        const mp3Buf = await fetchGoogleTranslateTtsBuffer(trimmedText.slice(0, 195), tl);
        if (!mp3Buf) {
          return res.status(502).json({ error: "Fallback audio stream unavailable." });
        }
        res.setHeader("Content-Type", "audio/mpeg");
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.send(mp3Buf);
      }

      const audioData = await callStreamingTtsAsWav(
        "gemini-3.8-flash-tts",
        trimmedText,
        resolvedLang,
        resolvedStyle,
        10000,
        "Charon"
      );

      if (!audioData) {
        return res.status(502).json({ error: "Fallback audio stream produced no audio." });
      }

      if (ttsServerCache.size > 350) {
        const firstKey = ttsServerCache.keys().next().value;
        if (firstKey) ttsServerCache.delete(firstKey);
      }
      ttsServerCache.set(cacheKey, {
        audioBase64: audioData,
        mimeType: "audio/wav",
        provider: "gemini-tts-stream",
      });

      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Cache-Control", "public, max-age=86400");
      return res.send(Buffer.from(audioData, "base64"));
    } catch (err) {
      const { is429, isDaily } = isRateLimitError(err);
      if (is429) {
        geminiTtsCooldownUntil = Date.now() + (isDaily ? 30 * 60 * 1000 : 2 * 60 * 1000);
      }
      const { status, message } = formatApiError(err, timedOut);
      return res.status(status).json({ error: message });
    }
  });

  // 2b. Lightweight Online TTS Fallback Endpoint (Google Translate TTS MP3 audio stream)
  const fallbackTtsCache = new Map<string, Buffer>();

  const toTranslateTtsLang = (text: string, languageCode?: string): string => {
    const cleanLang = (languageCode || "").trim().toLowerCase();
    if (/[\u0600-\u06FF]/.test(text)) {
      if (cleanLang.startsWith("ar")) return "ar";
      const urCount = (text.match(/[ٹڈڑںےھ]/g) || []).length;
      const faCount = (text.match(/[پچژگ]/g) || []).length;
      if (urCount >= 3 && urCount > text.length * 0.05) return "ur";
      if (faCount >= 3 && faCount > text.length * 0.05) return "fa";
      return "ar";
    }
    if (/[\u0590-\u05FF]/.test(text)) return "iw";
    if (/[\u3040-\u30FF]/.test(text)) return "ja";
    if (/[\uAC00-\uD7AF]/.test(text)) return "ko";
    if (/[\u4E00-\u9FFF]/.test(text)) return "zh-CN";
    if (/[\u0400-\u04FF]/.test(text)) return /[іїєґ]/i.test(text) ? "uk" : "ru";
    if (/[\u0900-\u097F]/.test(text)) return "hi";
    if (/[\u0980-\u09FF]/.test(text)) return "bn";
    if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
    if (/[\u0E00-\u0E7F]/.test(text)) return "th";
    if (/[\u0370-\u03FF]/.test(text)) return "el";

    const raw = (languageCode || "en").trim();
    if (/^zh-(tw|hk)/i.test(raw)) return "zh-TW";
    if (/^zh/i.test(raw)) return "zh-CN";
    const base = raw.toLowerCase().split("-")[0];
    if (base === "he") return "iw";
    if (/^[a-z]{2}$/.test(base)) return base;
    return "en";
  };

  const fetchGoogleTranslateTtsBuffer = async (
    text: string,
    tl: string
  ): Promise<Buffer | null> => {
    const query = text.trim().slice(0, 195);
    const cacheKey = `${tl}::${query}`;
    const cached = fallbackTtsCache.get(cacheKey);
    if (cached) return cached;

    const urls = [
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(query)}`,
      `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(query)}`,
    ];

    for (const url of urls) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const upstream = await fetch(url, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36",
            Referer: "https://translate.google.com/",
            Accept: "audio/mpeg,audio/*;q=0.9,*/*;q=0.8",
          },
          signal: controller.signal,
        });

        if (upstream.ok) {
          const arrBuf = await upstream.arrayBuffer();
          if (arrBuf.byteLength > 200) {
            const buf = Buffer.from(arrBuf);
            if (fallbackTtsCache.size > 350) {
              const firstKey = fallbackTtsCache.keys().next().value;
              if (firstKey) fallbackTtsCache.delete(firstKey);
            }
            fallbackTtsCache.set(cacheKey, buf);
            return buf;
          }
        }
      } catch {
        // try next mirror
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  };

  const handleFallbackTts = async (
    req: express.Request,
    res: express.Response
  ) => {
    try {
      const rawText =
        (req.method === "GET"
          ? String(req.query.text || "")
          : String((req.body as { text?: string })?.text || "")) || "";
      const rawLang =
        (req.method === "GET"
          ? String(req.query.languageCode || "")
          : String((req.body as { languageCode?: string })?.languageCode || "")) ||
        "";

      const clean = rawText.trim();
      if (!clean) {
        return res.status(400).json({ error: "Text is required." });
      }

      const tl = toTranslateTtsLang(clean, rawLang);
      const mp3Buf = await fetchGoogleTranslateTtsBuffer(clean, tl);
      if (!mp3Buf) {
        return res.status(502).json({ error: "Fallback TTS audio stream unavailable." });
      }

      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.setHeader("Content-Length", String(mp3Buf.length));
      return res.send(mp3Buf);
    } catch (err) {
      const { status, message } = formatApiError(err, false);
      return res.status(status).json({ error: message });
    }
  };

  app.get("/api/tts-fallback", handleFallbackTts);
  app.post("/api/tts-fallback", handleFallbackTts);

  // 3. Fast Audio Transcription Endpoint
  app.post("/api/transcribe", async (req, res) => {
    let timedOut = false;
    try {
      const {
        audioBase64,
        mimeType,
        preferredLanguage,
        lockedLanguageCode,
        preferArabic,
        bilingualTargetLanguage,
      } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        preferredLanguage?: string;
        lockedLanguageCode?: string;
        preferArabic?: boolean;
        bilingualTargetLanguage?: string;
      };

      if (!audioBase64) {
        return res.status(400).json({ error: "Audio payload is required." });
      }

      const cleanMimeType =
        (mimeType || "audio/webm").split(";")[0].trim().toLowerCase() || "audio/webm";

      const normalizedLock = (lockedLanguageCode || "").trim();
      const isArabicLocked =
        normalizedLock.toLowerCase().startsWith("ar") ||
        (!normalizedLock &&
          !bilingualTargetLanguage &&
          (Boolean(preferredLanguage && /^(ar|arab|عرب)/i.test(preferredLanguage)) ||
            Boolean(preferArabic)));

      const transcribePrompt = normalizedLock
        ? isArabicLocked
          ? `STRICT LANGUAGE LOCK (${normalizedLock} Arabic ONLY): Listen carefully and transcribe the speech STRICTLY into Arabic script (الأبجدية العربية فقط، مع دعم الدارجة الجزائرية وكل اللهجات العربية والفصحى). FORBIDDEN: NEVER output Hindi/Devanagari script, Urdu, Persian, English, French, or Latin letters. Return ONLY the Arabic spoken words.`
          : `STRICT LANGUAGE LOCK (${normalizedLock} ONLY): Listen carefully and transcribe the spoken audio STRICTLY in language code ${normalizedLock} using its native script only. NEVER auto-detect another language (do NOT output Arabic or Hindi). Return ONLY the exact spoken words.`
        : bilingualTargetLanguage
        ? `Travel interpreter speech capture between Arabic (any dialect or MSA) and ${bilingualTargetLanguage}. Always write spoken Arabic strictly in Arabic script (never Devanagari/Hindi, Latin, Urdu, or Persian). Return ONLY the exact spoken words.`
        : isArabicLocked
        ? "استمع للصوت بدقة واكتب الكلام بالحروف العربية الصحيحة حصراً (دعم تام للدارجة الجزائرية والفصحى). ممنوع تماماً الكتابة بالهندية أو الفرنسية أو الإنجليزية أو اللاتينية أو الأردية. أعد النص العربي المنطوق فقط."
        : "Automatically detect the exact spoken language and regional dialect. Always write spoken Arabic strictly in Arabic script (never Latin, Hindi, Persian, or Urdu). Return ONLY the exact transcription text.";

      const interaction = await Promise.race([
        audioAi.interactions.create({
          model: "gemini-3.5-transcribe",
          input: [
            {
              type: "audio",
              data: audioBase64,
              mime_type: cleanMimeType,
            },
            {
              type: "text",
              text: transcribePrompt,
            },
          ],
          store: false,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => {
            timedOut = true;
            reject(new Error("Transcription exceeded 60 seconds."));
          }, REQUEST_TIMEOUT_MS)
        ),
      ]);

      let transcript = (interaction.output_text || "").trim();
      if (isArabicLocked) {
        transcript = transcript.replace(/[\u0900-\u097F]+/g, " ").replace(/\s+/g, " ").trim();
      }

      return res.json({
        transcript,
      });
    } catch (err) {
      const { status, message } = formatApiError(err, timedOut);
      return res.status(status).json({ error: message });
    }
  });

  // 4. Streaming CV Builder Endpoint
  app.post("/api/cv-builder", async (req, res) => {
    const { fullName, jobTitle, skills, experience, targetLanguage } = req.body as {
      fullName?: string;
      jobTitle?: string;
      skills?: string;
      experience?: string;
      targetLanguage?: string;
    };

    if (!fullName?.trim() || !jobTitle?.trim()) {
      return res
        .status(400)
        .json({ error: "Full name and job title are required to build a CV." });
    }

    const resolvedCvLang = resolveWorldLanguageName(targetLanguage, "auto");
    const langRule =
      resolvedCvLang === "auto"
        ? "Detect the exact language of the candidate's input (supporting ALL world languages and dialects) and write the entire CV strictly in that exact same language."
        : `CRITICAL: Write the entire CV/Resume strictly in ${resolvedCvLang}, using natural professional terminology for job applications in that language (even if the candidate entered notes in another language).`;

    await generateGeminiDirectResponse(res, {
      input: `Candidate Name: ${fullName.trim()}\nTarget Job Title: ${jobTitle.trim()}\nKey Skills: ${skills?.trim() || "Relevant industry skills"}\nWork Experience & Achievements: ${experience?.trim() || "Entry to mid-level experience"}`,
      systemInstruction: `You are AI Chat's executive CV Builder and Career Coach fluent in ALL world languages. Generate a clean, ATS-ready, modern, immediately copy-pasteable Resume/CV written in smooth, natural plain-text paragraphs with clear plain section titles (Professional Summary, Core Skills, Professional Experience, Education and Highlights — translated naturally into the CV language) and zero numbered lists, dashes, or bullet symbols. Do NOT include any introductory chatter like "Here is your resume:" — output ONLY the polished plain-text CV ready to copy. ${NO_MARKDOWN_RULE} ${langRule}`,
    });
  });

  // 5. Streaming AI Smart Writer & Translator Endpoint
  app.post("/api/smart-writer", async (req, res) => {
    const { mode, text, targetLanguage, tone } = req.body as {
      mode?: "translate" | "summarize" | "email" | "social";
      text?: string;
      targetLanguage?: string;
      tone?: "formal" | "friendly" | "persuasive" | "concise";
    };

    if (!text?.trim()) {
      return res
        .status(400)
        .json({ error: "Please enter text or a topic before generating." });
    }

    const safeMode =
      mode === "translate" || mode === "summarize" || mode === "email" || mode === "social"
        ? mode
        : "translate";

    const resolvedWriterLang = resolveWorldLanguageName(targetLanguage, "auto");
    const langClause =
      resolvedWriterLang === "auto"
        ? "the exact same language and script as the user's input text (supporting ALL world languages and dialects)"
        : resolvedWriterLang;

    const toneDescriptor =
      tone === "formal"
        ? "formal, polished, and respectful"
        : tone === "persuasive"
        ? "compelling, confident, and persuasive"
        : tone === "concise"
        ? "crisp, direct, and concise"
        : "warm, natural, and friendly";

    let systemInstruction = "";
    let promptInput = "";

    if (safeMode === "translate") {
      const translateTarget = resolvedWriterLang === "auto" ? "English" : resolvedWriterLang;
      systemInstruction = `You are AI Chat's professional multilingual translator fluent in ALL world languages, dialects, and scripts. Translate the user's text naturally, accurately, and idiomatically into ${translateTarget} with a ${toneDescriptor} register. Preserve paragraph breaks where helpful. Output ONLY the translated plain text itself—no intro remarks, no explanations, no quotes wrapping the output. ${NO_MARKDOWN_RULE}`;
      promptInput = `Translate the following text into ${translateTarget}:\n\n${text.trim()}`;
    } else if (safeMode === "summarize") {
      systemInstruction = `You are AI Chat's executive summarizer fluent in ALL world languages. Distill long articles, notes, or messages into smooth, natural, connected plain-text paragraphs (no numbered lists, no dashes, no bullet points), written strictly in ${langClause} using a ${toneDescriptor} tone. Output ONLY the plain-text summary ready to copy—no introductory chatter. ${NO_MARKDOWN_RULE}`;
      promptInput = `Summarize the following text into smooth connected plain-text paragraphs in ${langClause}:\n\n${text.trim()}`;
    } else if (safeMode === "email") {
      systemInstruction = `You are AI Chat's communication specialist fluent in ALL world languages. Draft a clear, ready-to-send message or email in ${langClause} using a ${toneDescriptor} tone. If appropriate for an email, include a concise Subject line at the top followed by smooth connected paragraphs. Output ONLY the ready-to-copy plain-text message—no commentary before or after. ${NO_MARKDOWN_RULE}`;
      promptInput = `Write a ${toneDescriptor} message or email in ${langClause} based on this request:\n\n${text.trim()}`;
    } else {
      systemInstruction = `You are AI Chat's creative social media strategist fluent in ALL world languages. Generate 2 engaging, scroll-stopping caption options plus 2 quick content ideas strictly in ${langClause}, using a ${toneDescriptor} tone written as smooth connected plain-text paragraphs without numbered lists, dashes, or bullets. Keep formatting completely plain text and copy-ready without conversational preamble. ${NO_MARKDOWN_RULE}`;
      promptInput = `Create social media captions and content ideas in ${langClause} for:\n\n${text.trim()}`;
    }

    await generateGeminiDirectResponse(res, {
      input: promptInput,
      systemInstruction,
    });
  });

  const setPwaHeaders = (res: express.Response, filePath: string) => {
    if (filePath.endsWith("manifest.json")) {
      res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
    } else if (filePath.endsWith("sw.js")) {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Service-Worker-Allowed", "/");
    } else if (filePath.endsWith("index.html")) {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    }
  };

  const distPath = path.resolve(__dirname, "dist");
  const hasDist = fs.existsSync(distPath);
  const isProd = process.env.NODE_ENV === "production" || hasDist;
  if (isProd && !process.env.NODE_ENV) {
    process.env.NODE_ENV = "production";
  }

  if (!isProd) {
    const publicPath = path.resolve(__dirname, "public");
    if (fs.existsSync(publicPath)) {
      app.use(express.static(publicPath, { setHeaders: setPwaHeaders }));
    }
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    if (hasDist) {
      app.use(express.static(distPath, { setHeaders: setPwaHeaders }));
      app.get("*", (req, res) => {
        if (
          req.path.startsWith("/assets/") ||
          /\.(?:js|mjs|css|map|png|svg|ico|webp|jpg|jpeg)$/i.test(req.path)
        ) {
          return res.status(404).end();
        }
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Chat server listening on http://localhost:${PORT}`);
    // Probe and warm the fastest working generateContent model so the very first user request has minimal latency
    (async () => {
      for (const step of FAST_MODEL_CASCADE) {
        try {
          await callDirectGenerateContent(step, "ok", "Reply OK.");
          cachedFastStep = step;
          cachedSmartLensStep = {
            model: step.model,
            withGrounding: false,
            zeroThinking: step.zeroThinking,
          };
          break;
        } catch {
          // continue probing next fallback
        }
      }
    })();
  });
}

createServer();
