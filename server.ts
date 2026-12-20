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

function initSseHeaders(res: express.Response) {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
}

function sendSseEvent(res: express.Response, payload: Record<string, unknown>) {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}

type GeminiInputBlock =
  | { type: "text"; text: string }
  | { type: "image"; mime_type: string; data: string }
  | { type: "document"; mime_type: string; data: string };

type GeminiInputContent = string | GeminiInputBlock[];

interface GroundingSource {
  url: string;
  title?: string;
}

interface VerifiedFactContext {
  contextText: string;
  sources: GroundingSource[];
}

function detectWikiLang(text: string, preferredLanguage?: string): string {
  if (/[\u0600-\u06FF]/.test(text)) {
    if (/[ٹڈڑںےھ]/.test(text)) return "ur";
    if (/[پچژگ]/.test(text)) return "fa";
    return "ar";
  }
  if (/[\u0400-\u04FF]/.test(text)) return /[іїєґ]/i.test(text) ? "uk" : "ru";
  if (/[\u3040-\u30FF]/.test(text)) return "ja";
  if (/[\uAC00-\uD7AF]/.test(text)) return "ko";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u0370-\u03FF]/.test(text)) return "el";

  const pref = (preferredLanguage || "").toLowerCase();
  const map: Array<[RegExp, string]> = [
    [/arab|عرب/, "ar"],
    [/french|franç/, "fr"],
    [/span|españ/, "es"],
    [/germ|deut/, "de"],
    [/ital/, "it"],
    [/portug/, "pt"],
    [/turk|türk/, "tr"],
    [/russ/, "ru"],
    [/persian|farsi/, "fa"],
    [/urdu/, "ur"],
    [/hindi/, "hi"],
    [/chin/, "zh"],
    [/japan/, "ja"],
    [/korean/, "ko"],
  ];
  for (const [re, code] of map) {
    if (re.test(pref)) return code;
  }
  return "en";
}

const factCache = new Map<string, { expiresAt: number; data: VerifiedFactContext }>();

function shouldFetchLiveFacts(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 3) return false;
  // Skip greetings, combined small-talk, thanks, jokes, creative writing, and translations
  const greetingPhrase =
    /^(?:(?:مرحبا|اهلا|أهلا|السلام عليكم(?:\s+ورحمة الله(?:\s+وبركاته)?)?|سلام|هلا|هاي|صباح الخير|مساء الخير|كيف حالك|كيفك|شلونك|عامل ايه|شخبارك|واش راك|لاباس|شكرا|شكراً|يسلمو|بارك الله فيك|تمام|اوك|أوك|نعم|لا|مع السلامة|باي|hi|hello|hey|good morning|good evening|how are you|thanks|thank you|ok|okay|yes|no|bye|bonjour|salut|merci|hola|gracias|يا صديقي|يا غالي|خويا|اخي|أخي|حبيبي)[\s!؟?.،,]*)+$/i;
  if (greetingPhrase.test(clean)) return false;
  if (
    /^(ترجم|اكتب لي|اكتبلي|أكتب لي|احكيلي|قول لي قصة|نكتة|قصة|قصيدة|تلخيص|لخّص|translate|write a|tell me a joke|summarize|rephrase)/i.test(
      clean
    )
  ) {
    return false;
  }
  return true;
}

function isStrictFactualQuery(text: string): boolean {
  if (!shouldFetchLiveFacts(text)) return false;
  // Always ground questions about people, personalities, places, dates, prices, news, sports, institutions, or any short entity lookup
  const isPersonalChatOrAdvice =
    /^(?:التلفون|تلفوني|هاتفي|حاسوبي|كيفاش ندير|وش ندير|عندي مشكل|أشعر ب|أنا حزين|ساعدني في حل|كيف أتعلم|نصائح|i feel|my phone|how do i fix|tips for)/i.test(
      text.trim()
    );
  if (isPersonalChatOrAdvice) return false;
  return true;
}

function cleanSearchQuery(query: string): string {
  const cleaned = query
    .replace(/[\r\n؟?!،,.:;()[\]"'«»]+/g, " ")
    .replace(
      /(?:^|\s)(شكون هو|شكون هي|شكون هذا|من هو|من هي|من يكون|ما هي|ما هو|ماهي|ماهو|أين تقع|اين تقع|أين توجد|اين توجد|أين يقع|اين يقع|أين يوجد|اين يوجد|وين تقع|وين جات|وين يسكن|في أي|في اي|التي تتبع لها|التي يتبع لها|الذي يتبع له|تتبع ل|تابع ل|تقع في|يقع في|الولاية والدائرة|الولاية|والدائرة|الدائرة|معلومات عن|معلومات على|أخبرني عن|اخبرني عن|قول لي|قلي|عرفني على|تعرف على|تكلم عن|اعطيني معلومات على|أعطني معلومات عن|السيرة الذاتية ل|who is|who was|where is|what is|tell me about|biography of|which wilaya|which municipality|belongs to)(?=\s|$)/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned.length >= 2 ? cleaned : query.trim()).slice(0, 120);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractDdgTargetUrl(rawHref: string): string {
  const clean = rawHref.replace(/&amp;/g, "&").trim();
  const m = clean.match(/[?&]uddg=([^&]+)/);
  if (m) {
    try {
      const decoded = decodeURIComponent(m[1]);
      if (/^https?:\/\//i.test(decoded)) return decoded;
    } catch {
      // ignore malformed URL
    }
  }
  return /^https?:\/\//i.test(clean) ? clean : "";
}

async function fetchLiveVerifiedSources(
  query: string,
  preferredLanguage?: string
): Promise<VerifiedFactContext> {
  if (!shouldFetchLiveFacts(query)) {
    return { contextText: "", sources: [] };
  }

  const trimmedQuery = cleanSearchQuery(query);
  const wikiLang = detectWikiLang(trimmedQuery, preferredLanguage);
  const cacheKey = `${wikiLang}::${trimmedQuery.toLowerCase()}`;
  const cached = factCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const sourcesByUrl = new Map<string, GroundingSource>();
  const webSnippets: string[] = [];
  const wikiSnippets: string[] = [];
  const newsSnippets: string[] = [];

  // 1. Live Full-Web Search (captures ANY person, bio, municipality, price, company, or page on Google/web)
  const webSearchPromise = (async () => {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(trimmedQuery)}`;
    const r = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": `${wikiLang},ar;q=0.95,en;q=0.85,fr;q=0.75`,
      },
      signal: AbortSignal.timeout(2200),
    });
    if (!r.ok) return;
    const html = await r.text();
    const matches = [
      ...html.matchAll(
        /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g
      ),
    ];
    for (const m of matches.slice(0, 4)) {
      const targetUrl = extractDdgTargetUrl(m[1]);
      const title = decodeHtmlEntities(m[2]);
      const snippet = decodeHtmlEntities(m[3]);
      if (targetUrl && !sourcesByUrl.has(targetUrl)) {
        sourcesByUrl.set(targetUrl, {
          url: targetUrl,
          title: title || undefined,
        });
      }
      if (snippet) {
        webSnippets.push(`[نتيجة ويب: ${title || "Web"}] ${snippet.slice(0, 360)}`);
      }
    }
  })();

  // 2. Live Google News RSS (latest news, dates, prices, public figures, sports)
  const googleNewsPromise = (async () => {
    const hl = wikiLang === "ar" ? "ar" : wikiLang === "fr" ? "fr" : "en";
    const gl = wikiLang === "ar" ? "DZ" : wikiLang === "fr" ? "FR" : "US";
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
      trimmedQuery
    )}&hl=${hl}&gl=${gl}&ceid=${gl}:${hl}`;
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(2000),
    });
    if (!r.ok) return;
    const xml = await r.text();
    const items = [
      ...xml.matchAll(
        /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>[\s\S]*?<pubDate>([\s\S]*?)<\/pubDate>/g
      ),
    ];
    for (const item of items.slice(0, 2)) {
      const title = decodeHtmlEntities(item[1]);
      const pubDate = decodeHtmlEntities(item[3]).slice(0, 22);
      if (title) {
        newsSnippets.push(`[أخبار جوجل ${pubDate}] ${title}`);
      }
    }
  })();

  // 3. Wikipedia Encyclopedic Lookup (precise municipalities, administrative divisions, verified bios)
  const wikiPromise = (async () => {
    const url = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      trimmedQuery
    )}&gsrlimit=2&prop=extracts|info&exintro=1&explaintext=1&exsentences=4&inprop=url&format=json&origin=*`;
    const r = await fetch(url, {
      headers: { "User-Agent": "AuraAIApp/1.0" },
      signal: AbortSignal.timeout(2000),
    });
    if (!r.ok) return;
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          { index?: number; title?: string; fullurl?: string; extract?: string }
        >;
      };
    };
    const pages = Object.values(data.query?.pages || {}).sort(
      (a, b) => (a.index || 0) - (b.index || 0)
    );
    for (const p of pages) {
      if (p.fullurl && /^https?:\/\//i.test(p.fullurl) && !sourcesByUrl.has(p.fullurl)) {
        sourcesByUrl.set(p.fullurl, {
          url: p.fullurl,
          title: p.title?.trim() || "Wikipedia",
        });
      }
      const ext = p.extract?.trim();
      if (ext) {
        wikiSnippets.push(`[موسوعة: ${p.title || "Wikipedia"}] ${ext.slice(0, 420)}`);
      }
    }
  })();

  await Promise.allSettled([webSearchPromise, googleNewsPromise, wikiPromise]);

  const combinedSnippets = [
    ...wikiSnippets.slice(0, 2),
    ...webSnippets.slice(0, 3),
    ...newsSnippets.slice(0, 2),
  ].slice(0, 6);

  const result: VerifiedFactContext = {
    contextText: combinedSnippets.join("\n"),
    sources: Array.from(sourcesByUrl.values()).slice(0, 5),
  };

  if (factCache.size > 200) {
    const firstKey = factCache.keys().next().value;
    if (firstKey) factCache.delete(firstKey);
  }
  factCache.set(cacheKey, { expiresAt: Date.now() + 15 * 60 * 1000, data: result });

  return result;
}

const NO_MARKDOWN_RULE =
  "اكتب ردودك كنص بسيط وصافٍ تماماً بدون استخدام أي نجمات أو رموز تنسيق نهائياً. تحدّث واكتب ردودك بأسلوب سردي طبيعي على شكل فقرات متصلة وسلسة كما يتحدث الإنسان في المحادثة اليومية، وممنوع نهائياً استخدام القوائم المرقمة (مثل 1. 2. 3.) أو الشرطات (- أو —) أو النقاط الفاصلة للبنود (•) في بداية السطور. Write strictly in clean, natural plain-text paragraphs with zero Markdown symbols (*, **, #, _, `, ~), zero numbered lists, zero dashes (- or —), and zero bullets (•).";

function cleanText(text: string): string {
  return (text || "")
    .replace(/[*#_`~]/g, "")
    .replace(/^[ \t]*([0-9]+[\.\-\)]|[\-\•\*\—\–])\s*/gm, "")
    .replace(/[\-\—\–]{2,}/g, " ")
    .replace(/[ \t]+[\-\—\–•]+[ \t]+/g, " ")
    .replace(/[\—•]/g, " ")
    .replace(/[ \t]{2,}/g, " ");
}

async function streamGeminiResponse(
  res: express.Response,
  params: {
    input: GeminiInputContent;
    systemInstruction: string;
    verifiedSources?: GroundingSource[];
    sourcesPromise?: Promise<VerifiedFactContext>;
  }
) {
  initSseHeaders(res);

  let timedOut = false;
  let clientClosed = false;
  let emittedAny = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    sendSseEvent(res, {
      error: "TimeoutError (504): Aura AI exceeded the 60-second response limit.",
    });
    if (!res.writableEnded) {
      res.end();
    }
  }, REQUEST_TIMEOUT_MS);

  const onResClose = () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  };
  res.on("close", onResClose);

  const consumeModelStream = async (
    model: string,
    thinkingLevel: "minimal" | "low"
  ) => {
    const stream = await ai.interactions.create({
      model,
      input: params.input as any,
      system_instruction: `${params.systemInstruction}\n\n${NO_MARKDOWN_RULE}`,
      generation_config: {
        thinking_level: thinkingLevel,
        temperature: 0.2,
      },
      stream: true,
      store: false,
    });

    let emittedText = "";
    let rawAccumulated = "";
    const trailingBoundaryRe =
      /(?:^|\n)[ \t]*(?:[0-9]+[\.\-\)]?|[\-\•\*\—\–])?[ \t]*$|[ \t\-\—\–•*#_`~]+$/;

    for await (const event of stream) {
      if (timedOut || clientClosed) break;
      if (
        event.event_type === "step.delta" &&
        event.delta.type === "text" &&
        event.delta.text
      ) {
        rawAccumulated += event.delta.text;
        const m = rawAccumulated.match(trailingBoundaryRe);
        const safeEnd = m ? rawAccumulated.length - m[0].length : rawAccumulated.length;
        if (safeEnd > 0) {
          const cleanedSafe = cleanText(rawAccumulated.slice(0, safeEnd));
          if (cleanedSafe.length > emittedText.length && cleanedSafe.startsWith(emittedText)) {
            const nextChunk = cleanedSafe.slice(emittedText.length);
            emittedText = cleanedSafe;
            if (nextChunk) {
              emittedAny = true;
              sendSseEvent(res, { text: nextChunk });
            }
          }
        }
      } else if (event.event_type === "interaction.completed") {
        break;
      }
    }

    if (!timedOut && !clientClosed) {
      const finalCleaned = cleanText(rawAccumulated);
      if (finalCleaned !== emittedText) {
        if (finalCleaned.startsWith(emittedText)) {
          const tail = finalCleaned.slice(emittedText.length);
          if (tail) {
            emittedAny = true;
            sendSseEvent(res, { text: tail });
          }
        } else if (finalCleaned) {
          emittedAny = true;
          sendSseEvent(res, { replaceText: finalCleaned });
        }
      }
    }
  };

  try {
    try {
      await consumeModelStream("gemini-3.5-flash-lite", "minimal");
    } catch (primaryErr) {
      if (!timedOut && !clientClosed && !emittedAny) {
        await consumeModelStream("gemini-3.8-flash", "low");
      } else {
        throw primaryErr;
      }
    }

    let finalSources = params.verifiedSources || [];
    if (finalSources.length === 0 && params.sourcesPromise && !timedOut && !clientClosed) {
      try {
        const resolved = await Promise.race([
          params.sourcesPromise,
          new Promise<VerifiedFactContext>((resolve) =>
            setTimeout(() => resolve({ contextText: "", sources: [] }), 300)
          ),
        ]);
        finalSources = resolved.sources;
      } catch {
        // ignore source lookup failure
      }
    }

    if (!timedOut && !clientClosed && finalSources.length > 0) {
      sendSseEvent(res, { sources: finalSources });
    }

    if (!timedOut && !clientClosed) {
      sendSseEvent(res, { done: true });
    }
  } catch (err) {
    if (!timedOut && !clientClosed) {
      const { message } = formatApiError(err, timedOut);
      sendSseEvent(res, { error: message });
    }
  } finally {
    clearTimeout(timeoutId);
    res.off("close", onResClose);
    if (!res.writableEnded) {
      res.end();
    }
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // 1. Streaming Multi-Language Chat Endpoint (Supports Text + Multimodal Image / Doc)
  app.post("/api/chat", async (req, res) => {
    const { messages, language, isVoiceInput, attachment } = req.body as {
      messages?: Array<{ role: "user" | "assistant"; text: string }>;
      language?: string;
      isVoiceInput?: boolean;
      attachment?: {
        type: "image" | "document";
        mimeType: string;
        base64Data: string;
        name?: string;
        extractedText?: string;
      };
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Messages array is required." });
    }

    const recentMessages = messages.slice(-12);
    const conversationText = recentMessages
      .map((m, idx) => {
        const isLast = idx === recentMessages.length - 1;
        const body = isLast ? m.text : m.text.slice(0, 700);
        return `${m.role === "user" ? "Friend" : "Aura"}: ${body}`;
      })
      .join("\n");

    const langInstruction =
      !language || language === "auto" || isVoiceInput
        ? "Automatically detect the EXACT language and regional dialect of the Friend's latest message (Arabic MSA, Algerian/Moroccan/Tunisian/Libyan/Egyptian/Levantine/Gulf/Iraqi/Sudanese/Yemeni, English, French, Spanish, German, Turkish, or any world language) and respond fluently with authentic native wording. For Arabic, add light diacritics only where ambiguity occurs."
        : `Respond fluently in ${language}, matching the user's exact dialect and warm tone.`;

    const voiceStyleRule = isVoiceInput
      ? "\n- VOICE REPLY: Answer immediately in 1 to 3 short warm natural spoken sentences (no lists, tables, URLs, or emojis)."
      : "";

    const latestUserText =
      [...messages].reverse().find((m) => m.role === "user")?.text || "";
    const todayStr = new Date().toISOString().slice(0, 10);

    // For factual/geographic/municipality/person queries, wait briefly for verified live sources so the model reads them BEFORE answering (100% factual accuracy).
    // For casual/creative chats, run non-blocking in parallel so streaming starts instantly!
    let cachedFacts: VerifiedFactContext | undefined;
    let sourcesPromise: Promise<VerifiedFactContext> | undefined;
    if (!attachment && shouldFetchLiveFacts(latestUserText)) {
      const normalizedSearch = cleanSearchQuery(latestUserText);
      const wikiLang = detectWikiLang(normalizedSearch, language);
      const cacheKey = `${wikiLang}::${normalizedSearch.toLowerCase()}`;
      const hit = factCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        cachedFacts = hit.data;
      } else {
        sourcesPromise = fetchLiveVerifiedSources(latestUserText, language);
        if (isStrictFactualQuery(latestUserText)) {
          try {
            cachedFacts = await Promise.race([
              sourcesPromise,
              new Promise<VerifiedFactContext>((resolve) =>
                setTimeout(() => resolve({ contextText: "", sources: [] }), 1700)
              ),
            ]);
          } catch {
            // proceed gracefully
          }
        }
      }
    }

    const verifiedFactsBlock = cachedFacts?.contextText
      ? `\n[نتائج البحث الحي من جوجل والويب (${todayStr}) — هذه هي الحقائق المرجعية المعتمدة للإجابة بدقة 100% دون أي تأليف أو خلط]:\n${cachedFacts.contextText}`
      : `\n[التاريخ الحالي: ${todayStr}]`;

    const systemInstruction = `أنت مساعد ذكي فائق الدقة والاحترافية. قبل الإجابة على أي سؤال يتعلق بأماكن، بلديات، شخصيات، أو معلومات واقعية، ابحث في جوجل وتحقق من الحقائق بدقة 100% ولا تخمّن أو تخلط بين الولايات أو المعلومات أبداً. أجب دائماً بصفتك شريكاً ذكياً وعملياً: ابدأ بالإجابة المباشرة والصحيحة فوراً في أول سطر، ثم قدّم التفاصيل المفيدة بوضوح واختصار وذكاء، واختم باقتراح عملي للخطوة التالية. تحدث بلغة عربية سليمة وطبيعية ومفهومة (أو باللهجة التي يتحدث بها المستخدم) بأسلوب سلس على شكل فقرات مترابطة بدون أي نجوم أو شرطات أو ترقيم نهائياً.

اعتمد دائماً في كل إجابة على أسلوب وعقلية جوجل كروم البحثية الدقيقة والمباشرة: أي معلومة أو شخصية أو مكان أو حدث أو سعر يسألك عنه المستخدم، استند إلى نتائج البحث الحي المرفقة أدناه، ولا تختلق أو تخمّن أبداً إذا غابت المعلومة المؤكدة، واكتب الأعوام والتواريخ والأرقام بأرقام واضحة وصحيحة (مثل 1991 أو 2026).

إذا أُرسلت صورة تحاليل طبية: اقرأ القيم ومجالاتها الطبيعية وحالتها بدقة واختم بالتنبيه: "⚠️ تنبيه طبي استرشادي: هذه القراءة ذكية للأغراض التوضيحية والتثقيفية فقط، ولا تغني عن استشارة طبيبك المعالج أو العيادة الطبية المختصة."
وإذا أُرسل مستند: استخرج النصوص والتواريخ والأرقام المهمة بدقة.

${NO_MARKDOWN_RULE}
${langInstruction}${voiceStyleRule}${verifiedFactsBlock}`;

    let geminiInput: GeminiInputContent;

    if (attachment && attachment.base64Data) {
      const isPdf =
        attachment.mimeType === "application/pdf" ||
        attachment.name?.toLowerCase().endsWith(".pdf");
      const isImage =
        attachment.type === "image" ||
        attachment.mimeType?.startsWith("image/");

      const promptContext = `[Attached File: "${attachment.name || "Attachment"}"]${
        attachment.extractedText
          ? `\n[Extracted Document Text:\n${attachment.extractedText.slice(0, 4000)}\n]`
          : ""
      }\n\n${conversationText}`;

      if (isImage) {
        geminiInput = [
          {
            type: "image",
            mime_type: attachment.mimeType || "image/jpeg",
            data: attachment.base64Data,
          },
          {
            type: "text",
            text: promptContext,
          },
        ];
      } else if (isPdf) {
        geminiInput = [
          {
            type: "document",
            mime_type: "application/pdf",
            data: attachment.base64Data,
          },
          {
            type: "text",
            text: promptContext,
          },
        ];
      } else {
        geminiInput = promptContext;
      }
    } else {
      geminiInput = conversationText;
    }

    await streamGeminiResponse(res, {
      input: geminiInput,
      systemInstruction,
      verifiedSources: cachedFacts?.sources,
      sourcesPromise,
    });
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
Keep 'reply' concise (1 short natural sentence in the user's exact language and dialect, with crisp natural phrasing) describing briefly what was adjusted. Never mention API keys, settings, or trailing filler questions like "كيف يمكنني مساعدتك؟".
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
    attemptTimeoutMs = 18000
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
              voice: "Charon",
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
    // 1. Primary: Gemini 2.5 Flash TTS with deep, warm, charismatic male voice (Charon)
    if (Date.now() >= gemini25TtsCooldownUntil) {
      try {
        const audioData = await callGemini25Tts(trimmedText, resolvedStyle, 9000);
        if (audioData) {
          return {
            audioBase64: audioData,
            mimeType: "audio/wav",
            provider: "gemini-2.5-tts-charon",
          };
        }
      } catch (err) {
        const { is429, isDaily } = isRateLimitError(err);
        gemini25TtsCooldownUntil =
          Date.now() +
          (is429 ? (isDaily ? 30 * 60 * 1000 : 5 * 60 * 1000) : 60 * 1000);
      }
    }

    // 2. Secondary: Gemini 3.1 Flash TTS with Charon male voice (when not on 429 cooldown)
    if (Date.now() >= gemini31TtsCooldownUntil) {
      try {
        const audioData = await callGemini31Tts(trimmedText, resolvedStyle, 9000);
        if (audioData) {
          return {
            audioBase64: audioData,
            mimeType: "audio/wav",
            provider: "gemini-3.1-tts-charon",
          };
        }
      } catch (err) {
        const { is429, isDaily } = isRateLimitError(err);
        gemini31TtsCooldownUntil =
          Date.now() +
          (is429 ? (isDaily ? 30 * 60 * 1000 : 5 * 60 * 1000) : 60 * 1000);
      }
    }

    // 3. Tertiary: Gemini 3.8 Flash Lite TTS with Charon male voice (when not on 429 cooldown)
    if (Date.now() >= geminiTtsCooldownUntil) {
      try {
        const audioData = await callUnaryTts(
          "gemini-3.8-flash-lite-tts",
          trimmedText,
          resolvedLang,
          resolvedStyle,
          4500
        );
        if (audioData) {
          return {
            audioBase64: audioData,
            mimeType: "audio/wav",
            provider: "gemini-3.8-tts-charon",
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
            : 10 * 60 * 1000);
      }
    }

    // 2. Fast, crystal-clear multi-chunk cloud TTS fallback (Arabic + all world languages)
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
      .slice(0, 1800);
  };

  const resolveTtsParams = (body: {
    text?: string;
    languageCode?: string;
    style?: string;
  }) => {
    const trimmedText = cleanTextForSpeech(body.text || "");
    const resolvedLang = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(trimmedText)
      ? body.languageCode?.toLowerCase().startsWith("ar")
        ? body.languageCode
        : /[ٹڈڑںےھ]/.test(trimmedText)
        ? "ur-PK"
        : /[پچژگ]/.test(trimmedText)
        ? "fa-IR"
        : "ar-SA"
      : body.languageCode || "en-US";
    const resolvedStyle =
      body.style ||
      "deep, warm, rich, charismatic masculine voice with authentic native dialect rhythm, crystal-clear letter articulation (exact Arabic makharij), and natural expressive pauses";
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

      const audioData =
        (await callStreamingTtsAsWav(
          "gemini-3.8-flash-lite-tts",
          trimmedText,
          resolvedLang,
          resolvedStyle,
          10000
        )) ||
        (await callStreamingTtsAsWav(
          "gemini-3.8-flash-tts",
          trimmedText,
          resolvedLang,
          resolvedStyle,
          10000
        ));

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
    if (/[ٹڈڑںےھ]/.test(text)) return "ur";
    if (/[پچژگ]/.test(text)) return "fa";
    if (/[\u0600-\u06FF]/.test(text)) return "ar";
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
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64) {
        return res.status(400).json({ error: "Audio payload is required." });
      }

      const cleanMimeType =
        (mimeType || "audio/webm").split(";")[0].trim().toLowerCase() || "audio/webm";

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
              text: "Automatically detect the exact spoken language and regional dialect (including ALL Arabic dialects such as Algerian, Moroccan, Tunisian, Egyptian, Levantine, Gulf, Iraqi, Sudanese, MSA, as well as English, French, Spanish, German, Turkish, and every other language in the world). Transcribe the spoken words faithfully in their original language, dialect, and native script. Return ONLY the exact transcription text with no extra labels or commentary.",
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

      return res.json({
        transcript: (interaction.output_text || "").trim(),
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

    await streamGeminiResponse(res, {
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

    await streamGeminiResponse(res, {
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
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Aura AI server listening on http://localhost:${PORT}`);
    // Pre-warm the Gemini connection so the user's very first message gets instant TTFT
    ai.interactions
      .create({
        model: "gemini-3.5-flash-lite",
        input: "ok",
        generation_config: { thinking_level: "minimal", max_output_tokens: 1 },
        store: false,
      })
      .catch(() => {});
  });
}

createServer();
