interface CachedRawAudio {
  buffer: ArrayBuffer;
  mimeType: string;
  objectUrl: string;
  extraChunks?: Array<{ buffer: ArrayBuffer; objectUrl: string }>;
}

let activeAudio: HTMLAudioElement | null = null;
let sharedAudioEl: HTMLAudioElement | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeFetchController: AbortController | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesPreloaded = false;
let playbackSequence = 0;

// Web Audio API + shared HTML5 Audio singleton unlocked synchronously on user gesture
let audioCtx: AudioContext | null = null;
let audioUnlockListenersAttached = false;
let audioCtxUnlocked = false;
let htmlAudioUnlocked = false;

const SILENT_WAV_DATA_URL =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

const MAX_CACHE_ENTRIES = 350;

// Raw audio bytes + pre-decoded AudioBuffers stored in memory for instant 0ms playback
const ttsRawCache = new Map<string, CachedRawAudio>();
const ttsBufferCache = new Map<string, AudioBuffer>();
const inFlightTts = new Map<string, Promise<CachedRawAudio | null>>();

export interface TtsPreloadItem {
  text: string;
  languageCode: string;
  style?: string;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = win.AudioContext || win.webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
    }
  }
  return audioCtx;
}

function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = "auto";
    sharedAudioEl.setAttribute("playsinline", "true");
  }
  return sharedAudioEl;
}

/**
 * Unlocks mobile Safari / Chrome Android AudioContext AND shared HTML5 Audio element
 * synchronously inside the very first user tap / click gesture.
 */
export function unlockAudioContext(skipHtmlAudioSilentPrime = false): void {
  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {
        // ignore resume errors before interaction
      });
    }

    if (!audioCtxUnlocked) {
      try {
        const silentBuffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silentBuffer;
        src.connect(ctx.destination);
        src.start(0);
        audioCtxUnlocked = ctx.state === "running";
      } catch {
        // ignore until next gesture
      }
    }
  }

  if (!skipHtmlAudioSilentPrime && !htmlAudioUnlocked) {
    const el = getSharedAudioElement();
    if (el) {
      try {
        el.muted = true;
        el.src = SILENT_WAV_DATA_URL;
        const p = el.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            el.pause();
            el.muted = false;
            htmlAudioUnlocked = true;
          }).catch(() => {
            el.muted = false;
          });
        } else {
          el.muted = false;
          htmlAudioUnlocked = true;
        }
      } catch {
        el.muted = false;
      }
    }
  }
}

/**
 * Primes browser window.speechSynthesis inside a user gesture for instant async playback on mobile Chrome/Safari.
 */
export function unlockSpeechSynthesis(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    refreshVoices();
    const u = new SpeechSynthesisUtterance("");
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore speechSynthesis restrictions
  }
}

function attachFirstTapUnlockListeners(): void {
  if (typeof window === "undefined" || audioUnlockListenersAttached) return;
  audioUnlockListenersAttached = true;

  const onFirstGesture = () => {
    unlockAudioContext(false);
    if (audioCtxUnlocked && htmlAudioUnlocked) {
      window.removeEventListener("pointerdown", onFirstGesture, true);
      window.removeEventListener("touchstart", onFirstGesture, true);
      window.removeEventListener("mousedown", onFirstGesture, true);
      window.removeEventListener("keydown", onFirstGesture, true);
    }
  };

  window.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true });
  window.addEventListener("touchstart", onFirstGesture, { capture: true, passive: true });
  window.addEventListener("mousedown", onFirstGesture, { capture: true, passive: true });
  window.addEventListener("keydown", onFirstGesture, { capture: true, passive: true });
}

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }
  try {
    const synth = window.speechSynthesis;
    if (!synth || typeof synth.getVoices !== "function") return cachedVoices;
    const voices = synth.getVoices();
    if (Array.isArray(voices) && voices.length > 0) {
      cachedVoices = voices;
    }
  } catch {
    // ignore speechSynthesis access errors in sandboxed iframes
  }
  return cachedVoices;
}

/**
 * Preloads SpeechSynthesis voices and attaches first-tap AudioContext/Audio unlock listeners.
 */
export function preloadVoices(): void {
  if (typeof window === "undefined") return;
  try {
    attachFirstTapUnlockListeners();

    if (!("speechSynthesis" in window) || voicesPreloaded) return;
    voicesPreloaded = true;

    refreshVoices();
    const synth = window.speechSynthesis;
    if (synth && typeof synth.addEventListener === "function") {
      synth.addEventListener("voiceschanged", () => {
        refreshVoices();
      });
    } else if (synth && "onvoiceschanged" in synth) {
      synth.onvoiceschanged = () => {
        refreshVoices();
      };
    }
  } catch {
    // ignore WebView speechSynthesis initialization errors
  }
}

if (typeof window !== "undefined") {
  preloadVoices();
}

export function stopSpeaking(): void {
  playbackSequence += 1;

  if (activeFetchController) {
    activeFetchController.abort();
    activeFetchController = null;
  }

  if (activeSourceNode) {
    try {
      activeSourceNode.onended = null;
      activeSourceNode.stop();
      activeSourceNode.disconnect();
    } catch {
      // ignore if already stopped
    }
    activeSourceNode = null;
  }

  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
  }
}

function resolveLanguageCode(text: string, hintedCode?: string): string {
  if (/[ٹڈڑںےھ]/.test(text)) return "ur-PK";
  if (/[پچژگ]/.test(text)) return "fa-IR";
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text)) {
    if (hintedCode && /^(ar|ur|fa|ps|ku)/i.test(hintedCode)) {
      return hintedCode;
    }
    return "ar-SA";
  }
  if (/[\u0590-\u05FF]/.test(text)) return "he-IL";
  if (/[\u3040-\u30FF]/.test(text)) return "ja-JP";
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(text)) return "ko-KR";
  if (/[\u4E00-\u9FFF]/.test(text)) return hintedCode?.startsWith("zh") ? hintedCode : "zh-CN";
  if (/[\u0400-\u04FF]/.test(text)) {
    if (/[іїєґ]/i.test(text)) return "uk-UA";
    return hintedCode && /^(ru|uk|bg|sr|kk|ky|mn|mk)/i.test(hintedCode)
      ? hintedCode
      : "ru-RU";
  }
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (/[\u0980-\u09FF]/.test(text)) return "bn-BD";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0E00-\u0E7F]/.test(text)) return "th-TH";
  if (/[\u0370-\u03FF]/.test(text)) return "el-GR";
  if (/[\u10A0-\u10FF]/.test(text)) return "ka-GE";
  if (/[\u0530-\u058F]/.test(text)) return "hy-AM";
  if (/[\u1200-\u137F]/.test(text)) return "am-ET";
  return hintedCode || "en-US";
}

function makeCacheKey(text: string, langCode: string, style?: string): string {
  return `${langCode}::${style || ""}::${text.trim()}`;
}

function sanitizeSpeechText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_#>|~]+/g, " ")
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function storeRawCache(
  key: string,
  buffer: ArrayBuffer,
  mimeType: string,
  extraBuffers?: ArrayBuffer[]
): CachedRawAudio {
  const existing = ttsRawCache.get(key);
  if (existing) return existing;

  if (ttsRawCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsRawCache.keys().next().value;
    if (oldestKey) {
      const oldestVal = ttsRawCache.get(oldestKey);
      if (oldestVal?.objectUrl) {
        URL.revokeObjectURL(oldestVal.objectUrl);
      }
      if (oldestVal?.extraChunks) {
        oldestVal.extraChunks.forEach((c) => URL.revokeObjectURL(c.objectUrl));
      }
      ttsRawCache.delete(oldestKey);
    }
  }

  const blob = new Blob([buffer], { type: mimeType });
  const extraChunks = extraBuffers?.map((buf) => ({
    buffer: buf,
    objectUrl: URL.createObjectURL(new Blob([buf], { type: mimeType })),
  }));
  const entry: CachedRawAudio = {
    buffer,
    mimeType,
    objectUrl: URL.createObjectURL(blob),
    extraChunks,
  };
  ttsRawCache.set(key, entry);
  return entry;
}

function setBoundedBufferCache(key: string, value: AudioBuffer): void {
  if (ttsBufferCache.size >= MAX_CACHE_ENTRIES && !ttsBufferCache.has(key)) {
    const oldest = ttsBufferCache.keys().next().value;
    if (oldest) ttsBufferCache.delete(oldest);
  }
  ttsBufferCache.set(key, value);
}

async function decodeAndCacheBuffer(
  cacheKey: string,
  rawBuffer: ArrayBuffer
): Promise<AudioBuffer | null> {
  const existing = ttsBufferCache.get(cacheKey);
  if (existing) return existing;

  const ctx = getAudioContext();
  if (!ctx) return null;

  try {
    const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
    setBoundedBufferCache(cacheKey, decoded);
    return decoded;
  } catch {
    return null;
  }
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  targetLangCode: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const targetLower = targetLangCode.toLowerCase();
  const baseLang = targetLower.split("-")[0];

  const matching = voices.filter((v) => {
    const vLang = (v.lang || "").toLowerCase().replace("_", "-");
    return vLang === targetLower || vLang === baseLang || vLang.startsWith(`${baseLang}-`);
  });

  if (!matching.length) return null;

  const scored = matching
    .map((voice) => {
      const vLang = (voice.lang || "").toLowerCase().replace("_", "-");
      const vName = (voice.name || "").toLowerCase();
      let score = 0;
      if (vLang === targetLower) score += 50;
      if (baseLang === "ar" && (vLang === "ar-sa" || vLang === "ar-eg" || vLang === "ar-dz")) {
        score += 20;
      }
      if (vName.includes("google") || vName.includes("natural") || vName.includes("neural")) {
        score += 15;
      }
      if (voice.localService) score += 5;
      return { voice, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.voice ?? null;
}

function normalizeLocaleTag(code: string): string {
  return (code || "").trim().toLowerCase().replace(/_/g, "-");
}

function normalizeSpokenLangCode(langCode: string, matchedVoice: SpeechSynthesisVoice | null): string {
  if (matchedVoice?.lang) {
    return matchedVoice.lang.replace(/_/g, "-");
  }
  const norm = normalizeLocaleTag(langCode);
  if (norm === "ar-dz" || norm === "ar-ma" || norm === "ar-tn" || norm === "ar-lb" || norm === "ar-iq") {
    return "ar-SA";
  }
  return langCode || "en-US";
}

/**
 * Synchronously invokes browser SpeechSynthesis inside the click handler,
 * binding the exact matching voice & BCP-47 language code ('fr-FR', 'ar-SA'/'ar-DZ', 'en-US').
 */
function startNativeSpeechSync(
  text: string,
  langCode: string,
  voice: SpeechSynthesisVoice | null,
  seqId: number,
  callbacks?: {
    onFinished?: (actuallySpoke: boolean) => void;
  }
): { didInvoke: boolean; getStarted: () => boolean } {
  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window) ||
    seqId !== playbackSequence
  ) {
    return { didInvoke: false, getStarted: () => false };
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const resolvedUtteranceLang = normalizeSpokenLangCode(langCode, voice);
  // Always force exact BCP-47 language code ('fr-FR', 'ar-SA'/'ar-DZ', 'en-US')
  utterance.lang = resolvedUtteranceLang;
  if (voice) {
    utterance.voice = voice;
  }
  utterance.rate = resolvedUtteranceLang.toLowerCase().startsWith("ar") ? 0.95 : 1;
  utterance.pitch = 1.02;

  let settled = false;
  let started = false;
  const startedAt = Date.now();
  const guardMs = Math.min(30000, Math.max(4000, text.length * 140));
  let timer = 0;

  const finish = (ok: boolean) => {
    if (!settled) {
      settled = true;
      window.clearTimeout(timer);
      callbacks?.onFinished?.(ok);
    }
  };

  timer = window.setTimeout(() => finish(started), guardMs);

  utterance.onstart = () => {
    started = true;
  };
  utterance.onend = () => {
    const elapsed = Date.now() - startedAt;
    // On some Android devices missing a language pack, onend fires immediately without audio
    finish(started || elapsed >= 65);
  };
  utterance.onerror = () => {
    finish(false);
  };

  try {
    window.speechSynthesis.speak(utterance);
    return { didInvoke: true, getStarted: () => started };
  } catch {
    finish(false);
    return { didInvoke: false, getStarted: () => false };
  }
}

/**
 * Fetches TTS audio with automatic retries:
 * 1) /api/tts (Gemini TTS, 2 attempts)
 * 2) /api/tts-stream (Gemini Streaming PCM -> WAV fallback)
 * 3) /api/tts-fallback (Google Translate TTS MP3 stream fallback)
 */
async function fetchTtsWithRetries(
  cleanText: string,
  resolvedLang: string,
  style?: string,
  externalSignal?: AbortSignal
): Promise<CachedRawAudio | null> {
  const cacheKey = makeCacheKey(cleanText, resolvedLang, style);
  const existingRaw = ttsRawCache.get(cacheKey);
  if (existingRaw) return existingRaw;

  const existingInFlight = inFlightTts.get(cacheKey);
  if (existingInFlight) return existingInFlight;

  const job = (async (): Promise<CachedRawAudio | null> => {
    // 1. Primary unified TTS endpoint (handles Gemini TTS + 429 cooldown + fast multi-chunk cloud TTS internally)
    if (!externalSignal?.aborted) {
      const attemptCtrl = new AbortController();
      const onExternalAbort = () => attemptCtrl.abort();
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
      const timeoutId = window.setTimeout(() => attemptCtrl.abort(), 14000);

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            languageCode: resolvedLang,
            style,
          }),
          signal: attemptCtrl.signal,
        });

        if (res.ok) {
          const data = (await res.json()) as {
            audioBase64?: string;
            audioChunksBase64?: string[];
            mimeType?: string;
          };
          const mimeType = data.mimeType || "audio/wav";
          if (Array.isArray(data.audioChunksBase64) && data.audioChunksBase64.length > 0) {
            const allBuffers = data.audioChunksBase64.map((b64) => base64ToArrayBuffer(b64));
            const [first, ...rest] = allBuffers;
            const entry = storeRawCache(cacheKey, first, mimeType, rest);
            if (!rest.length) {
              void decodeAndCacheBuffer(cacheKey, first);
            }
            return entry;
          }
          if (data.audioBase64) {
            const rawBuf = base64ToArrayBuffer(data.audioBase64);
            const entry = storeRawCache(cacheKey, rawBuf, mimeType);
            void decodeAndCacheBuffer(cacheKey, rawBuf);
            return entry;
          }
        }
      } catch {
        // fall through to streaming / direct fallback
      } finally {
        window.clearTimeout(timeoutId);
        externalSignal?.removeEventListener("abort", onExternalAbort);
      }
    }

    // 2. Gemini Streaming PCM -> WAV fallback
    if (!externalSignal?.aborted) {
      const streamCtrl = new AbortController();
      const onExternalAbort = () => streamCtrl.abort();
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
      const timeoutId = window.setTimeout(() => streamCtrl.abort(), 14000);

      try {
        const res = await fetch("/api/tts-stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            languageCode: resolvedLang,
            style,
          }),
          signal: streamCtrl.signal,
        });

        if (res.ok) {
          const rawBuf = await res.arrayBuffer();
          if (rawBuf.byteLength > 44) {
            const entry = storeRawCache(cacheKey, rawBuf, "audio/wav");
            void decodeAndCacheBuffer(cacheKey, rawBuf);
            return entry;
          }
        }
      } catch {
        // fall through to lightweight online TTS fallback
      } finally {
        window.clearTimeout(timeoutId);
        externalSignal?.removeEventListener("abort", onExternalAbort);
      }
    }

    // 3. Lightweight Online TTS Fallback (Google Translate TTS MP3 stream)
    if (!externalSignal?.aborted) {
      const fbCtrl = new AbortController();
      const onExternalAbort = () => fbCtrl.abort();
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
      const timeoutId = window.setTimeout(() => fbCtrl.abort(), 10000);

      try {
        const res = await fetch("/api/tts-fallback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            languageCode: resolvedLang,
          }),
          signal: fbCtrl.signal,
        });

        if (res.ok) {
          const rawBuf = await res.arrayBuffer();
          if (rawBuf.byteLength > 200) {
            const entry = storeRawCache(cacheKey, rawBuf, "audio/mpeg");
            void decodeAndCacheBuffer(cacheKey, rawBuf);
            return entry;
          }
        }
      } catch {
        // handled below
      } finally {
        window.clearTimeout(timeoutId);
        externalSignal?.removeEventListener("abort", onExternalAbort);
      }
    }

    return null;
  })().finally(() => {
    inFlightTts.delete(cacheKey);
  });

  inFlightTts.set(cacheKey, job);
  return job;
}

/**
 * Starts AudioBuffer playback synchronously (never awaits resume before start(0) inside user gesture).
 */
function playAudioBufferSync(
  buffer: AudioBuffer,
  seqId: number,
  onEnded?: () => void
): boolean {
  const ctx = getAudioContext();
  if (!ctx || seqId !== playbackSequence) return false;

  try {
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    activeSourceNode = source;
    source.onended = () => {
      if (activeSourceNode === source) activeSourceNode = null;
      onEnded?.();
    };
    source.start(0);
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays raw audio via the pre-unlocked shared HTML5 Audio element.
 */
function playViaSharedHtmlAudio(
  srcUrl: string,
  seqId: number,
  onEnded?: (ok: boolean) => void
): void {
  if (seqId !== playbackSequence) {
    onEnded?.(true);
    return;
  }

  const audio = getSharedAudioElement() || new Audio();
  audio.muted = false;
  audio.src = srcUrl;
  activeAudio = audio;

  let finished = false;
  const cleanup = (ok: boolean) => {
    if (finished) return;
    finished = true;
    if (activeAudio === audio) {
      audio.onended = null;
      audio.onerror = null;
      activeAudio = null;
    }
    onEnded?.(ok);
  };

  audio.onended = () => cleanup(true);
  audio.onerror = () => cleanup(false);

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(() => cleanup(false));
  }
}

/**
 * Plays a gentle 2-note chime via AudioContext only if offline and all speech engines fail.
 */
function playSoftChime(): Promise<void> {
  return new Promise((resolve) => {
    const ctx = getAudioContext();
    if (!ctx) {
      resolve();
      return;
    }
    try {
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.001, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.17);
      });
      window.setTimeout(resolve, 260);
    } catch {
      resolve();
    }
  });
}

async function fetchAndPlayNetworkTts(
  cleanText: string,
  resolvedLang: string,
  style: string | undefined,
  seqId: number
): Promise<boolean> {
  const controller = new AbortController();
  activeFetchController = controller;

  const entry = await fetchTtsWithRetries(
    cleanText,
    resolvedLang,
    style,
    controller.signal
  );

  if (activeFetchController === controller) {
    activeFetchController = null;
  }

  if (seqId !== playbackSequence) return true;

  if (entry) {
    const cacheKey = makeCacheKey(cleanText, resolvedLang, style);
    const allChunks: Array<{ buffer: ArrayBuffer; objectUrl: string; cacheKey?: string }> = [
      { buffer: entry.buffer, objectUrl: entry.objectUrl, cacheKey },
      ...(entry.extraChunks || []),
    ];

    let playedAny = false;
    let nextDecodedPromise: Promise<AudioBuffer | null> | null = null;
    const decodeChunk = (c: { buffer: ArrayBuffer; cacheKey?: string }) =>
      c.cacheKey
        ? decodeAndCacheBuffer(c.cacheKey, c.buffer)
        : (async () => {
            const ctx = getAudioContext();
            if (!ctx) return null;
            try {
              return await ctx.decodeAudioData(c.buffer.slice(0));
            } catch {
              return null;
            }
          })();

    for (let i = 0; i < allChunks.length; i++) {
      if (seqId !== playbackSequence) return true;

      const chunk = allChunks[i];
      const decoded = await (nextDecodedPromise || decodeChunk(chunk));
      nextDecodedPromise =
        i + 1 < allChunks.length ? decodeChunk(allChunks[i + 1]) : null;

      if (seqId !== playbackSequence) return true;

      let chunkPlayed = false;
      if (decoded) {
        chunkPlayed = await new Promise<boolean>((resolve) => {
          const started = playAudioBufferSync(decoded, seqId, () => resolve(true));
          if (!started) resolve(false);
        });
      }

      if (!chunkPlayed && seqId === playbackSequence) {
        chunkPlayed = await new Promise<boolean>((resolve) => {
          playViaSharedHtmlAudio(chunk.objectUrl, seqId, resolve);
        });
      }

      if (chunkPlayed) {
        playedAny = true;
      } else {
        break;
      }
    }

    if (playedAny) return true;
  }

  // Last-resort direct streaming URL on the already-unlocked shared HTML5 Audio element
  if (seqId === playbackSequence) {
    const directUrl = `/api/tts-fallback?text=${encodeURIComponent(cleanText.slice(0, 195))}&languageCode=${encodeURIComponent(resolvedLang)}`;
    const directPlayed = await new Promise<boolean>((resolve) => {
      playViaSharedHtmlAudio(directUrl, seqId, resolve);
    });
    if (directPlayed) return true;
  }

  return false;
}

// Background preload queue with controlled concurrency so switching language caches all cards cleanly
const preloadQueue: TtsPreloadItem[] = [];
const queuedKeys = new Set<string>();
let activePreloadWorkers = 0;
const PRELOAD_CONCURRENCY = 3;

function pumpPreloadQueue(): void {
  while (activePreloadWorkers < PRELOAD_CONCURRENCY && preloadQueue.length > 0) {
    const item = preloadQueue.shift();
    if (!item) break;

    const cleanText = item.text.replace(/[*_`#]/g, "").trim();
    const resolvedLang = resolveLanguageCode(cleanText, item.languageCode);
    const cacheKey = makeCacheKey(cleanText, resolvedLang, item.style);
    queuedKeys.delete(cacheKey);

    if (!cleanText || ttsRawCache.has(cacheKey)) {
      continue;
    }

    activePreloadWorkers += 1;
    fetchTtsWithRetries(cleanText, resolvedLang, item.style)
      .catch(() => null)
      .finally(() => {
        activePreloadWorkers -= 1;
        pumpPreloadQueue();
      });
  }
}

/**
 * Preloads & caches Gemini TTS (plus Google Translate TTS fallback) audio in the background.
 */
export function preloadTtsBatch(items: TtsPreloadItem[]): void {
  if (typeof window === "undefined") return;

  for (const item of items) {
    const cleanText = item.text.replace(/[*_`#]/g, "").trim();
    if (!cleanText) continue;
    const resolvedLang = resolveLanguageCode(cleanText, item.languageCode);
    const cacheKey = makeCacheKey(cleanText, resolvedLang, item.style);

    if (ttsRawCache.has(cacheKey) || queuedKeys.has(cacheKey)) continue;
    queuedKeys.add(cacheKey);
    preloadQueue.push({
      text: cleanText,
      languageCode: resolvedLang,
      style: item.style,
    });
  }

  pumpPreloadQueue();
}

export function speakText(
  text: string,
  options?: {
    languageCode?: string;
    style?: string;
    preferGeminiAudio?: boolean;
    preferHighQualityServerTts?: boolean;
    fastStreamFallback?: boolean;
    strictLanguageCode?: boolean;
    onStart?: () => void;
    onEnd?: () => void;
    onAudioUnavailable?: () => void;
  }
): Promise<void> {
  // 1. Cancel any active speech/audio first
  stopSpeaking();
  const seqId = playbackSequence;

  const cleanText = sanitizeSpeechText(text);
  if (!cleanText) {
    options?.onEnd?.();
    return Promise.resolve();
  }

  const resolvedLang =
    options?.strictLanguageCode && options?.languageCode
      ? options.languageCode
      : resolveLanguageCode(cleanText, options?.languageCode);
  const cacheKey = makeCacheKey(cleanText, resolvedLang, options?.style);
  const cachedDecoded = ttsBufferCache.get(cacheKey);
  const cachedRaw = ttsRawCache.get(cacheKey);
  const hasMultiChunks = Boolean(cachedRaw?.extraChunks && cachedRaw.extraChunks.length > 0);
  const willPlayHtmlSyncNow = Boolean(!cachedDecoded && cachedRaw && !hasMultiChunks);

  // 2. Synchronously unlock mobile AudioContext + shared HTML5 Audio inside this click handler
  unlockAudioContext(willPlayHtmlSyncNow);
  options?.onStart?.();

  // 3. FAST PATH (0ms): Play preloaded single-chunk AudioBuffer synchronously from memory
  if (cachedDecoded && !hasMultiChunks) {
    return new Promise<void>((resolve) => {
      const started = playAudioBufferSync(cachedDecoded, seqId, () => {
        if (seqId === playbackSequence) options?.onEnd?.();
        resolve();
      });
      if (!started) {
        // If AudioBuffer failed synchronously, try raw HTML5 Audio synchronously
        if (cachedRaw) {
          playViaSharedHtmlAudio(cachedRaw.objectUrl, seqId, () => {
            if (seqId === playbackSequence) options?.onEnd?.();
            resolve();
          });
        } else {
          if (seqId === playbackSequence) options?.onEnd?.();
          resolve();
        }
      }
    });
  }

  // 4. SECONDARY CACHED PATH (0ms): Play preloaded WAV/MP3 synchronously via shared Audio element (single chunk only)
  if (cachedRaw && !hasMultiChunks) {
    void decodeAndCacheBuffer(cacheKey, cachedRaw.buffer);
    return new Promise<void>((resolve) => {
      playViaSharedHtmlAudio(cachedRaw.objectUrl, seqId, async (ok) => {
        if (!ok && seqId === playbackSequence) {
          const fallbackOk = await fetchAndPlayNetworkTts(
            cleanText,
            resolvedLang,
            options?.style,
            seqId
          );
          if (!fallbackOk && seqId === playbackSequence) {
            options?.onAudioUnavailable?.();
            await playSoftChime();
          }
        }
        if (seqId === playbackSequence) options?.onEnd?.();
        resolve();
      });
    });
  }

  // 5. HIGH-QUALITY SERVER TTS PATH (Gemini TTS first for fluent Arabic & all world languages):
  // Bypasses weak/robotic browser SpeechSynthesis and only falls back to it if offline/all network engines fail.
  if (options?.preferHighQualityServerTts) {
    return (async () => {
      const played = await fetchAndPlayNetworkTts(
        cleanText,
        resolvedLang,
        options?.style,
        seqId
      );
      if (played || seqId !== playbackSequence) {
        if (seqId === playbackSequence) options?.onEnd?.();
        return;
      }

      const fallbackVoices = refreshVoices();
      const fallbackMatchedVoice = pickBestVoice(fallbackVoices, resolvedLang);
      await new Promise<void>((resolve) => {
        const res = startNativeSpeechSync(
          cleanText,
          resolvedLang,
          fallbackMatchedVoice,
          seqId,
          {
            onFinished: async (actuallySpoke) => {
              if (!actuallySpoke && seqId === playbackSequence) {
                options?.onAudioUnavailable?.();
                await playSoftChime();
              }
              resolve();
            },
          }
        );
        if (!res.didInvoke) {
          options?.onAudioUnavailable?.();
          void playSoftChime().finally(resolve);
        }
      });

      if (seqId === playbackSequence) options?.onEnd?.();
    })();
  }

  // 6. UNCACHED PATH (Android Chrome Fix):
  // Never reject speechSynthesis when getVoices() is empty or lacks a match;
  // force utterance.lang ('ar-SA', 'fr-FR', 'es-ES', 'en-US') and call speak()
  // SYNCHRONOUSLY inside the user click handler!
  const voices = refreshVoices();
  const matchedVoice = pickBestVoice(voices, resolvedLang);

  return new Promise<void>((resolve) => {
    let fallbackTriggered = false;
    let watchdogTimer = 0;

    const triggerNetworkFallback = async () => {
      if (fallbackTriggered || seqId !== playbackSequence) return;
      fallbackTriggered = true;
      window.clearTimeout(watchdogTimer);

      let played = false;
      if (options?.fastStreamFallback) {
        const directUrl = `/api/tts-fallback?text=${encodeURIComponent(cleanText.slice(0, 195))}&languageCode=${encodeURIComponent(resolvedLang)}`;
        played = await new Promise<boolean>((resolve) => {
          playViaSharedHtmlAudio(directUrl, seqId, resolve);
        });
      }
      if (!played && seqId === playbackSequence) {
        played = await fetchAndPlayNetworkTts(
          cleanText,
          resolvedLang,
          options?.style,
          seqId
        );
      }
      if (!played && seqId === playbackSequence) {
        options?.onAudioUnavailable?.();
        await playSoftChime();
      }
      if (seqId === playbackSequence) options?.onEnd?.();
      resolve();
    };

    // If installed browser voices exist but NONE match the target language (e.g. missing fr-FR or ar-SA voice),
    // skip SpeechSynthesis immediately so we never speak French/Arabic with an English/wrong system voice!
    if (voices.length > 0 && !matchedVoice) {
      void triggerNetworkFallback();
      return;
    }

    const nativeResult = startNativeSpeechSync(
      cleanText,
      resolvedLang,
      matchedVoice,
      seqId,
      {
        onFinished: (actuallySpoke) => {
          window.clearTimeout(watchdogTimer);
          if (actuallySpoke) {
            // Native speech succeeded immediately! Silently preload high-quality audio in background for next tap
            if (options?.preferGeminiAudio) {
              preloadTtsBatch([
                {
                  text: cleanText,
                  languageCode: resolvedLang,
                  style: options?.style,
                },
              ]);
            }
            if (seqId === playbackSequence) options?.onEnd?.();
            resolve();
          } else {
            // Native speech failed or finished silently (e.g. missing Android voice pack) -> use fast stream / TTS fallback
            void triggerNetworkFallback();
          }
        },
      }
    );

    if (!nativeResult.didInvoke) {
      void triggerNetworkFallback();
      return;
    }

    // If Android Chrome swallows speechSynthesis without firing onstart/onerror within 700ms, switch to network TTS
    watchdogTimer = window.setTimeout(() => {
      if (
        !fallbackTriggered &&
        seqId === playbackSequence &&
        !nativeResult.getStarted() &&
        !window.speechSynthesis?.speaking
      ) {
        if (window.speechSynthesis?.pending) {
          window.speechSynthesis.cancel();
        }
        void triggerNetworkFallback();
      }
    }, 700);
  });
}
