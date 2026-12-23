import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowUp,
  Camera,
  Check,
  Copy,
  Download,
  FileText,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  containsRtlScript,
  detectScriptLanguageMeta,
  findLanguageOption,
} from "../data/worldLanguages";
import { getTranslations } from "../i18n";
import { ChatAttachment, ChatMessage } from "../types";
import {
  loadFullChatHistory,
  loadQuickChatHistory,
  saveChatHistory,
} from "../utils/chatStorage";
import { applyCanvasImageEdits, ImageEditParams } from "../utils/canvasImageEdit";
import { cleanText } from "../utils/cleanText";
import { streamSsePost } from "../utils/streamApi";
import {
  speakText,
  stopSpeaking,
  unlockAudioContext,
  unlockSpeechSynthesis,
} from "../utils/voice";
import { TypingIndicator } from "./TypingIndicator";

interface ChatFriendScreenProps {
  selectedLanguage: string;
}

function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) || "";
}

function inferLanguageMeta(text: string, selectedLanguage: string) {
  return detectScriptLanguageMeta(text, selectedLanguage);
}

const IMAGE_EDIT_FOLLOWUP_RE =
  /(عدل|عدّل|عدله|عدلها|صفّي|صفي|صفها|صفّها|وضّح|وضح|وضّحها|وضحها|حسّن|حسن|حسّنها|حسنها|زبط|زبطها|اضاء|إضاء|أبيض وأسود|ابيض واسود|سينمائ|تباين|تشويش|شيل التشويش|دافئ|بارد|ذهبي|دوّر|دورها|اقلب|اقلبها|قرّب|قربها|فلت[ر]|غ[يّ]ر الوان|غيّر ألوان|سطوع|تفتيح|تغميق|نقي|نقّي|\b(edit|clarify|sharpen|unblur|enhance|denoise|brighten|darken|contrast|warm|cool|cinematic|vintage|sepia|b&w|black and white|rotate|flip|zoom|crop)\b)/i;

const READ_ALOUD_RE =
  /(?:اقر[اأآإ]ه?|اقري|اسمع|اسمعن[يا]|بالصوت|بصوت|صوت[يا]?|تلاوة|قر[اآ]ءة|انطق|سماع|\b(read\s+(?:it|this|that|aloud|out\s+loud)|read\s+to\s+me|speak|aloud|voice|listen|lit[\s-]le|lis[\s-]moi|en\s+vocal)\b)/i;

const RECALL_PREVIOUS_DOC_RE =
  /(?:مستند|وثيق[ةه]|وثائق|ملف|صور[ةه]|صور|تحليل|تحاليل|فحص|ورق[ةه]|تقرير|عقد|فاتور[ةه]|شهاد[ةه]|بطاق[ةه]|جواز|كشف|وصل|أرشيف|تاريخ|أمس|امس|البارح|قبل|اليوم|اللي\s*ارسلته|لي\s*ارسلته|ارسلته|ارسلتها|ارسلتلك|بعثته|بعثتها|السابق|السابق[ةه]|الماض[يا]|سابقا|سابقاً|الأول|الاول|الثاني|الأخير|النتيج[ةه]|\b(document|image|photo|file|report|test|lab|paper|contract|invoice|certificate|archive|yesterday|today|previous|earlier|before|sent|last\s+one|first\s+one|ancien|pr[ée]c[ée]dent|envoy[ée])\b)/i;

function resolveVoiceRecognitionLang(selectedLanguage: string): string {
  if (!selectedLanguage || selectedLanguage === "auto" || /^(ar|arab|عرب)/i.test(selectedLanguage)) {
    return "ar-DZ";
  }
  const opt = findLanguageOption(selectedLanguage);
  return opt?.bcp47 || "ar-DZ";
}

function cleanRecognizedTranscript(rawText: string, lockedLangCode: string): string {
  let cleaned = (rawText || "").trim();
  if (lockedLangCode.toLowerCase().startsWith("ar")) {
    cleaned = cleaned.replace(/[\u0900-\u097F]+/g, " ").replace(/\s+/g, " ").trim();
  }
  return cleaned;
}

type FileArchiveCategory = "تحليل طبي" | "وثيقة إدارية" | "صورة";

const LAB_TERMS_RE =
  /(?:تحليل|تحاليل|فحص|مختبر|مخبر|دم|سكر|جلوكوز|غد[ةه]|درقي[ةه]|كبد|كلي|بول|ضغط|كولسترول|هيموجلوبين|صفيحات|كريات|اشع[ةه]|نتيج[ةه]|مرجعي|نطاق طبيعي|mg\/dl|mg\/l|g\/dl|g\/l|miu\/l|mmol\/l|u\/l|wbc|rbc|hgb|glucose|crp|tsh|hba1c|cholesterol|creatinine|bilan|analyse|labo|blood)/i;
const ADMIN_TERMS_RE =
  /(?:عقد|فاتور[ةه]|وصل|شهاد[ةه]|بطاق[ةه]|جواز|هوي[ةه]|سير[ةه]|كشف|محضر|طلب|مراسلة|إداري|اداري|تأمين|تامين|عمل|إيجار|ايجار|شراء|بيع|ضريب[ةه]|تخرج|مستند|وثيق[ةه]|attestation|contrat|facture|certificate|invoice|contract|passport|resume|cv|administration|lettre)/i;

function classifyArchiveFile(
  att: ChatAttachment,
  userCaption: string,
  assistantSummary: string
): FileArchiveCategory {
  const haystack = `${att.name || ""} ${userCaption} ${assistantSummary.slice(0, 700)} ${att.extractedText || ""}`;
  if (LAB_TERMS_RE.test(haystack)) return "تحليل طبي";
  if (att.type === "document" || ADMIN_TERMS_RE.test(haystack)) return "وثيقة إدارية";
  return "صورة";
}

function formatArabicDateLabel(d: Date): string {
  try {
    return d.toLocaleDateString("ar-EG-u-nu-latn", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function resolveMessageDates(msg: ChatMessage): { isoDate: string; dateLabel: string } {
  if (msg.isoDate && msg.dateLabel) {
    return { isoDate: msg.isoDate, dateLabel: msg.dateLabel };
  }
  const match = /^[ua]-(\d{13})$/.exec(msg.id);
  const d = match ? new Date(Number(match[1])) : new Date();
  return {
    isoDate: msg.isoDate || toLocalIsoDate(d),
    dateLabel: msg.dateLabel || formatArabicDateLabel(d),
  };
}

function normalizeArchiveText(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}\s./-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const URL_IN_TEXT_RE = /(https?:\/\/[^\s<>"')\]،,]+|www\.[^\s<>"')\]،,]+)/gi;

function renderTextWithBlueLinks(text: string, isUser: boolean): React.ReactNode {
  if (!text) return null;
  const parts = text.split(URL_IN_TEXT_RE);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^(https?:\/\/|www\.)/i.test(part)) {
      const cleanedDisplay = part.replace(/[.,!?;:؟،)]+$/g, "");
      const trailingPunct = part.slice(cleanedDisplay.length);
      const href = /^https?:\/\//i.test(cleanedDisplay)
        ? cleanedDisplay
        : `https://${cleanedDisplay}`;

      return (
        <React.Fragment key={`url-${idx}`}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            style={{ color: isUser ? "#ffffff" : "#3b82f6" }}
            className="inline underline decoration-current/75 underline-offset-4 font-semibold break-all hover:opacity-80 transition-opacity"
          >
            {cleanedDisplay}
          </a>
          {trailingPunct}
        </React.Fragment>
      );
    }
    return <React.Fragment key={`txt-${idx}`}>{part}</React.Fragment>;
  });
}

const PROGRAMMING_LANG_TAGS = new Set([
  "js",
  "javascript",
  "jsx",
  "ts",
  "typescript",
  "tsx",
  "py",
  "python",
  "html",
  "htm",
  "css",
  "scss",
  "json",
  "bash",
  "sh",
  "shell",
  "zsh",
  "sql",
  "java",
  "kt",
  "kotlin",
  "swift",
  "go",
  "rust",
  "rs",
  "cpp",
  "c",
  "cs",
  "csharp",
  "php",
  "rb",
  "ruby",
  "xml",
  "yaml",
  "yml",
  "toml",
  "dockerfile",
  "dart",
]);

async function copyPlainTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to hidden textarea copy
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.pointerEvents = "none";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const CopyableTextCard: React.FC<{
  content: string;
  langTag: string;
  uiIsRtl: boolean;
}> = ({ content, langTag, uiIsRtl }) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const normalizedTag = langTag.trim().toLowerCase();
  const isCode = PROGRAMMING_LANG_TAGS.has(normalizedTag);
  const contentIsRtl = isCode ? false : containsRtlScript(content);
  const labelText = isCode
    ? normalizedTag.toUpperCase()
    : normalizedTag && normalizedTag !== "copy" && normalizedTag !== "text" && normalizedTag !== "plaintext"
    ? langTag.trim()
    : uiIsRtl
    ? "نص جاهز للنسخ"
    : "Ready to copy";

  const handleCopy = async () => {
    const ok = await copyPlainTextToClipboard(content);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  return (
    <div
      dir={contentIsRtl ? "rtl" : "ltr"}
      className="my-3 rounded-2xl border border-[var(--aura-border)] aura-subcard overflow-hidden shadow-sm"
    >
      {/* Top Header Strip with Corner Copy Button */}
      <div
        dir={uiIsRtl ? "rtl" : "ltr"}
        className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[var(--aura-border)] bg-black/5 dark:bg-white/[0.04]"
      >
        <span className="text-[11px] font-semibold aura-text-muted tracking-wide truncate">
          {labelText}
        </span>

        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label={copied ? (uiIsRtl ? "تم النسخ" : "Copied") : (uiIsRtl ? "نسخ النص" : "Copy text")}
          className={`min-h-[30px] px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-all duration-150 shrink-0 active:scale-95 ${
            copied
              ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-600 dark:text-emerald-400"
              : "aura-btn-secondary hover:border-[var(--aura-border-accent)]"
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 stroke-[2.75]" />
              <span>{uiIsRtl ? "تم النسخ" : "Copied"}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>{uiIsRtl ? "نسخ" : "Copy"}</span>
            </>
          )}
        </button>
      </div>

      {/* Card Content: Clean readable font for copy text; crisp scrollable mono ONLY for actual programming code */}
      <div
        dir={contentIsRtl ? "rtl" : "ltr"}
        style={{
          textAlign: contentIsRtl ? "right" : "left",
          direction: contentIsRtl ? "rtl" : "ltr",
        }}
        className={`px-4 py-3.5 select-text ${
          isCode
            ? "font-mono text-[13.5px] leading-[1.6] overflow-x-auto whitespace-pre"
            : "font-sans text-[15.5px] leading-[1.7] whitespace-pre-wrap break-words"
        }`}
      >
        {content}
      </div>
    </div>
  );
};

function renderProseParagraphs(
  prose: string,
  isUser: boolean,
  isRtl: boolean,
  keyPrefix: string
): React.ReactNode {
  const paragraphs = prose
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return null;

  return paragraphs.map((paragraph, idx) => (
    <p
      key={`${keyPrefix}-p-${idx}`}
      style={{
        marginBottom: idx < paragraphs.length - 1 ? "12px" : "0px",
        lineHeight: 1.65,
        textAlign: isRtl ? "right" : "left",
        direction: isRtl ? "rtl" : "ltr",
      }}
      className="whitespace-pre-wrap break-words text-[16px]"
    >
      {renderTextWithBlueLinks(paragraph, isUser)}
    </p>
  ));
}

function renderMessageParagraphs(
  text: string,
  isUser: boolean,
  isRtl: boolean,
  uiIsRtl = isRtl
): React.ReactNode {
  if (!text) return null;

  // User messages render as simple plain prose
  if (isUser || !text.includes("```")) {
    return renderProseParagraphs(text, isUser, isRtl, "msg");
  }

  // Parse fenced copyable blocks (supports both closed ```...``` and streaming unclosed trailing ```...)
  const fenceRegex = /```([^\n`]*)\r?\n?([\s\S]*?)(?:```|$)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let blockIdx = 0;

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const before = text.slice(lastIndex, match.index).trim();
      if (before) {
        parts.push(
          <div key={`prose-${blockIdx}`} className="my-1.5">
            {renderProseParagraphs(before, false, isRtl, `b-${blockIdx}`)}
          </div>
        );
      }
    }

    const rawTag = (match[1] || "").trim();
    let rawBody = match[2] || "";
    // If no newline separated the opening fence from single-line text, keep rawTag as body when it's clearly copyable text
    const isSingleLineTextFence =
      rawTag &&
      !PROGRAMMING_LANG_TAGS.has(rawTag.toLowerCase()) &&
      !rawBody &&
      rawTag.length > 0;
    if (isSingleLineTextFence) {
      rawBody = rawTag;
    }
    const cleanBody = rawBody.replace(/^\n+|\n+$/g, "").trim();
    if (cleanBody) {
      parts.push(
        <CopyableTextCard
          key={`copy-${blockIdx}`}
          content={cleanBody}
          langTag={isSingleLineTextFence ? "" : rawTag}
          uiIsRtl={uiIsRtl}
        />
      );
    }

    lastIndex = fenceRegex.lastIndex;
    blockIdx += 1;
  }

  if (lastIndex < text.length) {
    const after = text.slice(lastIndex).trim();
    if (after) {
      parts.push(
        <div key={`prose-end`} className="mt-2">
          {renderProseParagraphs(after, false, isRtl, "end")}
        </div>
      );
    }
  }

  if (parts.length === 0) {
    return renderProseParagraphs(text.replace(/```/g, ""), false, isRtl, "fallback");
  }

  return parts;
}

const VOICE_ARTICULATION_STYLE =
  "Poised, clear, natural male voice with crisp Arabic articulation, balanced pacing, and calm professional clarity";

export const ChatFriendScreen: React.FC<ChatFriendScreenProps> = ({
  selectedLanguage,
}) => {
  const t = getTranslations(selectedLanguage);

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const quick = loadQuickChatHistory();
    return quick
      .filter((m) => m.id !== "welcome-1")
      .map((m) => (m.role === "assistant" ? { ...m, text: cleanText(m.text) } : m));
  });

  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [liveSpeechPreview, setLiveSpeechPreview] = useState<{ text: string; isRtl: boolean } | null>(null);

  // Fullscreen zoomable image lightbox state
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    alt: string;
    downloadName?: string;
  } | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxPan, setLightboxPan] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const lightboxPinchRef = useRef<{ dist: number; startZoom: number } | null>(null);
  const lightboxDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const lastLightboxTapRef = useRef<number>(0);
  const lightboxHistoryPushedRef = useRef<boolean>(false);
  const lightboxDidMoveRef = useRef<boolean>(false);

  const openLightbox = (src: string, alt: string, downloadName?: string) => {
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
    lightboxDidMoveRef.current = false;
    setLightboxImage({ src, alt, downloadName });
    try {
      window.history.pushState({ auraLightbox: true }, "");
      lightboxHistoryPushedRef.current = true;
    } catch {
      lightboxHistoryPushedRef.current = false;
    }
  };

  const closeLightbox = useCallback((fromPopState = false) => {
    setLightboxImage(null);
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
    lightboxPinchRef.current = null;
    lightboxDragRef.current = null;
    lightboxDidMoveRef.current = false;
    if (!fromPopState && lightboxHistoryPushedRef.current) {
      lightboxHistoryPushedRef.current = false;
      try {
        window.history.back();
      } catch {
        // ignore history restrictions
      }
    } else if (fromPopState) {
      lightboxHistoryPushedRef.current = false;
    }
  }, []);

  const resetLightboxZoom = () => {
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
  };

  const adjustLightboxZoom = (delta: number) => {
    setLightboxZoom((prev) => {
      const next = Math.min(4, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next === 1) setLightboxPan({ x: 0, y: 0 });
      return next;
    });
  };

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox(false);
    };
    const onPopState = () => {
      closeLightbox(true);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", onPopState);
    };
  }, [lightboxImage, closeLightbox]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const hasHydratedIdbRef = useRef<boolean>(false);
  const allowInitialBottomSnapRef = useRef<boolean>(true);
  const hasUserSentInSessionRef = useRef<boolean>(false);
  const lastStreamingAssistantIdRef = useRef<string | null>(null);
  const userScrolledDuringStreamRef = useRef<boolean>(false);
  const prevIsSendingRef = useRef<boolean>(false);
  const replyDelayTimerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const vadTimerRef = useRef<number | null>(null);
  const vadAudioCtxRef = useRef<AudioContext | null>(null);
  const hasSpokenRef = useRef<boolean>(false);
  const manualStopRef = useRef<boolean>(false);
  const speechRecRef = useRef<any>(null);
  const [voiceStatusLevel, setVoiceStatusLevel] = useState(0);

  // Robust, instant scroll to the very bottom so latest message is right above the input box
  const scrollToBottom = useCallback((instant = true) => {
    const feed = feedContainerRef.current;
    if (!feed) return;
    if (instant) {
      feed.scrollTop = feed.scrollHeight;
    } else {
      feed.scrollTo({ top: feed.scrollHeight, behavior: "smooth" });
    }
    if (threadEndRef.current) {
      try {
        threadEndRef.current.scrollIntoView({
          behavior: instant ? "auto" : "smooth",
          block: "end",
        });
      } catch {
        // ignore
      }
    }
  }, []);

  // Smooth auto-expand for the borderless textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  // Load full long-term conversation history from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    let settleTimer: number | undefined;
    let extraTimer: number | undefined;
    loadFullChatHistory().then((full) => {
      if (cancelled) return;
      hasHydratedIdbRef.current = true;
      if (full && full.length > 0) {
        const cleaned = full
          .filter((m) => m.id !== "welcome-1")
          .map((m) => (m.role === "assistant" ? { ...m, text: cleanText(m.text) } : m));
        setMessages((prev) => (cleaned.length >= prev.length ? cleaned : prev));
      }
      // Guarantee jumping straight to the very last message AFTER IndexedDB history finishes loading
      if (allowInitialBottomSnapRef.current && !hasUserSentInSessionRef.current) {
        requestAnimationFrame(() => scrollToBottom(true));
        extraTimer = window.setTimeout(() => {
          if (allowInitialBottomSnapRef.current && !hasUserSentInSessionRef.current) {
            scrollToBottom(true);
          }
        }, 120);
        settleTimer = window.setTimeout(() => {
          if (allowInitialBottomSnapRef.current && !hasUserSentInSessionRef.current) {
            scrollToBottom(true);
          }
          allowInitialBottomSnapRef.current = false;
        }, 700);
      }
    });
    return () => {
      cancelled = true;
      if (extraTimer !== undefined) window.clearTimeout(extraTimer);
      if (settleTimer !== undefined) window.clearTimeout(settleTimer);
    };
  }, [scrollToBottom]);

  // Save unlimited conversation history durably (IndexedDB + localStorage)
  useEffect(() => {
    if (!hasHydratedIdbRef.current && messages.length === 0) {
      return;
    }
    saveChatHistory(messages);
  }, [messages]);

  // 1. On initial app open or returning to the chat tab, jump straight to the latest message at the bottom
  useEffect(() => {
    allowInitialBottomSnapRef.current = true;
    scrollToBottom(true);
    const r1 = requestAnimationFrame(() => {
      if (allowInitialBottomSnapRef.current && !hasUserSentInSessionRef.current) {
        scrollToBottom(true);
      }
    });
    const t1 = window.setTimeout(() => {
      if (allowInitialBottomSnapRef.current && !hasUserSentInSessionRef.current) {
        scrollToBottom(true);
      }
    }, 80);
    const t2 = window.setTimeout(() => {
      if (allowInitialBottomSnapRef.current && !hasUserSentInSessionRef.current) {
        scrollToBottom(true);
      }
    }, 250);

    // Stop initial bottom-snap immediately if user manually starts scrolling up/down
    const feed = feedContainerRef.current;
    const cancelOnUserScroll = () => {
      allowInitialBottomSnapRef.current = false;
      if (prevIsSendingRef.current) {
        userScrolledDuringStreamRef.current = true;
      }
    };
    if (feed) {
      feed.addEventListener("wheel", cancelOnUserScroll, { passive: true });
      feed.addEventListener("touchmove", cancelOnUserScroll, { passive: true });
    }

    // When returning to the app after being minimized/backgrounded, snap back to the latest message
    // unless the user is currently reading a freshly completed AI reply
    const onVisibility = () => {
      if (document.visibilityState === "visible" && !hasUserSentInSessionRef.current) {
        allowInitialBottomSnapRef.current = true;
        scrollToBottom(true);
        requestAnimationFrame(() => scrollToBottom(true));
        window.setTimeout(() => {
          allowInitialBottomSnapRef.current = false;
        }, 400);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(r1);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (feed) {
        feed.removeEventListener("wheel", cancelOnUserScroll);
        feed.removeEventListener("touchmove", cancelOnUserScroll);
      }
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [scrollToBottom]);

  // 2. Follow live typing while sending, then smoothly scroll back to the START (top) of the new AI reply once finished
  useEffect(() => {
    const wasSending = prevIsSendingRef.current;
    prevIsSendingRef.current = isSending;

    if (isSending && !wasSending) {
      // Just started sending: cancel initial load snap, reset manual scroll lock, and track the active reply
      allowInitialBottomSnapRef.current = false;
      hasUserSentInSessionRef.current = true;
      userScrolledDuringStreamRef.current = false;
      scrollToBottom(true);
      return;
    }

    if (!isSending && wasSending && hasUserSentInSessionRef.current) {
      // Streaming just completed and typing stopped -> smooth scroll back to top/start of the new assistant reply
      const targetId = lastStreamingAssistantIdRef.current;
      const timerId = window.setTimeout(() => {
        requestAnimationFrame(() => {
          if (!targetId) return;
          const escapedId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(targetId) : targetId;
          const el = document.querySelector(`[data-msg-id="${escapedId}"]`);
          if (el && typeof el.scrollIntoView === "function") {
            el.scrollIntoView({ block: "start", behavior: "smooth" });
          }
        });
      }, 70);
      return () => window.clearTimeout(timerId);
    }
  }, [isSending, scrollToBottom]);

  // 3. During active streaming (isSending), keep following the text as words appear (unless user manually scrolled up)
  //    On initial open before sending, keep snapping to the latest message at the bottom.
  useLayoutEffect(() => {
    if (!hasUserSentInSessionRef.current) {
      if (allowInitialBottomSnapRef.current) {
        scrollToBottom(true);
      }
      return;
    }

    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.role === "assistant") {
      lastStreamingAssistantIdRef.current = lastMsg.id;
    }

    if (isSending && !userScrolledDuringStreamRef.current) {
      scrollToBottom(true);
    }
  }, [messages, isSending, scrollToBottom]);

  // 4. Gently keep bottom visible only for composer previews when user is already at the bottom
  useEffect(() => {
    if (!pendingAttachment && !liveSpeechPreview) return;
    const feed = feedContainerRef.current;
    if (!feed) return;
    const distFromBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight;
    if (allowInitialBottomSnapRef.current || distFromBottom < 140) {
      scrollToBottom(true);
    }
  }, [pendingAttachment, liveSpeechPreview, scrollToBottom]);

  // 5. Keep feed pinned to bottom on container resize ONLY during initial open (never while reading a reply)
  useEffect(() => {
    const feed = feedContainerRef.current;
    if (!feed || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      if (allowInitialBottomSnapRef.current && !hasUserSentInSessionRef.current) {
        feed.scrollTop = feed.scrollHeight;
      }
    });

    observer.observe(feed);
    return () => observer.disconnect();
  }, []);

  const cleanupVad = () => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (vadAudioCtxRef.current) {
      vadAudioCtxRef.current.close().catch(() => {});
      vadAudioCtxRef.current = null;
    }
    setVoiceStatusLevel(0);
  };

  useEffect(() => {
    return () => {
      if (replyDelayTimerRef.current !== null) {
        window.clearTimeout(replyDelayTimerRef.current);
        replyDelayTimerRef.current = null;
      }
      stopSpeaking();
      cleanupVad();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
    };
  }, []);


  const processFile = (file: File) => {
    setErrorMsg(null);
    const isImage = file.type.startsWith("image/");
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isText =
      file.type.startsWith("text/") ||
      file.name.endsWith(".txt") ||
      file.name.endsWith(".csv");

    if (!isImage && !isPdf && !isText) {
      setErrorMsg("يرجى اختيار صورة (JPG, PNG, WebP) أو مستند PDF أو ملف نصي.");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setErrorMsg("حجم الملف كبير جداً. الحد الأقصى هو 20 ميغابايت.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      let dataUrl = String(reader.result || "");
      let mimeType = file.type || (isPdf ? "application/pdf" : "image/jpeg");
      let size = file.size;

      if (isImage && file.size > 4 * 1024 * 1024) {
        try {
          const optimized = await optimizeDocumentImage(dataUrl);
          if (optimized) {
            dataUrl = optimized.dataUrl;
            mimeType = optimized.mimeType;
            size = optimized.size;
          }
        } catch {
          // Keep original image if canvas resize fails
        }
      }

      const base64Data = dataUrl.split(",")[1] || "";
      let extractedText: string | undefined = undefined;

      if (isText) {
        try {
          extractedText = await file.text();
        } catch {
          // ignore
        }
      }

      const attachment: ChatAttachment = {
        id: `att-${Date.now()}`,
        type: isImage ? "image" : "document",
        name: file.name,
        size,
        mimeType,
        dataUrl,
        base64Data,
        extractedText,
      };

      setPendingAttachment(attachment);
    };
    reader.readAsDataURL(file);
  };

  const sendMessage = async (
    textToSend: string,
    attachmentOverride?: ChatAttachment | null,
    isVoiceInput = false
  ) => {
    const effectiveAttachment =
      attachmentOverride !== undefined ? attachmentOverride : pendingAttachment;
    const trimmed = textToSend.trim();
    if ((!trimmed && !effectiveAttachment) || isSending) return;

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const promptText =
      trimmed ||
      (effectiveAttachment
        ? effectiveAttachment.type === "image"
          ? "اقرأ كل ما هو مكتوب في هذه الصورة أو التحليل، وأخبرني بالنتيجة وحذّرني بوضوح من أي خلل أو قيمة مرتفعة."
          : "اقرأ هذا المستند أو التحليل بالكامل، وأخبرني بالنتيجة وحذّرني بوضوح من أي خلل أو قيمة مرتفعة."
        : "");

    const wantsReadAloud = READ_ALOUD_RE.test(promptText);
    const shouldSpeakReply = isVoiceInput || wantsReadAloud;
    if (shouldSpeakReply) {
      unlockAudioContext();
    }

    setErrorMsg(null);

    const nowDateObj = new Date();
    const todayIso = toLocalIsoDate(nowDateObj);
    const todayDateLabel = formatArabicDateLabel(nowDateObj);

    const isRtlUserText =
      containsRtlScript(promptText) ||
      (!/[A-Za-z]{4,}/.test(promptText) && t.isRtl);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: promptText,
      attachment: effectiveAttachment || undefined,
      isRtl: isRtlUserText,
      timestamp: nowLabel,
      isoDate: todayIso,
      dateLabel: todayDateLabel,
    };

    const assistantMsgId = `a-${Date.now() + 1}`;
    const initialMeta = inferLanguageMeta(promptText, selectedLanguage);
    const placeholderAssistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      text: "",
      detectedLanguage: initialMeta.detectedLanguage,
      languageCode: initialMeta.languageCode,
      isRtl: initialMeta.isRtl,
      timestamp: nowLabel,
      isoDate: todayIso,
      dateLabel: todayDateLabel,
    };

    const allWithCurrent = [...messages, userMsg];
    const recentCount = 14;
    const recentStartIdx = Math.max(0, allWithCurrent.length - recentCount);
    const recentForApi = allWithCurrent.slice(recentStartIdx);
    const historyForApi = recentForApi.map((m, idx) => {
      const { dateLabel } = resolveMessageDates(m);
      const isLast = idx === recentForApi.length - 1;
      const snippet = isLast ? m.text : m.text.slice(0, 1400);
      return {
        role: m.role,
        text: isLast ? snippet : `[${dateLabel} ${m.timestamp}] ${snippet}`,
      };
    });

    // Ironclad temporal memory archive of earlier messages (always preserves exact date & concrete topic evidence)
    let memoryArchive = "";
    if (recentStartIdx > 0) {
      const olderSlice = allWithCurrent.slice(0, recentStartIdx);
      const lines: string[] = [];
      let totalChars = 0;
      for (let i = 0; i < olderSlice.length; i++) {
        const m = olderSlice[i];
        const { dateLabel } = resolveMessageDates(m);
        const speaker = m.role === "user" ? "المستخدم" : "AI Chat";
        const attTag = m.attachment ? ` [ملف: ${m.attachment.name}]` : "";
        const snippet = m.text.replace(/\s+/g, " ").trim().slice(0, i === 0 ? 450 : 260);
        const line = `[${dateLabel} ${m.timestamp} - ${speaker}${attTag}]: ${snippet}`;
        if (totalChars + line.length > 5200) break;
        lines.push(line);
        totalChars += line.length + 1;
      }
      memoryArchive = lines.join("\n");
    }

    // Chronological file archive with explicit classification (تحليل طبي / وثيقة إدارية / صورة)
    interface ArchivedFileEntry {
      docNumber: number;
      category: FileArchiveCategory;
      attachment: ChatAttachment;
      isoDate: string;
      dateLabel: string;
      timestamp: string;
      userCaption: string;
      assistantSummary: string;
      corpus: string;
    }

    const archivedFiles: ArchivedFileEntry[] = [];
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      if (m.role !== "user" || !m.attachment) continue;
      const candidate = m.attachment;
      const base64 =
        candidate.base64Data ||
        (candidate.dataUrl?.includes(",") ? candidate.dataUrl.split(",")[1] : "");
      if (!base64 && !candidate.extractedText) continue;

      const nextReply = messages[i + 1]?.role === "assistant" ? messages[i + 1].text : "";
      const { isoDate, dateLabel } = resolveMessageDates(m);
      const category = classifyArchiveFile(candidate, m.text || "", nextReply || "");
      const corpus = normalizeArchiveText(
        `${category} ${dateLabel} ${isoDate} ${candidate.name || ""} ${m.text || ""} ${nextReply || ""} ${candidate.extractedText || ""}`
      );
      archivedFiles.push({
        docNumber: archivedFiles.length + 1,
        category,
        attachment: { ...candidate, base64Data: base64 },
        isoDate,
        dateLabel,
        timestamp: m.timestamp,
        userCaption: m.text || "",
        assistantSummary: nextReply || "",
        corpus,
      });
    }

    const filesArchive = archivedFiles.map((f) => ({
      docNumber: f.docNumber,
      category: f.category,
      name: f.attachment.name || `ملف ${f.docNumber}`,
      isoDate: f.isoDate,
      dateLabel: f.dateLabel,
      timestamp: f.timestamp,
      summary: `${f.userCaption} | ${f.assistantSummary.slice(0, 360)}`.trim(),
    }));

    const recalledAttachments: ChatAttachment[] = [];
    const normPrompt = normalizeArchiveText(promptText);
    const asksLab = /(?:تحليل|تحاليل|فحص|دم|مخبر|مختبر|lab|analyse|bilan)/i.test(normPrompt);
    const asksAdmin =
      !asksLab &&
      /(?:وثيق[ةه]|مستند|عقد|فاتور[ةه]|شهاد[ةه]|جواز|بطاق[ةه]|اداري|إداري|تقرير|document|contract|attestation)/i.test(
        normPrompt
      );
    const asksPhoto = !asksLab && !asksAdmin && /(?:صور[ةه]|photo|image|picture)/i.test(normPrompt);

    const promptKeywords = normPrompt
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !/^(اقرا|اقراه|بالصوت|ارسلته|السابق|اليوم|امس|تحليل|مستند|وثيقه|صوره)$/.test(w));
    const hasKeywordHit =
      promptKeywords.length > 0 &&
      archivedFiles.some((f) => promptKeywords.some((kw) => f.corpus.includes(kw)));

    if (
      !effectiveAttachment &&
      archivedFiles.length > 0 &&
      (wantsReadAloud || RECALL_PREVIOUS_DOC_RE.test(promptText) || hasKeywordHit)
    ) {
      const yesterdayIso = toLocalIsoDate(new Date(Date.now() - 86400000));
      const asksToday = /(?:اليوم|النهارده|today)/i.test(normPrompt);
      const asksYesterday = /(?:امس|أمس|البارح|البارحه|yesterday)/i.test(normPrompt);
      const asksFirst = /(?:اول|الاول|اقدم|first)/i.test(normPrompt);

      const scored = archivedFiles
        .map((f, idx) => {
          let score = idx * 0.2;
          if (asksLab) score += f.category === "تحليل طبي" ? 150 : -50;
          if (asksAdmin) score += f.category === "وثيقة إدارية" ? 130 : -30;
          if (asksPhoto) score += f.category === "صورة" ? 110 : -15;
          if (asksToday && f.isoDate === todayIso) score += 90;
          if (asksYesterday && f.isoDate === yesterdayIso) score += 100;
          if (asksFirst) score += (archivedFiles.length - idx) * 30;
          for (const kw of promptKeywords) {
            if (f.corpus.includes(kw)) score += 65;
          }
          return { f, score };
        })
        .sort((a, b) => b.score - a.score);

      if (scored[0]) {
        recalledAttachments.push(scored[0].f.attachment);
        if (scored[1] && scored[1].score > 20 && scored[0].score - scored[1].score <= 40) {
          recalledAttachments.push(scored[1].f.attachment);
        }
      }
    }

    setMessages((prev) => [...prev, userMsg, placeholderAssistantMsg]);
    setInput("");
    setPendingAttachment(null);
    setIsSending(true);

    let streamedReply = "";

    try {
      // Automatic fast in-chat photo editing & clarification (supports attached image OR follow-up edit on the latest image)
      let targetImageForEdit: ChatAttachment | null =
        effectiveAttachment?.type === "image" ? effectiveAttachment : null;

      if (!targetImageForEdit && !effectiveAttachment && trimmed && IMAGE_EDIT_FOLLOWUP_RE.test(trimmed)) {
        for (let i = messages.length - 1; i >= 0; i--) {
          if (messages[i].attachment?.type === "image" && messages[i].attachment?.dataUrl) {
            targetImageForEdit = messages[i].attachment!;
            break;
          }
        }
      }

      const isExplicitEditRequest = Boolean(trimmed && IMAGE_EDIT_FOLLOWUP_RE.test(trimmed));

      if (targetImageForEdit && isExplicitEditRequest) {
        try {
          const planRes = await fetch("/api/image-edit-plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: trimmed,
              mimeType: targetImageForEdit.mimeType,
              base64Data: targetImageForEdit.base64Data,
              language: selectedLanguage,
            }),
          });
          if (planRes.ok) {
            const plan = (await planRes.json()) as {
              action?: "none" | "edit";
              reply?: string;
              params?: Partial<ImageEditParams>;
            };

            if (plan.action === "edit") {
              const edited = await applyCanvasImageEdits(
                targetImageForEdit.dataUrl,
                plan.params || {
                  brightness: 1.08,
                  contrast: 1.18,
                  saturate: 1.12,
                  sharpness: 0.72,
                  denoise: 0.25,
                  shadows: 0.2,
                  vignette: 0.12,
                }
              );
              const replyText = cleanText(plan.reply?.trim() || "تم تعديل الصورة وتصفيتها.");
              const meta = inferLanguageMeta(replyText, selectedLanguage);
              const editedAttachment: ChatAttachment = {
                id: `edited-${Date.now()}`,
                type: "image",
                name: `edited_${(targetImageForEdit.name || "image").replace(/\.[^.]+$/, "")}.jpg`,
                size: edited.size,
                mimeType: edited.mimeType,
                dataUrl: edited.dataUrl,
                base64Data: edited.base64Data,
              };
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        text: replyText,
                        attachment: editedAttachment,
                        detectedLanguage: meta.detectedLanguage,
                        languageCode: meta.languageCode,
                        isRtl: meta.isRtl,
                      }
                    : m
                )
              );
              if (isVoiceInput && replyText) {
                speakText(replyText, {
                  languageCode: meta.languageCode,
                  style: VOICE_ARTICULATION_STYLE,
                  preferHighQualityServerTts: true,
                  onStart: () => setIsSpeaking(true),
                  onEnd: () => setIsSpeaking(false),
                });
              }
              return;
            }
          }
        } catch {
          // If planner fails transiently, fall through gracefully to standard multimodal chat
        }
      }

      lastStreamingAssistantIdRef.current = assistantMsgId;

      let shouldIntroduceFeatures = false;
      try {
        shouldIntroduceFeatures =
          window.localStorage.getItem("aura_features_introduced") !== "true";
      } catch {
        shouldIntroduceFeatures = false;
      }

      streamedReply = await streamSsePost(
        "/api/chat",
        {
          messages: historyForApi,
          memoryArchive: memoryArchive || undefined,
          filesArchive: filesArchive.length > 0 ? filesArchive : undefined,
          language: selectedLanguage,
          isVoiceInput,
          wantsReadAloud,
          shouldIntroduceFeatures,
          attachment: effectiveAttachment
            ? {
                type: effectiveAttachment.type,
                mimeType: effectiveAttachment.mimeType,
                base64Data: effectiveAttachment.base64Data,
                name: effectiveAttachment.name,
                extractedText: effectiveAttachment.extractedText,
              }
            : undefined,
          recalledAttachments:
            recalledAttachments.length > 0
              ? recalledAttachments.map((att) => ({
                  type: att.type,
                  mimeType: att.mimeType,
                  base64Data: att.base64Data,
                  name: att.name,
                  extractedText: att.extractedText,
                }))
              : undefined,
        },
        {
          timeoutMs: 60000,
          onToken: () => {},
        }
      );

      if (shouldIntroduceFeatures && streamedReply.trim()) {
        try {
          window.localStorage.setItem("aura_features_introduced", "true");
        } catch {
          // ignore storage quota/privacy errors
        }
      }

      const fullAiResponse = cleanText(streamedReply);
      const responseMeta = inferLanguageMeta(fullAiResponse, selectedLanguage);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                text: fullAiResponse,
                detectedLanguage: responseMeta.detectedLanguage,
                languageCode: responseMeta.languageCode,
                isRtl: responseMeta.isRtl,
              }
            : m
        )
      );

      const finalMeta = inferLanguageMeta(streamedReply, selectedLanguage);
      if (shouldSpeakReply && streamedReply.trim()) {
        const replyHasArabic = /[\u0600-\u06FF]/.test(streamedReply);
        const ttsLanguageCode = replyHasArabic ? "ar-SA" : finalMeta.languageCode;
        speakText(streamedReply, {
          languageCode: ttsLanguageCode,
          style: VOICE_ARTICULATION_STYLE,
          preferHighQualityServerTts: true,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    } catch (err) {
      const exactError =
        err instanceof Error ? err.message : String(err || "Unknown API error");
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                text: m.text.trim()
                  ? `${m.text}\n\n[API Error] ${exactError}`
                  : `[API Error] ${exactError}`,
                detectedLanguage: "System Error",
                isRtl: false,
              }
            : m
        )
      );
      setErrorMsg(exactError);
    } finally {
      setIsSending(false);
    }
  };

  const stopAudioRecorder = (isManual: boolean) => {
    manualStopRef.current = isManual;
    cleanupVad();
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const handleTranscriptResult = async (
    rawTranscript: string,
    lockedLangCode: string
  ) => {
    const cleanTranscript = cleanRecognizedTranscript(rawTranscript, lockedLangCode);
    if (!cleanTranscript) {
      setLiveSpeechPreview(null);
      setErrorMsg("لم أتمكن من سماع صوت واضح. حاول التحدث بصوت أوضح.");
      return;
    }

    setLiveSpeechPreview({
      text: cleanTranscript,
      isRtl: lockedLangCode.toLowerCase().startsWith("ar") || containsRtlScript(cleanTranscript),
    });
    await sendMessage(cleanTranscript, undefined, true);
    setLiveSpeechPreview(null);
  };

  const startVoiceCapture = async () => {
    unlockAudioContext();
    unlockSpeechSynthesis();
    if (isListening) {
      stopAudioRecorder(true);
      return;
    }

    const lockedLangCode = resolveVoiceRecognitionLang(selectedLanguage);

    setLiveSpeechPreview(null);
    setErrorMsg(null);
    stopSpeaking();
    setIsSpeaking(false);

    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (SpeechRecognitionCtor) {
      try {
        const recognition = new SpeechRecognitionCtor();
        recognition.lang = lockedLangCode;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.continuous = false;
        speechRecRef.current = recognition;

        let latestSpeech = "";
        let finalized = false;
        let fellBackToRecorder = false;

        recognition.onresult = (event: any) => {
          let combined = "";
          let hasFinal = false;
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0]?.transcript || "";
            if (event.results[i].isFinal) hasFinal = true;
          }
          const cleaned = cleanRecognizedTranscript(combined, lockedLangCode);
          if (cleaned) {
            latestSpeech = cleaned;
            setLiveSpeechPreview({
              text: cleaned,
              isRtl:
                lockedLangCode.toLowerCase().startsWith("ar") ||
                containsRtlScript(cleaned),
            });
          }
          if (hasFinal && cleaned && !finalized) {
            finalized = true;
            speechRecRef.current = null;
            setIsListening(false);
            void handleTranscriptResult(cleaned, lockedLangCode);
          }
        };

        recognition.onerror = (event: any) => {
          const code = String(event?.error || "");
          speechRecRef.current = null;
          setIsListening(false);
          if (
            !finalized &&
            !latestSpeech &&
            (code === "network" ||
              code === "service-not-allowed" ||
              code === "language-not-supported" ||
              code === "not-allowed")
          ) {
            fellBackToRecorder = true;
            void startAudioRecorderCapture(lockedLangCode);
          } else if (!finalized && !fellBackToRecorder) {
            setLiveSpeechPreview(null);
          }
        };

        recognition.onend = () => {
          if (speechRecRef.current === recognition) {
            speechRecRef.current = null;
          }
          if (fellBackToRecorder) return;
          setIsListening(false);
          if (!finalized && latestSpeech) {
            finalized = true;
            void handleTranscriptResult(latestSpeech, lockedLangCode);
          } else if (!finalized && manualStopRef.current && !latestSpeech) {
            setLiveSpeechPreview(null);
          }
        };

        manualStopRef.current = false;
        setIsListening(true);
        recognition.start();
        return;
      } catch {
        speechRecRef.current = null;
        setIsListening(false);
      }
    }

    await startAudioRecorderCapture(lockedLangCode);
  };

  const startAudioRecorderCapture = async (lockedLangCode: string) => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErrorMsg(t.chat.micUnsupported);
      return;
    }

    try {
      stopSpeaking();
      setIsSpeaking(false);
      setErrorMsg(null);
      hasSpokenRef.current = false;
      manualStopRef.current = false;

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: 16000,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      }
      mediaStreamRef.current = stream;

      const preferredMime = pickSupportedAudioMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = preferredMime
          ? new MediaRecorder(stream, {
              mimeType: preferredMime,
              audioBitsPerSecond: 16000,
            })
          : new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
      } catch {
        recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
      }
      const effectiveMimeType = recorder.mimeType || preferredMime || "audio/webm";
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        cleanupVad();
        setIsListening(false);
        stream.getTracks().forEach((tTrack) => tTrack.stop());
        if (mediaStreamRef.current === stream) {
          mediaStreamRef.current = null;
        }

        const shouldProcess = manualStopRef.current || hasSpokenRef.current;
        const blob = new Blob(audioChunksRef.current, { type: effectiveMimeType });
        audioChunksRef.current = [];
        if (!shouldProcess || blob.size < 300) {
          return;
        }

        setIsTranscribing(true);
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 30000);
        try {
          const base64 = await blobToBase64(blob);
          const isArabicLocked = lockedLangCode.toLowerCase().startsWith("ar");
          const res = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: effectiveMimeType,
              preferredLanguage: selectedLanguage,
              lockedLanguageCode: lockedLangCode,
              preferArabic: isArabicLocked,
            }),
            signal: controller.signal,
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Transcription failed.");
          await handleTranscriptResult(
            String(data.transcript || ""),
            lockedLangCode
          );
        } catch (err) {
          const errText =
            err instanceof Error && err.name === "AbortError"
              ? "TimeoutError: Voice request timed out."
              : err instanceof Error
              ? err.message
              : "Voice request failed.";
          setErrorMsg(errText);
        } finally {
          window.clearTimeout(timeoutId);
          setIsTranscribing(false);
        }
      };

      setIsListening(true);
      recorder.start(150);

      // Voice Activity Detection: auto-stop & send when user stops speaking
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (AudioCtxCtor) {
        try {
          const vadCtx = new AudioCtxCtor();
          vadAudioCtxRef.current = vadCtx;
          if (vadCtx.state === "suspended") {
            vadCtx.resume().catch(() => {});
          }
          const source = vadCtx.createMediaStreamSource(stream);
          const analyser = vadCtx.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);

          const data = new Uint8Array(analyser.fftSize);
          const startedAt = Date.now();
          let lastSpeechAt = startedAt;
          let ambientFloor = 0.01;
          let ambientSamples = 0;
          let consecutiveSpeechFrames = 0;

          vadTimerRef.current = window.setInterval(() => {
            if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== "recording") {
              cleanupVad();
              return;
            }

            analyser.getByteTimeDomainData(data);
            let sumSq = 0;
            for (let i = 0; i < data.length; i++) {
              const normalized = (data[i] - 128) / 128;
              sumSq += normalized * normalized;
            }
            const rms = Math.sqrt(sumSq / data.length);
            const now = Date.now();

            // Gentle ambient calibration during first ~360ms
            if (ambientSamples < 6) {
              ambientFloor = ambientSamples === 0 ? rms : (ambientFloor * ambientSamples + rms) / (ambientSamples + 1);
              ambientSamples += 1;
            }

            const speechThreshold = Math.min(0.085, Math.max(0.02, ambientFloor * 2.2));
            const visualLevel = Math.min(1, Math.max(0, (rms - ambientFloor * 0.8) / 0.14));
            setVoiceStatusLevel(visualLevel);

            if (rms > speechThreshold) {
              consecutiveSpeechFrames += 1;
              if (consecutiveSpeechFrames >= 2) {
                hasSpokenRef.current = true;
                lastSpeechAt = now;
              }
            } else {
              consecutiveSpeechFrames = 0;
            }

            // 1. User finished speaking -> wait briefly (950ms in chat) then auto-stop & send quickly
            if (hasSpokenRef.current && now - lastSpeechAt >= 950) {
              stopAudioRecorder(false);
              return;
            }

            // 2. No speech detected within 9 seconds -> close cleanly without sending
            if (!hasSpokenRef.current && now - startedAt >= 9000) {
              stopAudioRecorder(false);
              return;
            }

            // 3. Max recording duration safeguard (60s)
            if (now - startedAt >= 60000) {
              stopAudioRecorder(false);
            }
          }, 60);
        } catch {
          // VAD unavailable; manual tap-to-stop still works seamlessly
        }
      }
    } catch {
      cleanupVad();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
      setIsListening(false);
      setErrorMsg(t.chat.micDenied);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col w-full">
      {/* Full-Screen Chat Conversation Thread + Theme Selector + Clean Google-Style Input */}
      <section
        style={{
          backgroundColor: "var(--aura-surface)",
          color: "var(--aura-text)",
          borderColor: "var(--aura-border)",
          boxShadow: "var(--aura-shadow-card)",
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            processFile(e.dataTransfer.files[0]);
          }
        }}
        className={`flex-1 min-h-0 w-full rounded-3xl flex flex-col overflow-hidden border transition-colors duration-200 relative ${
          isDragging ? "ring-2 ring-[var(--aura-accent)] border-[var(--aura-accent)]" : ""
        }`}
      >
        {/* Drag & Drop Visual Dropzone Overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--aura-accent)] rounded-3xl pointer-events-none animate-aura-enter text-center p-6 text-white">
            <div className="w-16 h-16 rounded-3xl bg-blue-500/20 text-blue-400 border border-blue-400/40 flex items-center justify-center animate-bounce">
              <Sparkles className="w-8 h-8" />
            </div>
            <p className="text-base font-bold">أفلت الصورة أو المستند هنا</p>
          </div>
        )}

        {/* Messages Feed (starts directly beneath the main TopBar header) */}
        <div
          ref={feedContainerRef}
          className="flex-1 overflow-y-scroll p-4 sm:p-5 space-y-4"
style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y", overscrollBehaviorY: "contain" }}

        >
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            const isWaitingFirstToken = !isUser && isSending && !msg.text;

            const isImageAttachment = msg.attachment?.type === "image";

            return (
              <div
                key={msg.id}
                data-msg-id={msg.id}
                className={`flex flex-col ${isUser ? "items-end" : "items-start"} animate-aura-enter gap-1.5 scroll-mt-3`}
              >
                {/* Clean direct image display (NO blue frame/padding around user images) */}
                {isImageAttachment && msg.attachment && (
                  <div className="flex flex-col items-start gap-1.5 max-w-[82%] sm:max-w-[65%]">
                    <button
                      type="button"
                      onClick={() =>
                        openLightbox(
                          msg.attachment!.dataUrl,
                          msg.attachment!.name || "image",
                          msg.attachment!.name || "image.png"
                        )
                      }
                      aria-label={t.isRtl ? "تكبير الصورة" : "Zoom image"}
                      className="group relative block max-w-full rounded-2xl overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)] cursor-zoom-in"
                    >
                      <img
                        src={msg.attachment.dataUrl}
                        alt={msg.attachment.name || "image"}
                        onLoad={() => {
                          if (allowInitialBottomSnapRef.current && !hasUserSentInSessionRef.current) {
                            scrollToBottom(true);
                          }
                        }}
                        className="max-h-80 w-auto max-w-full rounded-2xl object-contain shadow-sm transition-transform duration-200 group-hover:scale-[1.015]"
                      />
                    </button>
                    {!isUser && (
                      <a
                        href={msg.attachment.dataUrl}
                        download={msg.attachment.name || "edited_image.png"}
                        style={{
                          backgroundColor: "var(--aura-bg)",
                          borderColor: "var(--aura-border)",
                          color: "var(--aura-text)",
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium hover:opacity-90 transition-opacity shadow-sm"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل الصورة</span>
                      </a>
                    )}
                  </div>
                )}

                {/* Message bubble: User keeps accent bubble; temporary waiting state shows a clean 3-dot bot bubble; AI prose replaces it immediately */}
                {(isWaitingFirstToken || msg.text || (msg.attachment && !isImageAttachment)) && (
                  <div
                    dir={msg.isRtl ? "rtl" : "ltr"}
                    data-typing-bubble={isWaitingFirstToken ? "true" : undefined}
                    style={
                      isUser
                        ? {
                            backgroundColor: "var(--aura-accent)",
                            color: "var(--aura-accent-fg)",
                            borderColor: "transparent",
                            textAlign: msg.isRtl ? "right" : "left",
                            direction: msg.isRtl ? "rtl" : "ltr",
                          }
                        : isWaitingFirstToken
                        ? {
                            backgroundColor: "var(--aura-surface)",
                            borderColor: "var(--aura-border)",
                            color: "var(--aura-text)",
                          }
                        : {
                            backgroundColor: "transparent",
                            color: "var(--aura-chat-ai-text, #E3E3E3)",
                            textAlign: msg.isRtl ? "right" : "left",
                            direction: msg.isRtl ? "rtl" : "ltr",
                          }
                    }
                    className={
                      isUser
                        ? "aura-chat-message max-w-[90%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-[16px] leading-[1.65] tracking-normal shadow-sm transition-colors duration-200"
                        : isWaitingFirstToken
                        ? "inline-flex items-center justify-center rounded-2xl border px-4 py-3.5 shadow-sm transition-colors duration-200"
                        : "aura-chat-message aura-ai-response w-full max-w-full px-1 py-1.5 text-[16px] leading-[1.65] tracking-normal transition-colors duration-200"
                    }
                  >
                    {msg.attachment && !isImageAttachment && (
                      <div className="mb-3 p-3 rounded-2xl bg-white/5 border border-[var(--aura-border)] flex items-center gap-2.5 text-xs">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{msg.attachment.name}</p>
                        </div>
                      </div>
                    )}

                    {isWaitingFirstToken ? (
                      <TypingIndicator />
                    ) : (
                      renderMessageParagraphs(
                        isUser ? msg.text : cleanText(msg.text),
                        isUser,
                        Boolean(msg.isRtl),
                        t.isRtl
                      )
                    )}
                  </div>
                )}

                {msg.text && (
                  <div className="mt-1.5 px-1 flex items-center gap-2 text-[11px] aura-text-muted">
                    <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    {msg.detectedLanguage && !isUser && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{msg.detectedLanguage}</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {isSending && (!messages.length || messages[messages.length - 1].role === "user") && (
            <div className="flex flex-col items-start animate-aura-enter">
              <div
                data-typing-bubble="true"
                style={{
                  backgroundColor: "var(--aura-surface)",
                  borderColor: "var(--aura-border)",
                  color: "var(--aura-text)",
                }}
                className="inline-flex items-center justify-center rounded-2xl border px-4 py-3.5 shadow-sm"
              >
                <TypingIndicator />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/35 px-4 py-3 text-sm text-rose-500">
              {errorMsg}
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Hidden File Inputs (+ and Camera/Image) */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf,text/plain"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              processFile(e.target.files[0]);
            }
            e.target.value = "";
          }}
        />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              processFile(e.target.files[0]);
            }
            e.target.value = "";
          }}
        />

        {/* Clean Google-Style Input Box & Image Attachment */}
        <div
          style={{ borderColor: "var(--aura-border)" }}
          className="p-3 sm:p-4 border-t space-y-2"
        >
          {liveSpeechPreview && (
            <div className="flex justify-end animate-aura-enter">
              <div
                dir={liveSpeechPreview.isRtl ? "rtl" : "ltr"}
                style={{
                  backgroundColor: "var(--aura-accent)",
                  color: "var(--aura-accent-fg)",
                }}
                className="aura-chat-message max-w-[90%] sm:max-w-[80%] rounded-2xl px-4 py-2.5 text-[16px] leading-[1.65] tracking-normal shadow-sm opacity-90"
              >
                {liveSpeechPreview.text}
              </div>
            </div>
          )}

          {(isListening || isTranscribing || isSpeaking) && (
            <div
              dir="rtl"
              className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-xs font-medium aura-subcard border border-[var(--aura-border)]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  style={{
                    transform: isListening ? `scale(${1 + voiceStatusLevel * 0.55})` : undefined,
                  }}
                  className={`w-2.5 h-2.5 rounded-full shrink-0 transition-transform duration-75 ${
                    isListening
                      ? "bg-rose-500"
                      : isTranscribing
                      ? "bg-amber-400 animate-pulse"
                      : "bg-[#4f7cff] animate-pulse"
                  }`}
                />
                <span className="truncate aura-text">
                  {isListening
                    ? `أستمع إليك (${resolveVoiceRecognitionLang(selectedLanguage)})... عند التوقف سأرسل تلقائياً`
                    : isTranscribing
                    ? "جاري تحليل صوتك..."
                    : "جاري التحدث..."}
                </span>
              </div>
              {isListening && (
                <button
                  type="button"
                  onClick={() => stopAudioRecorder(true)}
                  className="text-rose-500 font-semibold shrink-0 hover:opacity-80"
                >
                  إرسال الآن
                </button>
              )}
              {isSpeaking && !isListening && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setIsSpeaking(false);
                  }}
                  className="text-[#4f7cff] font-semibold shrink-0 hover:opacity-80"
                >
                  إيقاف الصوت
                </button>
              )}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            style={{
              backgroundColor: "var(--aura-bg)",
              borderColor: "var(--aura-border)",
              borderRadius: "24px",
              padding: "12px 16px",
              width: "100%",
            }}
            className="border shadow-sm transition-colors duration-200 flex flex-col"
          >
            {/* Image Preview: ONLY 64px x 64px square thumbnail (border-radius: 12px) at top-right with tiny dark X in top-left corner */}
            {pendingAttachment && (
              <div dir="ltr" className="flex justify-end mb-2.5">
                <div className="relative w-16 h-16 shrink-0">
                  {pendingAttachment.type === "image" ? (
                    <img
                      src={pendingAttachment.dataUrl}
                      alt={pendingAttachment.name}
                      style={{ borderRadius: "12px" }}
                      className="w-16 h-16 object-cover border border-[var(--aura-border)]"
                    />
                  ) : (
                    <div
                      style={{ borderRadius: "12px" }}
                      className="w-16 h-16 border border-[var(--aura-border)] aura-subcard flex items-center justify-center"
                    >
                      <FileText className="w-6 h-6 aura-accent-text" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    aria-label="إزالة الصورة المرفقة"
                    className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-neutral-900 text-white border border-white/25 flex items-center justify-center hover:bg-black transition-colors shadow-sm"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {/* Full-width, borderless textarea aligned right */}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(input);
                }
              }}
              onPaste={(e) => {
                if (e.clipboardData.files && e.clipboardData.files.length > 0) {
                  const file = e.clipboardData.files[0];
                  if (file.type.startsWith("image/") || file.type === "application/pdf") {
                    e.preventDefault();
                    processFile(file);
                  }
                }
              }}
              rows={1}
              dir={t.isRtl ? "rtl" : "ltr"}
              placeholder={t.chat.placeholder}
              style={{ color: "var(--aura-text)" }}
              className={`w-full min-h-[40px] bg-transparent border-0 outline-none focus:outline-none focus:ring-0 resize-none text-[16px] leading-[1.65] tracking-normal placeholder:text-[var(--aura-text-muted)] ${
                t.isRtl ? "text-right" : "text-left"
              } max-h-[200px] overflow-y-auto`}
            />

            {/* Bottom Action Row: Left = Send (#4f7cff, 36x36, ↑) + Camera + Mic | Right = Add */}
            <div dir="ltr" className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={(!input.trim() && !pendingAttachment) || isSending}
                  aria-label="إرسال"
                  style={{ backgroundColor: "#4f7cff" }}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white transition-all hover:brightness-110 active:scale-95 disabled:opacity-40 shrink-0 shadow-sm"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  aria-label="إرفاق صورة"
                  title="إرفاق صورة"
                  className="w-8 h-8 rounded-full border-0 bg-transparent flex items-center justify-center aura-text-muted hover:opacity-80 transition-opacity shrink-0"
                >
                  <Camera className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => void startVoiceCapture()}
                  aria-label={isListening ? t.chat.stopMic : t.chat.tapToTalk}
                  title={isListening ? t.chat.stopMic : t.chat.tapToTalk}
                  className={`w-8 h-8 rounded-full border-0 flex items-center justify-center transition-all shrink-0 ${
                    isListening
                      ? "bg-rose-500/15 text-rose-500 animate-pulse"
                      : "bg-transparent aura-text-muted hover:opacity-80"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="إضافة مرفق"
                  title="إضافة مرفق"
                  className="w-8 h-8 rounded-full border-0 bg-transparent flex items-center justify-center aura-text-muted hover:opacity-80 transition-opacity shrink-0"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Fullscreen Zoomable Image Lightbox (Portal above all headers/navbars) */}
      {lightboxImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.isRtl ? "عرض الصورة بالحجم الكامل" : "Full screen image viewer"}
            style={{ zIndex: 9999 }}
            className="fixed inset-0 bg-black/95 backdrop-blur-md flex flex-col select-none"
            onClick={() => {
              if (lightboxDidMoveRef.current) {
                lightboxDidMoveRef.current = false;
                return;
              }
              closeLightbox(false);
            }}
          >
            {/* High-Contrast Top Bar with Back Arrow (←) and Large Close (✕) */}
            <div
              dir="ltr"
              onClick={(e) => e.stopPropagation()}
              style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
              className="relative z-10 flex items-center justify-between gap-2 px-3 sm:px-5 pb-3 text-white bg-black/80 border-b border-white/15 shrink-0 shadow-lg"
            >
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  aria-label={t.isRtl ? "رجوع" : "Back"}
                  onClick={() => closeLightbox(false)}
                  className="min-w-[44px] min-h-[44px] rounded-full bg-white text-zinc-950 hover:bg-zinc-200 active:scale-95 flex items-center justify-center shadow-md transition-all shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
                </button>
                <p className="text-xs sm:text-sm font-medium truncate max-w-[120px] sm:max-w-[260px]">
                  {lightboxImage.alt}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => adjustLightboxZoom(-0.5)}
                  disabled={lightboxZoom <= 1}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center transition-colors"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="hidden xs:inline text-xs font-mono tabular-nums min-w-[42px] text-center">
                  {Math.round(lightboxZoom * 100)}%
                </span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => adjustLightboxZoom(0.5)}
                  disabled={lightboxZoom >= 4}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center transition-colors"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                {lightboxZoom > 1 && (
                  <button
                    type="button"
                    aria-label="Reset zoom"
                    onClick={resetLightboxZoom}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <a
                  href={lightboxImage.src}
                  download={lightboxImage.downloadName || "image.png"}
                  aria-label={t.isRtl ? "تحميل الصورة" : "Download image"}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  aria-label={t.isRtl ? "إغلاق" : "Close"}
                  onClick={() => closeLightbox(false)}
                  className="min-w-[44px] min-h-[44px] rounded-full bg-rose-600 text-white hover:bg-rose-500 active:scale-95 flex items-center justify-center shadow-md transition-all shrink-0"
                >
                  <X className="w-6 h-6" strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* Interactive Touch/Wheel Zoom Stage (tapping empty area closes immediately) */}
            <div
              className="flex-1 min-h-0 flex items-center justify-center overflow-hidden touch-none p-3 sm:p-6 cursor-pointer"
              onWheel={(e) => {
                e.preventDefault();
                adjustLightboxZoom(e.deltaY < 0 ? 0.35 : -0.35);
              }}
              onTouchStart={(e) => {
                lightboxDidMoveRef.current = false;
                if (e.touches.length === 2) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  lightboxPinchRef.current = {
                    dist: Math.hypot(dx, dy),
                    startZoom: lightboxZoom,
                  };
                  lightboxDragRef.current = null;
                  lightboxDidMoveRef.current = true;
                } else if (e.touches.length === 1 && lightboxZoom > 1) {
                  lightboxDragRef.current = {
                    startX: e.touches[0].clientX,
                    startY: e.touches[0].clientY,
                    origX: lightboxPan.x,
                    origY: lightboxPan.y,
                  };
                }
              }}
              onTouchMove={(e) => {
                if (e.touches.length === 2 && lightboxPinchRef.current) {
                  lightboxDidMoveRef.current = true;
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  const newDist = Math.hypot(dx, dy);
                  if (lightboxPinchRef.current.dist > 0) {
                    const ratio = newDist / lightboxPinchRef.current.dist;
                    const next = Math.min(
                      4,
                      Math.max(1, lightboxPinchRef.current.startZoom * ratio)
                    );
                    setLightboxZoom(next);
                    if (next <= 1.02) setLightboxPan({ x: 0, y: 0 });
                  }
                } else if (
                  e.touches.length === 1 &&
                  lightboxDragRef.current &&
                  lightboxZoom > 1
                ) {
                  const dx = e.touches[0].clientX - lightboxDragRef.current.startX;
                  const dy = e.touches[0].clientY - lightboxDragRef.current.startY;
                  if (Math.hypot(dx, dy) > 4) {
                    lightboxDidMoveRef.current = true;
                  }
                  setLightboxPan({
                    x: lightboxDragRef.current.origX + dx,
                    y: lightboxDragRef.current.origY + dy,
                  });
                }
              }}
              onTouchEnd={() => {
                lightboxPinchRef.current = null;
                lightboxDragRef.current = null;
              }}
              onMouseDown={(e) => {
                lightboxDidMoveRef.current = false;
                if (lightboxZoom <= 1) return;
                lightboxDragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: lightboxPan.x,
                  origY: lightboxPan.y,
                };
              }}
              onMouseMove={(e) => {
                if (!lightboxDragRef.current || lightboxZoom <= 1) return;
                const dx = e.clientX - lightboxDragRef.current.startX;
                const dy = e.clientY - lightboxDragRef.current.startY;
                if (Math.hypot(dx, dy) > 4) {
                  lightboxDidMoveRef.current = true;
                }
                setLightboxPan({
                  x: lightboxDragRef.current.origX + dx,
                  y: lightboxDragRef.current.origY + dy,
                });
              }}
              onMouseUp={() => {
                lightboxDragRef.current = null;
              }}
              onMouseLeave={() => {
                lightboxDragRef.current = null;
              }}
            >
              <img
                src={lightboxImage.src}
                alt={lightboxImage.alt}
                draggable={false}
                onClick={(e) => {
                  e.stopPropagation();
                  const now = Date.now();
                  if (now - lastLightboxTapRef.current < 280) {
                    lastLightboxTapRef.current = 0;
                    if (lightboxZoom > 1) {
                      resetLightboxZoom();
                    } else {
                      setLightboxZoom(2.5);
                    }
                    return;
                  }
                  lastLightboxTapRef.current = now;
                }}
                style={{
                  transform: `translate3d(${lightboxPan.x}px, ${lightboxPan.y}px, 0) scale(${lightboxZoom})`,
                  cursor: lightboxZoom > 1 ? "grab" : "zoom-in",
                }}
                className="max-w-full max-h-full object-contain rounded-lg transition-transform duration-100 ease-out"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const base64 = result.split(",")[1] || "";
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function optimizeDocumentImage(
  dataUrl: string
): Promise<{ dataUrl: string; mimeType: string; size: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 3200;
      let { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) {
        resolve(null);
        return;
      }
      if (w > maxDim || h > maxDim) {
        const scale = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      const outUrl = canvas.toDataURL("image/jpeg", 0.96);
      const base64Len = (outUrl.split(",")[1] || "").length;
      resolve({
        dataUrl: outUrl,
        mimeType: "image/jpeg",
        size: Math.round((base64Len * 3) / 4),
      });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
