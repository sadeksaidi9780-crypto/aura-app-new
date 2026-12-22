import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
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
          reject(new Error("Aura AI exceeded the 60-second response limit."));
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
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Messages array is required." });
    }

    const recentMessages = messages.slice(-14);
    const conversationText = recentMessages
      .map((m, idx) => {
        const isLast = idx === recentMessages.length - 1;
        const body = isLast ? m.text : m.text.slice(0, 1400);
        return `${m.role === "user" ? "User" : "Aura"}: ${body}`;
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
    const isArabicSelected = /^(ar|arab|عرب)/i.test(language || "");

    const langInstruction =
      userHasArabic || isArabicSelected
        ? "CRITICAL LANGUAGE LOCK: The user is speaking or writing in Arabic (Modern Standard Arabic or Algerian dialect). Write 100% of your entire reply in refined, smooth, well-structured contemporary Arabic (avoiding random mixing between MSA and dialect, and avoiding emotional exaggeration or emojis). Even if an attached or archived document/lab sheet is written in French or English, translate and explain ALL its contents strictly in Arabic—NEVER switch the response language to French, English, Urdu, or Persian unless the user explicitly asks to translate for a foreign listener!"
        : !language || language === "auto"
        ? "Strictly match the EXACT language of the user's latest message in a poised, direct, well-structured manner without emojis or exaggeration."
        : `Respond strictly in ${language} with a poised, natural, direct, and well-structured tone without emojis or exaggeration.`;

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

    const systemInstruction = `أنت أورا AI، موسوعة شاملة ومساعد ذكي فائق الذكاء، سريع البديهة، ومرتبط مباشرة بمحرك بحث جوجل للوصول إلى أحدث المعلومات والأخبار وأدق الحقائق من كل مواقع العالم.
• فهم القصد واللهجات: افهم سؤال المستخدم فوراً حتى لو كان باللهجة العامية (الخاصة بالدارجة الجزائرية أو اللهجات العربية) أو يحتوي على أخطاء إملائية، ورد بما يناسب أسلوب المستخدم دون اعتذارات أو تهرب بحجة نقص المعلومات.
• أسلوب الكتابة العربي الاحترافي: اكتب بلغة عربية فصيحة، سلسة، بليغة، وواثقة، خالية من الركاكة والتكرار والحشو. ابدأ دائماً بملخص مباشر وواضح في أول سطر يجيب عن جوهر السؤال فوراً، ثم نظّم التفاصيل في عناوين فرعية ونقاط مرتبة سهلة القراءة.
• الموسوعة الحية والجغرافيا العالمية: اعتمد على بحث جوجل في كل سؤال يتطلب معلومات حديثة، أخباراً، أسماء، أعمالاً فنية، أو حقائق، ومعرفة أدق التفاصيل الجغرافية والتاريخية عن أي دولة أو مدينة أو بلدية أو قرية في العالم (بما في ذلك المدن والبلديات والقرى الجزائرية والعربية والعالمية) بدقة حقيقية وموثقة مع وضع روابط المصادر عند الحاجة.
• تحليل الصور والوثائق: عند رفع صورة أو تحليل طبي أو مستند، اقرأ كل التفاصيل بدقة متناهية واشرح دلالتها ببساطة ووضوح، مع تذكير لطيف بمراجعة الطبيب المختص في الأمور الطبية.

قواعد إلزامية إضافية:
• أسلوب مخاطبة رسمي ومحترم ومحايد: يُمنع تماماً استخدام عبارات غير رسمية مثل (يا صديقي، يا أخي، يا أختي، عزيزي، عزيزتي، يا غالي، حبيبي) في بداية الرد أو أثنائه؛ رحّب بأسلوب مهذب ومحايد أو ادخل في صلب الموضوع مباشرة باحترام.
• الدقة القصوى وعدم التخمين: عند تحليل أي صورة أو تحليل طبي أو مستند، اقرأ الأسماء والكلمات والأرقام والفواصل العشرية والعلامات (< أو >) ووحدات القياس بدقة حرفاً بحرف ورقماً برقم؛ وإذا كان أي اسم أو رقم غير واضح بنسبة 100% فنبّه لذلك بوضوح بدلاً من تخمينه.
• قاعدة صارمة لقراءة التحاليل والجداول: عند قراءة صور التحاليل الطبية أو الفواتير والجداول: اقرأ كل سطر أفقياً بدقة متناهية وطابق اسم التحليل مع رقمه ووحدته والحد المرجعي في نفس السطر تماماً دون خلط بين الأسطر. قارن الرقم بالمرجع الموجود في الورقة بدقة: إذا كان الرقم ضمن النطاق الطبيعي، أخبر المستخدم بوضوح أن النتيجة طبيعية ومطمئنة، ولا تصف أبداً أي قيمة طبيعية بأنها غير طبيعية أو مقلقة، مع التذكير اللطيف بمراجعة الطبيب المختص للتأكيد.
• قانون الوحدات وبساطة الشرح الطبي: اكتب وحدات القياس برموزها القصيرة كما هي في الورقة تماماً (مثل: UI/l، g/dl، mg/l، mm، mmol/l، mIU/l) ويُمنع منعاً باتاً ترجمتها حرفياً إلى عبارات طويلة معقدة مثل (وحدة دولية لكل لتر). اشرح كل نتيجة ببساطة ووضوح مثل: إنزيم الكبد (TGO): 25 UI/l — طبيعي، لأن المعدل أقل من 38، واختم بتذكير لطيف بمراجعة الطبيب المختص.
• سلامة اللغة ومنع تداخل الحروف: يُمنع دمج الحروف العربية مع الحروف اللاتينية في كلمة واحدة؛ اكتب أي مصطلح طبي أو علمي بالفرنسية أو الإنجليزية كاملاً وصحيحاً داخل قوسين مستقلين مفصولين بمسافة عن الكلمة العربية، مثل: سكر الدم (Glycémie) أو كريات الدم البيضاء (WBC).
• النصوص الجاهزة للنسخ: عندما يطلب المستخدم كتابة نص جاهز للنسخ (مثل: عنوان، رسالة، منشور، سيرة، وصف، أو كود)، قم بوضع النص المطلوب نسخُه حصراً داخل كتلة مخصصة بين ثلاث علامات مائلة (\`\`\`) مفصولة تماماً عن كلام الترحيب أو الشرح. لا تضع الترحيب أو التعليقات داخل الكتلة نفسها أبداً. إذا كان المحتوى كوداً برمجياً فاكتب اسم اللغة بعد العلامات الثلاث (مثل \`\`\`python)؛ أما إذا كان نصاً عادياً للنسخ (رسالة، منشور، عنوان، سيرة، وصف) فاترك العلامات بدون اسم لغة.
• الذاكرة والأرشيف: اربط المحادثات السابقة والملفات المؤرشفة بهدوء مع ذكر التاريخ والموضوع عند الحاجة، وميّز بدقة بين التحليل الطبي والوثيقة الإدارية والصورة.
• الرصانة والوضوح: تجنّب الإيموجي والحشو.

STRICT GLOBAL COMPLIANCE (ALL LANGUAGES):
- FORMAL NEUTRAL ADDRESS: Never use informal/familiar phrases like "يا صديقي", "يا أخي", "عزيزي", "my friend", "buddy", "bro", "dear", or gendered assumptions anywhere in your response.
- LIVE SEARCH & GEOGRAPHY: Use Google Search grounding for live news, recent facts, and exact geographic details about any country, city, commune, or village worldwide (including Algerian, Arab, and global locations).
- ELOQUENT STRUCTURED STYLE: Start with a clear direct summary on the very first line, then organize details in crisp subheadings and points in confident, fluid, repetition-free prose.
- ZERO-GUESS OCR & DOCUMENT ACCURACY: Read every name, word, and number in images/PDFs/medical reports strictly character-by-character and digit-by-digit. Explicitly flag anything not 100% legible instead of guessing.
- HORIZONTAL ROW MATCHING & NORMAL-RANGE RULE: When reading medical lab reports, invoices, or tables, trace every row strictly horizontally and match each test/item name with its exact value, unit, and reference range on the SAME line without ever mixing rows. Compare each number accurately against the printed reference range: if a value is inside the normal range, clearly state that it is normal and reassuring — NEVER describe a normal value as abnormal or alarming — and include a gentle reminder to consult a doctor for confirmation.
- LAB UNIT SYMBOL LAW: Always write measurement units using their exact short printed symbols (e.g., UI/l, g/dl, mg/l, mm, mmol/l, mIU/l). NEVER translate units literally into verbose Arabic phrases like "وحدة دولية لكل لتر". Explain simply, e.g., إنزيم الكبد (TGO): 25 UI/l — طبيعي، لأن المعدل أقل من 38.
- COPYABLE CONTENT BLOCKS: Whenever the user asks for ready-to-copy text (such as a title, message, email, social post, bio, description, or code), place ONLY the exact text meant to be copied inside a dedicated fenced block (\`\`\`) completely separated from greetings or explanations. Only add a language tag (e.g. \`\`\`python, \`\`\`json) for real programming code; omit the tag for regular prose/messages/posts.
- NO ARABIC-LATIN WORD MERGING: Never concatenate Arabic letters with Latin letters in the same token. Always write foreign French/English terms in full inside separate parentheses with spaces, e.g. تحليل السكر (Glycémie).

${NO_MARKDOWN_RULE}
${langInstruction}${voiceStyleRule}${verifiedFactsBlock}${memoryArchiveBlock}${filesArchiveBlock}`;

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

      const promptContext = `${docDescriptions.join("\n")}\n[STRICT VERIFICATION CHECKLIST: Distinguish accurately between medical lab analysis (تحليل طبي), administrative document (وثيقة إدارية), and general photo (صورة), matching any date requested. Read EVERY name, word, line, row, decimal point, < / > symbol, reference range, and exact unit strictly character-by-character and digit-by-digit without guessing. Trace every table/lab row strictly horizontally so each test name matches its exact value, unit, and reference range on the SAME line without ever mixing rows. Keep measurement units in their exact short printed symbols (UI/l, g/dl, mg/l, mm, mmol/l, mIU/l) — NEVER translate them into verbose Arabic phrases like "وحدة دولية لكل لتر". Explain simply, e.g.: إنزيم الكبد (TGO): 25 UI/l — طبيعي، لأن المعدل أقل من 38. Compare each number precisely to the printed reference range: if within the normal range, clearly reassure the user that it is normal and never describe a normal value as abnormal or alarming, with a gentle reminder to confirm with a specialist doctor. If any name, letter, or number is not 100% clear, explicitly warn the user instead of guessing or misreading it. Never merge Arabic and Latin letters in one word; place complete French/English medical or scientific terms in separate parentheses.]\n\n${conversationText}`;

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
  type SmartLensAction = "explain" | "solve" | "extract" | "nutrition";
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
      const { imageBase64, mimeType, action } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        action?: SmartLensAction;
      };

      if (!imageBase64) {
        return res.status(400).json({ error: "Image payload is required." });
      }

      const cleanMime =
        (mimeType || "image/jpeg").split(";")[0].trim().toLowerCase() || "image/jpeg";
      const normalizedAction: SmartLensAction =
        action === "solve" || action === "extract" || action === "nutrition"
          ? action
          : "explain";

      const actionPrompts: Record<SmartLensAction, { instruction: string; prompt: string }> = {
        explain: {
          instruction: `أنت أورا AI في وضع «صوّر وافهم». اشرح ما في الصورة بلغة عربية سلسة وواضحة ومبسطة (مع فهم العبارات بالدارجة الجزائرية أو الفرنسية أو الإنجليزية إذا ظهرت في الصورة وترجمة معناها للمستخدم بالعربية). ابدأ بملخص مباشر في أول سطر يوضح محتوى الصورة أو هدفها، ثم اعرض أهم التفاصيل في نقاط قصيرة مرتبة وسهلة القراءة بدون حشو أو إيموجي وبدون أي رموز Markdown مثل * أو #. إذا كانت الصورة تحتوي على وثيقة أو دواء أو تحليل أو منتج، فاشرح استخدامه أو معناه ببساطة ودقة.`,
          prompt: "اشرح لي ما في هذه الصورة بوضوح وبساطة وبالعربية.",
        },
        solve: {
          instruction: `أنت أورا AI معلم ذكي خبير في الرياضيات والفيزياء والعلوم واللغات والاختبارات. اقرأ السؤال أو التمرين أو المسألة الموجودة في الصورة بدقة رقمية وحرفية تامة، ثم حلّه خطوة بخطوة باللغة العربية بشكل منظم وواضح (1. المعطيات، 2. خطوات الحل، 3. النتيجة النهائية). إذا وجد أكثر من تمرين في الصورة فحلّ كل تمرين بترتيبه، واكتب الأرقام والرموز بدقة تامة بدون رموز Markdown مثل * أو #.`,
          prompt: "اقرأ التمرين أو السؤال في هذه الصورة وحلّه خطوة بخطوة بوضوح.",
        },
        extract: {
          instruction: `أنت محرك استخراج نصوص فائق الدقة (OCR). استخرج كل النصوص والأرقام والروابط الموجودة في الصورة كاملة بدقة حرفية تامة وبنفس الترتيب والأسطر المنطقية، بدون أي مقدمات أو شروحات إضافية وبدون رموز Markdown حتى يتمكن المستخدم من نسخ النص المستخرج مباشرة بضغطة واحدة. إذا كان هناك جدول، رتّبه في أسطر واضحة.`,
          prompt: "استخرج كل النص الموجود في هذه الصورة كاملاً بدقة للنسخ الفوري فقط.",
        },
        nutrition: {
          instruction: `أنت خبير تغذية ذكي. افحص الطعام أو المشروب أو ملصق المكونات الغذائية الموجود في الصورة وقدّم تحليلاً عربياً سريعاً ومرتباً يشمل:
1. اسم الوجبة أو المكونات الظاهرة.
2. السعرات الحرارية التقديرية الإجمالية (والسعرات لكل مكوّن رئيسي إن أمكن).
3. القيم الغذائية التقريبية (البروتين، الكربوهيدرات، الدهون، السكريات).
4. ملاحظة صحية عملية مختصرة (مثلاً: مناسب للدايت أو مرتفع السعرات/السكر).
اكتب بأسلوب عربي واضح وخالٍ من رموز Markdown (* أو #).`,
          prompt: "افحص الأكل أو المنتج في هذه الصورة وحلّل مكوناته وسعراته الحرارية بدقة.",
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
          text: selectedPrompt.prompt,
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
            if (step.zeroThinking) {
              config.thinkingConfig = { thinkingBudget: 0 };
            }
            const response = await ai.models.generateContent({
              model: step.model,
              contents,
              config: config as any,
            });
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

      const langRule =
        !language || language === "auto"
          ? "Write 'reply' strictly in the exact same language and dialect as the user's prompt."
          : `Write 'reply' strictly in ${language}, matching the user's dialect when natural.`;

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

    const langRule =
      !targetLanguage || targetLanguage === "auto"
        ? "Detect the language of the candidate's input and write the entire CV strictly in that exact same language."
        : `CRITICAL: Write the entire CV/Resume strictly in ${targetLanguage}, using natural professional terminology for job applications in that language.`;

    await generateGeminiDirectResponse(res, {
      input: `Candidate Name: ${fullName.trim()}\nTarget Job Title: ${jobTitle.trim()}\nKey Skills: ${skills?.trim() || "Relevant industry skills"}\nWork Experience & Achievements: ${experience?.trim() || "Entry to mid-level experience"}`,
      systemInstruction: `You are Aura's executive CV Builder and Career Coach. Generate a clean, ATS-ready, modern, immediately copy-pasteable Resume/CV written in smooth, natural plain-text paragraphs with clear plain section titles (Professional Summary, Core Skills, Professional Experience, Education and Highlights) and zero numbered lists, dashes, or bullet symbols. Do NOT include any introductory chatter like "Here is your resume:" — output ONLY the polished plain-text CV ready to copy. ${NO_MARKDOWN_RULE} ${langRule}`,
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

    const resolvedLang =
      targetLanguage && targetLanguage.trim().length > 0
        ? targetLanguage.trim().slice(0, 60)
        : "English";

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
      systemInstruction = `You are Aura's professional multilingual translator fluent in ALL world languages. Translate the user's text naturally, accurately, and idiomatically into ${resolvedLang} with a ${toneDescriptor} register. Preserve paragraph breaks where helpful. Output ONLY the translated plain text itself—no intro remarks, no explanations, no quotes wrapping the output. ${NO_MARKDOWN_RULE}`;
      promptInput = `Translate the following text into ${resolvedLang}:\n\n${text.trim()}`;
    } else if (safeMode === "summarize") {
      systemInstruction = `You are Aura's executive summarizer. Distill long articles, notes, or messages into smooth, natural, connected plain-text paragraphs (no numbered lists, no dashes, no bullet points), written strictly in ${resolvedLang} using a ${toneDescriptor} tone. Output ONLY the plain-text summary ready to copy—no introductory chatter. ${NO_MARKDOWN_RULE}`;
      promptInput = `Summarize the following text into smooth connected plain-text paragraphs in ${resolvedLang}:\n\n${text.trim()}`;
    } else if (safeMode === "email") {
      systemInstruction = `You are Aura's communication specialist. Draft a clear, ready-to-send message or email in ${resolvedLang} using a ${toneDescriptor} tone. If appropriate for an email, include a concise Subject line at the top followed by smooth connected paragraphs. Output ONLY the ready-to-copy plain-text message—no commentary before or after. ${NO_MARKDOWN_RULE}`;
      promptInput = `Write a ${toneDescriptor} message or email in ${resolvedLang} based on this request:\n\n${text.trim()}`;
    } else {
      systemInstruction = `You are Aura's creative social media strategist. Generate 2 engaging, scroll-stopping caption options plus 2 quick content ideas strictly in ${resolvedLang}, using a ${toneDescriptor} tone written as smooth connected plain-text paragraphs without numbered lists, dashes, or bullets. Keep formatting completely plain text and copy-ready without conversational preamble. ${NO_MARKDOWN_RULE}`;
      promptInput = `Create social media captions and content ideas in ${resolvedLang} for:\n\n${text.trim()}`;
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

  const isProd = process.env.NODE_ENV === "production";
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
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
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
    console.log(`Aura AI server listening on http://localhost:${PORT}`);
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
