import { VaultEntry } from "../types";

export const LEGACY_PIN_STORAGE_KEY = "aura_secret_vault_pin_v1";
export const LEGACY_ENTRIES_STORAGE_KEY = "aura_secret_vault_items_v1";

const DB_NAME = "aura_secret_vault_db_v1";
const DB_VERSION = 1;
const META_STORE = "meta";
const NOTES_STORE = "notes";
const MEDIA_STORE = "media";
const CONTACTS_STORE = "contacts";
const LINKS_STORE = "links";

const CONFIG_ID = "config";
const CANARY_TEXT = "AURA_VAULT_OK_V1";
const PBKDF2_ITERATIONS = 120_000;

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024; // 25 MB per photo
export const MAX_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB per video

export type VaultMediaKind = "photo" | "video";

export interface VaultMediaMeta {
  id: string;
  kind: VaultMediaKind;
  name: string;
  mimeType: string;
  size: number;
  createdAt: number;
  note?: string;
}

export interface VaultMediaItem extends VaultMediaMeta {
  blob: Blob;
}

export interface VaultContact {
  id: string;
  name: string;
  phone: string;
  note: string;
  updatedAt: string;
  createdAt: number;
}

export type VaultLinkPresetId =
  | "facebook"
  | "telegram"
  | "instagram"
  | "whatsapp"
  | "youtube"
  | "x"
  | "tiktok"
  | "snapchat"
  | "gmail"
  | "drive"
  | "custom";

export interface VaultLink {
  id: string;
  title: string;
  url: string;
  presetId: VaultLinkPresetId;
  note: string;
  createdAt: number;
}

interface StoredMetaConfig {
  id: typeof CONFIG_ID;
  salt: Uint8Array;
  canaryIv: Uint8Array;
  canaryCiphertext: ArrayBuffer;
  schemaVersion: number;
}

interface StoredEncryptedRecord {
  id: string;
  iv: Uint8Array;
  ciphertext: ArrayBuffer;
  createdAt: number;
}

interface StoredEncryptedMedia {
  id: string;
  kind: VaultMediaKind;
  metaIv: Uint8Array;
  metaCiphertext: ArrayBuffer;
  dataIv: Uint8Array;
  dataCiphertext: ArrayBuffer;
  createdAt: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

function getCryptoSubtle(): SubtleCrypto {
  if (typeof window === "undefined" || !window.crypto || !window.crypto.subtle) {
    throw new Error("WEB_CRYPTO_UNAVAILABLE");
  }
  return window.crypto.subtle;
}

export function isVaultStorageSupported(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      typeof window.indexedDB !== "undefined" &&
      Boolean(window.crypto?.subtle)
    );
  } catch {
    return false;
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openVaultDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    try {
      if (!window.indexedDB) {
        reject(new Error("INDEXEDDB_UNAVAILABLE"));
        return;
      }
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(NOTES_STORE)) {
          db.createObjectStore(NOTES_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(MEDIA_STORE)) {
          const mediaStore = db.createObjectStore(MEDIA_STORE, { keyPath: "id" });
          mediaStore.createIndex("kind", "kind", { unique: false });
        }
        if (!db.objectStoreNames.contains(CONTACTS_STORE)) {
          db.createObjectStore(CONTACTS_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(LINKS_STORE)) {
          db.createObjectStore(LINKS_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error("INDEXEDDB_OPEN_FAILED"));
      };
    } catch (err) {
      dbPromise = null;
      reject(err);
    }
  });
  return dbPromise;
}

function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return openVaultDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readonly");
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
      })
  );
}

function idbGetAll<T>(storeName: string): Promise<T[]> {
  return openVaultDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readonly");
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve((req.result as T[]) ?? []);
        req.onerror = () => reject(req.error);
      })
  );
}

function idbPut<T>(storeName: string, value: T): Promise<void> {
  return openVaultDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        tx.objectStore(storeName).put(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("INDEXEDDB_ABORT"));
      })
  );
}

function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  return openVaultDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

function idbClear(storeName: string): Promise<void> {
  return openVaultDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

async function deriveVaultKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const subtle = getCryptoSubtle();
  const baseKey = await subtle.importKey(
    "raw",
    toArrayBuffer(textEncoder.encode(pin)),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptBytes(
  key: CryptoKey,
  plainBuffer: ArrayBuffer
): Promise<{ iv: Uint8Array; ciphertext: ArrayBuffer }> {
  const subtle = getCryptoSubtle();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    plainBuffer
  );
  return { iv, ciphertext };
}

async function decryptBytes(
  key: CryptoKey,
  iv: Uint8Array,
  ciphertext: ArrayBuffer
): Promise<ArrayBuffer> {
  const subtle = getCryptoSubtle();
  return subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    ciphertext
  );
}

async function encryptJson<T>(
  key: CryptoKey,
  payload: T
): Promise<{ iv: Uint8Array; ciphertext: ArrayBuffer }> {
  const encoded = textEncoder.encode(JSON.stringify(payload));
  return encryptBytes(key, toArrayBuffer(encoded));
}

async function decryptJson<T>(
  key: CryptoKey,
  iv: Uint8Array,
  ciphertext: ArrayBuffer
): Promise<T> {
  const plainBuffer = await decryptBytes(key, iv, ciphertext);
  return JSON.parse(textDecoder.decode(plainBuffer)) as T;
}

function readLegacyPin(): string | null {
  try {
    const pin = localStorage.getItem(LEGACY_PIN_STORAGE_KEY);
    return pin && /^\d{4}$/.test(pin) ? pin : null;
  } catch {
    return null;
  }
}

function readLegacyEntries(): VaultEntry[] {
  try {
    const raw = localStorage.getItem(LEGACY_ENTRIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VaultEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.content === "string" &&
        (item.category === "note" ||
          item.category === "address" ||
          item.category === "diary")
    );
  } catch {
    return [];
  }
}

function clearLegacyPlaintextKeys(): void {
  try {
    localStorage.removeItem(LEGACY_PIN_STORAGE_KEY);
    localStorage.removeItem(LEGACY_ENTRIES_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function migrateLegacyEntries(key: CryptoKey): Promise<void> {
  const legacyEntries = readLegacyEntries();
  if (legacyEntries.length > 0) {
    const now = Date.now();
    for (let i = 0; i < legacyEntries.length; i += 1) {
      const entry = legacyEntries[i];
      const { iv, ciphertext } = await encryptJson(key, entry);
      await idbPut<StoredEncryptedRecord>(NOTES_STORE, {
        id: entry.id,
        iv,
        ciphertext,
        createdAt: now - i,
      });
    }
  }
  clearLegacyPlaintextKeys();
}

export async function hasVaultSetup(): Promise<boolean> {
  try {
    const cfg = await idbGet<StoredMetaConfig>(META_STORE, CONFIG_ID);
    if (cfg && cfg.salt && cfg.canaryCiphertext) return true;
  } catch {
    // Fall back to checking legacy localStorage PIN
  }
  return Boolean(readLegacyPin());
}

export async function setupVaultPin(pin: string): Promise<CryptoKey> {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveVaultKey(pin, salt);
  const { iv, ciphertext } = await encryptBytes(
    key,
    toArrayBuffer(textEncoder.encode(CANARY_TEXT))
  );
  await idbPut<StoredMetaConfig>(META_STORE, {
    id: CONFIG_ID,
    salt,
    canaryIv: iv,
    canaryCiphertext: ciphertext,
    schemaVersion: 1,
  });
  await migrateLegacyEntries(key);
  return key;
}

export async function unlockVaultWithPin(pin: string): Promise<CryptoKey | null> {
  const cfg = await idbGet<StoredMetaConfig>(META_STORE, CONFIG_ID);
  if (cfg) {
    try {
      const key = await deriveVaultKey(pin, new Uint8Array(cfg.salt));
      const plain = await decryptBytes(
        key,
        new Uint8Array(cfg.canaryIv),
        cfg.canaryCiphertext
      );
      if (textDecoder.decode(plain) === CANARY_TEXT) {
        await migrateLegacyEntries(key);
        return key;
      }
      return null;
    } catch {
      return null;
    }
  }

  // Upgrade path for users who previously had a plaintext PIN in localStorage
  const legacyPin = readLegacyPin();
  if (legacyPin && legacyPin === pin) {
    return setupVaultPin(pin);
  }
  return null;
}

export async function changeVaultPin(
  oldKey: CryptoKey,
  newPin: string
): Promise<CryptoKey> {
  const notes = await loadAllNotes(oldKey);
  const contacts = await loadAllContacts(oldKey);
  const links = await loadAllLinks(oldKey);
  const mediaItems = await loadAllMedia(oldKey);

  const newSalt = window.crypto.getRandomValues(new Uint8Array(16));
  const newKey = await deriveVaultKey(newPin, newSalt);
  const canary = await encryptBytes(
    newKey,
    toArrayBuffer(textEncoder.encode(CANARY_TEXT))
  );

  await idbPut<StoredMetaConfig>(META_STORE, {
    id: CONFIG_ID,
    salt: newSalt,
    canaryIv: canary.iv,
    canaryCiphertext: canary.ciphertext,
    schemaVersion: 1,
  });

  // Re-encrypt notes
  await idbClear(NOTES_STORE);
  const baseTs = Date.now();
  for (let i = 0; i < notes.length; i += 1) {
    const { iv, ciphertext } = await encryptJson(newKey, notes[i]);
    await idbPut<StoredEncryptedRecord>(NOTES_STORE, {
      id: notes[i].id,
      iv,
      ciphertext,
      createdAt: baseTs - i,
    });
  }

  // Re-encrypt contacts
  await idbClear(CONTACTS_STORE);
  for (const contact of contacts) {
    await saveContact(newKey, contact);
  }

  // Re-encrypt links
  await idbClear(LINKS_STORE);
  for (const link of links) {
    await saveLink(newKey, link);
  }

  // Re-encrypt media
  await idbClear(MEDIA_STORE);
  for (const item of mediaItems) {
    const buffer = await item.blob.arrayBuffer();
    const meta: VaultMediaMeta = {
      id: item.id,
      kind: item.kind,
      name: item.name,
      mimeType: item.mimeType,
      size: item.size,
      createdAt: item.createdAt,
      note: item.note,
    };
    const encMeta = await encryptJson(newKey, meta);
    const encData = await encryptBytes(newKey, buffer);
    await idbPut<StoredEncryptedMedia>(MEDIA_STORE, {
      id: item.id,
      kind: item.kind,
      metaIv: encMeta.iv,
      metaCiphertext: encMeta.ciphertext,
      dataIv: encData.iv,
      dataCiphertext: encData.ciphertext,
      createdAt: item.createdAt,
    });
  }

  return newKey;
}

export async function wipeVaultDb(): Promise<void> {
  clearLegacyPlaintextKeys();
  try {
    await Promise.all([
      idbClear(META_STORE),
      idbClear(NOTES_STORE),
      idbClear(MEDIA_STORE),
      idbClear(CONTACTS_STORE),
      idbClear(LINKS_STORE),
    ]);
  } catch {
    // Fallback: delete whole database
    dbPromise = null;
    await new Promise<void>((resolve) => {
      try {
        const req = window.indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

// --- Notes CRUD ---

export async function loadAllNotes(key: CryptoKey): Promise<VaultEntry[]> {
  const records = await idbGetAll<StoredEncryptedRecord>(NOTES_STORE);
  records.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const out: VaultEntry[] = [];
  for (const rec of records) {
    try {
      const parsed = await decryptJson<VaultEntry>(
        key,
        new Uint8Array(rec.iv),
        rec.ciphertext
      );
      if (parsed && typeof parsed.id === "string") out.push(parsed);
    } catch {
      // Skip corrupted record gracefully
    }
  }
  return out;
}

export async function saveNote(
  key: CryptoKey,
  entry: VaultEntry,
  createdAt = Date.now()
): Promise<void> {
  const { iv, ciphertext } = await encryptJson(key, entry);
  await idbPut<StoredEncryptedRecord>(NOTES_STORE, {
    id: entry.id,
    iv,
    ciphertext,
    createdAt,
  });
}

export async function deleteNote(id: string): Promise<void> {
  await idbDelete(NOTES_STORE, id);
}

// --- Media (Photos & Videos) CRUD ---

export async function loadAllMedia(key: CryptoKey): Promise<VaultMediaItem[]> {
  const records = await idbGetAll<StoredEncryptedMedia>(MEDIA_STORE);
  records.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const out: VaultMediaItem[] = [];
  for (const rec of records) {
    try {
      const meta = await decryptJson<VaultMediaMeta>(
        key,
        new Uint8Array(rec.metaIv),
        rec.metaCiphertext
      );
      const dataBuf = await decryptBytes(
        key,
        new Uint8Array(rec.dataIv),
        rec.dataCiphertext
      );
      const safeMime =
        meta.kind === "photo"
          ? meta.mimeType.startsWith("image/")
            ? meta.mimeType
            : "image/jpeg"
          : meta.mimeType.startsWith("video/")
          ? meta.mimeType
          : "video/mp4";
      out.push({
        ...meta,
        mimeType: safeMime,
        blob: new Blob([dataBuf], { type: safeMime }),
      });
    } catch {
      // Skip corrupted record gracefully
    }
  }
  return out;
}

export async function saveMediaFile(
  key: CryptoKey,
  file: File,
  kind: VaultMediaKind
): Promise<VaultMediaItem> {
  const id = `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = Date.now();
  const safeMime =
    kind === "photo"
      ? file.type && file.type.startsWith("image/")
        ? file.type
        : "image/jpeg"
      : file.type && file.type.startsWith("video/")
      ? file.type
      : "video/mp4";
  const rawBuffer = await file.arrayBuffer();
  const meta: VaultMediaMeta = {
    id,
    kind,
    name: file.name || (kind === "photo" ? "photo.jpg" : "video.mp4"),
    mimeType: safeMime,
    size: file.size,
    createdAt,
  };
  const encMeta = await encryptJson(key, meta);
  const encData = await encryptBytes(key, rawBuffer);
  await idbPut<StoredEncryptedMedia>(MEDIA_STORE, {
    id,
    kind,
    metaIv: encMeta.iv,
    metaCiphertext: encMeta.ciphertext,
    dataIv: encData.iv,
    dataCiphertext: encData.ciphertext,
    createdAt,
  });
  return {
    ...meta,
    blob: new Blob([rawBuffer], { type: safeMime }),
  };
}

export async function deleteMedia(id: string): Promise<void> {
  await idbDelete(MEDIA_STORE, id);
}

// --- Contacts CRUD ---

export async function loadAllContacts(key: CryptoKey): Promise<VaultContact[]> {
  const records = await idbGetAll<StoredEncryptedRecord>(CONTACTS_STORE);
  records.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const out: VaultContact[] = [];
  for (const rec of records) {
    try {
      const parsed = await decryptJson<VaultContact>(
        key,
        new Uint8Array(rec.iv),
        rec.ciphertext
      );
      if (parsed && typeof parsed.id === "string") out.push(parsed);
    } catch {
      // Skip corrupted record gracefully
    }
  }
  return out;
}

export async function saveContact(
  key: CryptoKey,
  contact: VaultContact
): Promise<void> {
  const { iv, ciphertext } = await encryptJson(key, contact);
  await idbPut<StoredEncryptedRecord>(CONTACTS_STORE, {
    id: contact.id,
    iv,
    ciphertext,
    createdAt: contact.createdAt,
  });
}

export async function deleteContact(id: string): Promise<void> {
  await idbDelete(CONTACTS_STORE, id);
}

// --- Secret Apps & Links CRUD ---

export async function loadAllLinks(key: CryptoKey): Promise<VaultLink[]> {
  const records = await idbGetAll<StoredEncryptedRecord>(LINKS_STORE);
  records.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const out: VaultLink[] = [];
  for (const rec of records) {
    try {
      const parsed = await decryptJson<VaultLink>(
        key,
        new Uint8Array(rec.iv),
        rec.ciphertext
      );
      if (parsed && typeof parsed.id === "string") out.push(parsed);
    } catch {
      // Skip corrupted record gracefully
    }
  }
  return out;
}

export async function saveLink(key: CryptoKey, link: VaultLink): Promise<void> {
  const { iv, ciphertext } = await encryptJson(key, link);
  await idbPut<StoredEncryptedRecord>(LINKS_STORE, {
    id: link.id,
    iv,
    ciphertext,
    createdAt: link.createdAt,
  });
}

export async function deleteLink(id: string): Promise<void> {
  await idbDelete(LINKS_STORE, id);
}

// --- Input Safety & Formatting Helpers ---

export function sanitizeVaultUrl(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\u0000-\u001F\u007F]/g, "");
  if (!cleaned) return null;

  // Reject dangerous schemes explicitly
  const lower = cleaned.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:") ||
    lower.startsWith("blob:")
  ) {
    return null;
  }

  let candidate = cleaned;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    if (!candidate.includes(".") && !candidate.startsWith("localhost")) {
      return null;
    }
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function sanitizePhoneHref(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digitsAndSymbols = trimmed.replace(/[^\d*#-]/g, "");
  const normalized = hasPlus ? `+${digitsAndSymbols}` : digitsAndSymbols;
  return normalized ? `tel:${normalized}` : "";
}

export function formatVaultFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
