import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Camera,
  Download,
  ExternalLink,
  FileText,
  Mic,
  MicOff,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import {
  containsRtlScript,
  detectScriptLanguageMeta,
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
import { speakText, stopSpeaking, unlockAudioContext } from "../utils/voice";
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

function getDomainLabel(url: string, title?: string): string {
  if (title && title.trim()) {
    const t = title.trim();
    return t.length > 36 ? `${t.slice(0, 34)}…` : t;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const VOICE_ARTICULATION_STYLE =
  "deep, warm, rich, charismatic masculine voice with authentic native dialect rhythm, crystal-clear pronunciation of every letter and syllable (exact Arabic makharij), and natural expressive pauses";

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

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const shouldSnapToBottomRef = useRef<boolean>(true);
  const hasHydratedIdbRef = useRef<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const vadTimerRef = useRef<number | null>(null);
  const vadAudioCtxRef = useRef<AudioContext | null>(null);
  const hasSpokenRef = useRef<boolean>(false);
  const manualStopRef = useRef<boolean>(false);
  const [voiceStatusLevel, setVoiceStatusLevel] = useState(0);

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
    loadFullChatHistory().then((full) => {
      if (cancelled) return;
      hasHydratedIdbRef.current = true;
      if (full && full.length > 0) {
        const cleaned = full
          .filter((m) => m.id !== "welcome-1")
          .map((m) => (m.role === "assistant" ? { ...m, text: cleanText(m.text) } : m));
        shouldSnapToBottomRef.current = true;
        setMessages((prev) => (cleaned.length >= prev.length ? cleaned : prev));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Save unlimited conversation history durably (IndexedDB + localStorage)
  useEffect(() => {
    if (!hasHydratedIdbRef.current && messages.length === 0) {
      return;
    }
    saveChatHistory(messages);
  }, [messages]);

  // Snap immediately to the latest message when opening/returning (zero scrolling needed)
  useLayoutEffect(() => {
    const feed = feedContainerRef.current;
    if (!feed) return;
    if (shouldSnapToBottomRef.current) {
      feed.scrollTop = feed.scrollHeight;
      shouldSnapToBottomRef.current = false;
    }
  }, [messages]);

  // Smoothly keep feed at bottom only while actively sending/receiving new messages
  useEffect(() => {
    const feed = feedContainerRef.current;
    if (!feed || !isSending) return;
    feed.scrollTo({ top: feed.scrollHeight, behavior: "smooth" });
  }, [messages, isSending]);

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
      const dataUrl = String(reader.result || "");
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
        size: file.size,
        mimeType: file.type || (isPdf ? "application/pdf" : "image/jpeg"),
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
    if (isVoiceInput) {
      unlockAudioContext();
    }
    const effectiveAttachment =
      attachmentOverride !== undefined ? attachmentOverride : pendingAttachment;
    const trimmed = textToSend.trim();
    if ((!trimmed && !effectiveAttachment) || isSending) return;

    setErrorMsg(null);
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const promptText =
      trimmed ||
      (effectiveAttachment
        ? effectiveAttachment.type === "image"
          ? "حلل لي هذه الصورة واشرح ما فيها بدقة."
          : "حلل هذا المستند واشرح محتواه بالتفصيل."
        : "");

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: promptText,
      attachment: effectiveAttachment || undefined,
      isRtl: containsRtlScript(promptText) || t.isRtl,
      timestamp: nowLabel,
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
    };

    const recentForApi = [...messages, userMsg].slice(-12);
    const historyForApi = recentForApi.map((m, idx) => ({
      role: m.role,
      text: idx === recentForApi.length - 1 ? m.text : m.text.slice(0, 700),
    }));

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

      if (targetImageForEdit && trimmed) {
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

      streamedReply = await streamSsePost(
        "/api/chat",
        {
          messages: historyForApi,
          language: selectedLanguage,
          isVoiceInput,
          attachment: effectiveAttachment
            ? {
                type: effectiveAttachment.type,
                mimeType: effectiveAttachment.mimeType,
                base64Data: effectiveAttachment.base64Data,
                name: effectiveAttachment.name,
                extractedText: effectiveAttachment.extractedText,
              }
            : undefined,
        },
        {
          timeoutMs: 60000,
          onToken: (fullText) => {
            const sanitizedFull = cleanText(fullText);
            const meta = inferLanguageMeta(sanitizedFull, selectedLanguage);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      text: sanitizedFull,
                      detectedLanguage: meta.detectedLanguage,
                      languageCode: meta.languageCode,
                      isRtl: meta.isRtl,
                    }
                  : m
              )
            );
          },
          onSources: (sources) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, sources } : m
              )
            );
          },
        }
      );

      const finalMeta = inferLanguageMeta(streamedReply, selectedLanguage);
      if (isVoiceInput && streamedReply.trim()) {
        speakText(streamedReply, {
          languageCode: finalMeta.languageCode,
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
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const startVoiceCapture = async () => {
    unlockAudioContext();
    if (isListening) {
      stopAudioRecorder(true);
      return;
    }

    await startAudioRecorderCapture();
  };

  const startAudioRecorderCapture = async () => {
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

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const preferredMime = pickSupportedAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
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

        const shouldTranscribe = manualStopRef.current || hasSpokenRef.current;
        const blob = new Blob(audioChunksRef.current, { type: effectiveMimeType });
        audioChunksRef.current = [];
        if (!shouldTranscribe || blob.size < 300) return;

        setIsTranscribing(true);
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 60000);
        try {
          const base64 = await blobToBase64(blob);
          const res = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: effectiveMimeType,
            }),
            signal: controller.signal,
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Transcription failed.");
          const transcript = String(data.transcript || "").trim();
          if (transcript) {
            await sendMessage(transcript, undefined, true);
          } else {
            setErrorMsg("لم أتمكن من سماع صوت واضح. حاول التحدث بصوت أعلى أو أقرب للميكروفون.");
          }
        } catch (err) {
          setErrorMsg(
            err instanceof Error && err.name === "AbortError"
              ? "TimeoutError: Voice transcription exceeded 60 seconds."
              : err instanceof Error
              ? err.message
              : "Voice transcription failed."
          );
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

            // 1. User finished speaking -> wait 0.95s silence then auto-stop & send quickly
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
          className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
        >
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            const isWaitingFirstToken = !isUser && isSending && !msg.text;

            const isImageAttachment = msg.attachment?.type === "image";

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? "items-end" : "items-start"} animate-aura-enter gap-1.5`}
              >
                {/* Clean direct image display (NO blue frame/padding around user images) */}
                {isImageAttachment && msg.attachment && (
                  <div className="flex flex-col items-start gap-1.5 max-w-[82%] sm:max-w-[65%]">
                    <img
                      src={msg.attachment.dataUrl}
                      alt={msg.attachment.name || "image"}
                      className="max-h-80 w-auto max-w-full rounded-2xl object-contain shadow-sm"
                    />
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

                {/* Message bubble (rendered when there is text, waiting state, or non-image doc attachment) */}
                {(isWaitingFirstToken || msg.text || (msg.attachment && !isImageAttachment)) && (
                  <div
                    dir={msg.isRtl ? "rtl" : "ltr"}
                    style={{
                      backgroundColor: isUser ? "var(--aura-accent)" : "var(--aura-bg)",
                      color: isUser ? "var(--aura-accent-fg)" : "var(--aura-text)",
                      borderColor: isUser ? "transparent" : "var(--aura-border)",
                    }}
                    className="max-w-[90%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed border shadow-sm transition-colors duration-200"
                  >
                    {msg.attachment && !isImageAttachment && (
                      <div className="mb-2.5 p-3 rounded-2xl bg-black/20 border border-current/15 flex items-center gap-2.5 text-xs">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{msg.attachment.name}</p>
                        </div>
                      </div>
                    )}

                    {isWaitingFirstToken ? (
                      <TypingIndicator label={t.chat.replying} />
                    ) : (
                      <p className="whitespace-pre-wrap">
                        {isUser ? msg.text : cleanText(msg.text)}
                      </p>
                    )}
                  </div>
                )}

                {!isUser && msg.sources && msg.sources.length > 0 && (
                  <div
                    dir={msg.isRtl ? "rtl" : "ltr"}
                    className="flex flex-wrap items-center gap-1.5 max-w-[90%] sm:max-w-[80%] pt-0.5"
                  >
                    <span className="text-[11px] font-medium aura-text-muted px-1">
                      {msg.isRtl ? "المصادر:" : "Sources:"}
                    </span>
                    {msg.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          backgroundColor: "var(--aura-bg)",
                          borderColor: "var(--aura-border)",
                          color: "var(--aura-text)",
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-medium hover:opacity-80 transition-opacity max-w-[220px]"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                        <span className="truncate">{getDomainLabel(src.url, src.title)}</span>
                      </a>
                    ))}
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
          {(isListening || isTranscribing || isSpeaking) && (
            <div
              dir="rtl"
              className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-full text-xs font-medium aura-subcard border border-[var(--aura-border)]"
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
                    ? "أستمع إليك... عند التوقف عن الكلام سأرسل تلقائياً"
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
              dir="rtl"
              placeholder="بإمكانك السؤال عن أي موضوع"
              style={{ color: "var(--aura-text)" }}
              className="w-full min-h-[40px] bg-transparent border-0 outline-none focus:outline-none focus:ring-0 resize-none text-[15px] leading-relaxed placeholder:text-[var(--aura-text-muted)] text-right max-h-[200px] overflow-y-auto"
            />

            {/* Bottom Action Row: Left = Send (#4f7cff, 36x36, ↑) + Camera + Mic | Right = + */}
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
                  onClick={startVoiceCapture}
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
          </form>
        </div>
      </section>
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
