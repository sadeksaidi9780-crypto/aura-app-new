import { ChatMessage } from "../types";

const LOCAL_STORAGE_KEY = "aura_chat_history_v1";
const IDB_DB_NAME = "aura_chat_db_v1";
const IDB_STORE_NAME = "conversations";
const IDB_THREAD_KEY = "main_thread";

function sanitizeLoadedMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        typeof m === "object" &&
        typeof m.id === "string" &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.text === "string"
    )
    .map((m) => {
      if (m.attachment && m.attachment.dataUrl && !m.attachment.base64Data) {
        return {
          ...m,
          attachment: {
            ...m.attachment,
            base64Data: m.attachment.dataUrl.split(",")[1] || "",
          },
        };
      }
      return m;
    });
}

/**
 * Compact copy for fast synchronous localStorage read on page load.
 * Avoids storing base64Data twice when dataUrl is already present.
 */
function compactForLocalStorage(messages: ChatMessage[], limit = 60): ChatMessage[] {
  return messages.slice(-limit).map((m) => {
    if (!m.attachment) return m;
    return {
      ...m,
      attachment: {
        ...m.attachment,
        base64Data: "",
      },
    };
  });
}

export function loadQuickChatHistory(): ChatMessage[] {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return sanitizeLoadedMessages(parsed);
  } catch {
    return [];
  }
}

function openChatDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
}

export async function loadFullChatHistory(): Promise<ChatMessage[] | null> {
  try {
    const db = await openChatDb();
    return await new Promise<ChatMessage[] | null>((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, "readonly");
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(IDB_THREAD_KEY);
      req.onsuccess = () => {
        const cleaned = sanitizeLoadedMessages(req.result);
        resolve(cleaned.length > 0 ? cleaned : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function saveToIndexedDb(messages: ChatMessage[]): Promise<void> {
  try {
    const db = await openChatDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, "readwrite");
      const store = tx.objectStore(IDB_STORE_NAME);
      store.put(messages, IDB_THREAD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore IndexedDB quota/privacy mode errors
  }
}

export function saveChatHistory(messages: ChatMessage[]): void {
  // 1. Save full unlimited thread to IndexedDB
  void saveToIndexedDb(messages);

  // 2. Save fast-load copy to localStorage (progressively trimmed if images exceed 5MB quota)
  try {
    localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(compactForLocalStorage(messages, 60))
    );
  } catch {
    try {
      // Fallback: strip heavy image dataUrl in localStorage mirror only (IndexedDB still holds full images)
      const textSafe = messages.slice(-60).map((m) =>
        m.attachment?.type === "image"
          ? {
              ...m,
              attachment: {
                ...m.attachment,
                dataUrl: "",
                base64Data: "",
              },
            }
          : m
      );
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(textSafe));
    } catch {
      // ignore storage quota errors
    }
  }
}
