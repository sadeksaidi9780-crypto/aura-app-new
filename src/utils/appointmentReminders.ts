import { AURA_ICON_SVG_DATA_URI } from "../components/AuraLogo";

export interface VaultAppointment {
  id: string;
  title: string;
  location: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  dueAt: number; // Unix timestamp ms
  reminded: boolean;
  remindedAt?: number;
  createdAt: number;
}

const APPT_DB_NAME = "aura_vault_appointments_v1";
const APPT_DB_VERSION = 1;
const APPT_STORE = "appointments";
const SW_ICON = AURA_ICON_SVG_DATA_URI;
const SW_BADGE = AURA_ICON_SVG_DATA_URI;
const VIBRATION_PATTERN = [250, 120, 250, 120, 400];

export type NotificationPermissionState =
  | "granted"
  | "denied"
  | "default"
  | "unsupported";

interface TimestampTriggerConstructor {
  new (timestamp: number): unknown;
}

type ExtendedNotificationOptions = NotificationOptions & {
  showTrigger?: unknown;
  vibrate?: number[];
  renotify?: boolean;
};

let apptDbPromise: Promise<IDBDatabase> | null = null;

function openApptDb(): Promise<IDBDatabase> {
  if (apptDbPromise) return apptDbPromise;
  apptDbPromise = new Promise((resolve, reject) => {
    try {
      if (typeof window === "undefined" || !window.indexedDB) {
        reject(new Error("INDEXEDDB_UNAVAILABLE"));
        return;
      }
      const req = window.indexedDB.open(APPT_DB_NAME, APPT_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(APPT_STORE)) {
          db.createObjectStore(APPT_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          apptDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        apptDbPromise = null;
        reject(req.error ?? new Error("INDEXEDDB_OPEN_FAILED"));
      };
    } catch (err) {
      apptDbPromise = null;
      reject(err);
    }
  });
  return apptDbPromise;
}

export async function loadAppointments(): Promise<VaultAppointment[]> {
  try {
    const db = await openApptDb();
    return await new Promise<VaultAppointment[]>((resolve, reject) => {
      const tx = db.transaction(APPT_STORE, "readonly");
      const req = tx.objectStore(APPT_STORE).getAll();
      req.onsuccess = () => {
        const list = ((req.result as VaultAppointment[]) ?? []).filter(
          (item) =>
            Boolean(item) &&
            typeof item.id === "string" &&
            typeof item.title === "string" &&
            typeof item.dueAt === "number"
        );
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveAppointment(appt: VaultAppointment): Promise<void> {
  const db = await openApptDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(APPT_STORE, "readwrite");
    tx.objectStore(APPT_STORE).put(appt);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteAppointmentRecord(id: string): Promise<void> {
  const db = await openApptDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(APPT_STORE, "readwrite");
    tx.objectStore(APPT_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function markAppointmentReminded(
  id: string
): Promise<VaultAppointment | null> {
  const all = await loadAppointments();
  const target = all.find((a) => a.id === id);
  if (!target) return null;
  const updated: VaultAppointment = {
    ...target,
    reminded: true,
    remindedAt: Date.now(),
  };
  await saveAppointment(updated);
  return updated;
}

export async function clearAllAppointments(): Promise<void> {
  try {
    const all = await loadAppointments();
    await Promise.all(all.map((a) => cancelAppointmentNotification(a.id)));
    const db = await openApptDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(APPT_STORE, "readwrite");
      tx.objectStore(APPT_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    notifyServiceWorkerSync();
  } catch {
    // ignore cleanup failures
  }
}

export function getNotificationPermissionState(): NotificationPermissionState {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  } catch {
    return "unsupported";
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    if (Notification.permission === "granted") return "granted";
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return "unsupported";
  }
}

export function isTimestampTriggerSupported(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      "Notification" in window &&
      "TimestampTrigger" in window &&
      "showTrigger" in Notification.prototype
    );
  } catch {
    return false;
  }
}

export function buildAppointmentNotificationText(appt: VaultAppointment): {
  title: string;
  body: string;
} {
  const title = "⏰ موعدك حان الآن!";
  const place = appt.location.trim();
  const body = place
    ? `لديك موعد: ${appt.title.trim()} عند ${place}`
    : `لديك موعد: ${appt.title.trim()}`;
  return { title, body };
}

export function playReminderAlertSound(): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(VIBRATION_PATTERN);
    }
  } catch {
    // ignore vibration errors
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1174.66, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.22 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.21);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // ignore audio autoplay restrictions
  }
}

async function getActiveSwRegistration(): Promise<ServiceWorkerRegistration | null> {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return null;
    }
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    return null;
  } catch {
    return null;
  }
}

export function notifyServiceWorkerSync(): void {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "AURA_SYNC_APPOINTMENTS",
      });
    }
    void getActiveSwRegistration().then((reg) => {
      if (!reg) return;
      const periodic = (
        reg as ServiceWorkerRegistration & {
          periodicSync?: {
            register: (tag: string, opts: { minInterval: number }) => Promise<void>;
          };
        }
      ).periodicSync;
      if (periodic && typeof periodic.register === "function") {
        periodic
          .register("aura-appointments-check", { minInterval: 60 * 1000 })
          .catch(() => {});
      }
    });
  } catch {
    // ignore SW messaging errors
  }
}

export async function cancelAppointmentNotification(id: string): Promise<void> {
  try {
    const reg = await getActiveSwRegistration();
    if (!reg || typeof reg.getNotifications !== "function") return;
    const tag = `aura-appt-${id}`;
    const opts = { tag, includeTriggered: true } as GetNotificationOptions & {
      includeTriggered?: boolean;
    };
    const list = await reg.getNotifications(opts);
    for (const notif of list) {
      notif.close();
    }
  } catch {
    // ignore unsupported includeTriggered
  }
}

export async function scheduleAppointmentNotification(
  appt: VaultAppointment
): Promise<"scheduled" | "foreground" | "denied"> {
  const perm = getNotificationPermissionState();
  if (perm !== "granted") return "denied";

  await cancelAppointmentNotification(appt.id);
  const { title, body } = buildAppointmentNotificationText(appt);
  const tag = `aura-appt-${appt.id}`;

  const reg = await getActiveSwRegistration();
  if (reg && isTimestampTriggerSupported() && appt.dueAt > Date.now() + 2000) {
    try {
      const TriggerCtor = (
        window as unknown as { TimestampTrigger?: TimestampTriggerConstructor }
      ).TimestampTrigger;
      if (TriggerCtor) {
        const options: ExtendedNotificationOptions = {
          body,
          icon: SW_ICON,
          badge: SW_BADGE,
          tag,
          renotify: true,
          requireInteraction: true,
          silent: false,
          vibrate: VIBRATION_PATTERN,
          data: { url: "/", appointmentId: appt.id },
          showTrigger: new TriggerCtor(appt.dueAt),
        };
        await reg.showNotification(title, options);
        notifyServiceWorkerSync();
        return "scheduled";
      }
    } catch {
      // Fall back to foreground/SW polling
    }
  }

  notifyServiceWorkerSync();
  return "foreground";
}

export async function fireImmediateAppointmentNotification(
  appt: VaultAppointment,
  playSound = true
): Promise<boolean> {
  if (playSound) {
    playReminderAlertSound();
  }
  const perm = getNotificationPermissionState();
  if (perm !== "granted") return false;

  const { title, body } = buildAppointmentNotificationText(appt);
  const options: ExtendedNotificationOptions = {
    body,
    icon: SW_ICON,
    badge: SW_BADGE,
    tag: `aura-appt-${appt.id}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: VIBRATION_PATTERN,
    data: { url: "/", appointmentId: appt.id },
  };

  try {
    const reg = await getActiveSwRegistration();
    if (reg) {
      await reg.showNotification(title, options);
      return true;
    }
  } catch {
    // Fall through to standard Notification constructor
  }

  try {
    new Notification(title, {
      body,
      icon: SW_ICON,
      tag: options.tag,
      requireInteraction: true,
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}

let isCheckingDue = false;

export async function checkAndTriggerDueAppointments(
  onTriggered?: (triggered: VaultAppointment[]) => void
): Promise<VaultAppointment[]> {
  if (isCheckingDue) return [];
  isCheckingDue = true;
  const triggered: VaultAppointment[] = [];
  try {
    const now = Date.now();
    const all = await loadAppointments();
    const due = all.filter((a) => !a.reminded && a.dueAt <= now);
    for (const appt of due) {
      const updated = await markAppointmentReminded(appt.id);
      if (updated) {
        triggered.push(updated);
        await fireImmediateAppointmentNotification(updated, true);
      }
    }
    if (triggered.length > 0 && onTriggered) {
      onTriggered(triggered);
    }
  } catch {
    // ignore background check errors
  } finally {
    isCheckingDue = false;
  }
  return triggered;
}

export function combineDateAndTime(dateStr: string, timeStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return null;
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hours, minutes] = timeStr.split(":").map(Number);
  const d = new Date(year, month - 1, day, hours, minutes, 0, 0);
  const ts = d.getTime();
  return Number.isFinite(ts) ? ts : null;
}

export function formatAppointmentDateTime(
  dateStr: string,
  timeStr: string,
  isAr: boolean
): string {
  const ts = combineDateAndTime(dateStr, timeStr);
  if (!ts) return `${dateStr} - ${timeStr}`;
  try {
    const datePart = new Intl.DateTimeFormat(isAr ? "ar-EG" : "en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(ts));
    return `${datePart} - ${timeStr}`;
  } catch {
    return `${dateStr} - ${timeStr}`;
  }
}

export function formatAppointmentCountdown(
  dueAt: number,
  now: number,
  isAr: boolean
): string {
  const diff = dueAt - now;
  if (diff <= 0) {
    return isAr ? "حان الآن!" : "Due now!";
  }

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (isAr) {
    if (days > 0) {
      return `بعد ${days} يوم و ${hours} ساعة`;
    }
    if (hours > 0) {
      return `بعد ${hours} ساعة و ${minutes} دقيقة`;
    }
    if (minutes > 0) {
      return `بعد ${minutes} دقيقة و ${seconds} ثانية`;
    }
    return `بعد ${seconds} ثانية`;
  }

  if (days > 0) return `In ${days}d ${hours}h`;
  if (hours > 0) return `In ${hours}h ${minutes}m`;
  if (minutes > 0) return `In ${minutes}m ${seconds}s`;
  return `In ${seconds}s`;
}
