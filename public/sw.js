const CACHE_NAME = "aura-ai-pwa-v8";
const APP_SHELL_URLS = ["/manifest.json?v=7"];
const SVG_APP_ICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' fill='none'%3E%3Cdefs%3E%3ClinearGradient id='bg' x1='8' y1='6' x2='92' y2='94' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0%25' stop-color='%231E293B'/%3E%3Cstop offset='100%25' stop-color='%230F172A'/%3E%3C/linearGradient%3E%3ClinearGradient id='ring' x1='18' y1='18' x2='82' y2='82' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0%25' stop-color='%2338BDF8'/%3E%3Cstop offset='50%25' stop-color='%23818CF8'/%3E%3Cstop offset='100%25' stop-color='%23C084FC'/%3E%3C/linearGradient%3E%3ClinearGradient id='core' x1='30' y1='26' x2='70' y2='74' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0%25' stop-color='%2367E8F9'/%3E%3Cstop offset='55%25' stop-color='%23818CF8'/%3E%3Cstop offset='100%25' stop-color='%23E879F9'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='4' y='4' width='92' height='92' rx='24' fill='url(%23bg)'/%3E%3Ccircle cx='50' cy='50' r='33' stroke='url(%23ring)' stroke-width='4.5' stroke-opacity='0.35'/%3E%3Cpath d='M50 17 A33 33 0 1 1 20.5 64.5' stroke='url(%23ring)' stroke-width='5.5' stroke-linecap='round'/%3E%3Cpath d='M50 25 C52.8 40.5 59.5 47.2 75 50 C59.5 52.8 52.8 59.5 50 75 C47.2 59.5 40.5 52.8 25 50 C40.5 47.2 47.2 40.5 50 25 Z' fill='url(%23core)'/%3E%3Ccircle cx='72' cy='28' r='4.5' fill='%2367E8F9'/%3E%3C/svg%3E";

const APPT_DB_NAME = "aura_vault_appointments_v1";
const APPT_DB_VERSION = 1;
const APPT_STORE = "appointments";
const VIBRATION_PATTERN = [250, 120, 250, 120, 400];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((staleKey) => caches.delete(staleKey))
        )
      )
      .then(() => self.clients.claim())
      .then(() => checkAndShowDueAppointmentsInSw())
  );
});

function openApptDbSw() {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(APPT_DB_NAME, APPT_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(APPT_STORE)) {
          db.createObjectStore(APPT_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

async function checkAndShowDueAppointmentsInSw() {
  try {
    const db = await openApptDbSw();
    const list = await new Promise((resolve, reject) => {
      const tx = db.transaction(APPT_STORE, "readonly");
      const req = tx.objectStore(APPT_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });

    const now = Date.now();
    for (const appt of list) {
      if (!appt || appt.reminded || typeof appt.dueAt !== "number") continue;

      const body = appt.location && String(appt.location).trim()
        ? `لديك موعد: ${appt.title} عند ${appt.location}`
        : `لديك موعد: ${appt.title}`;
      const tag = `aura-appt-${appt.id}`;

      if (appt.dueAt <= now) {
        await self.registration.showNotification("⏰ موعدك حان الآن!", {
          body,
          icon: SVG_APP_ICON,
          badge: SVG_APP_ICON,
          tag,
          renotify: true,
          requireInteraction: true,
          silent: false,
          vibrate: VIBRATION_PATTERN,
          data: { url: "/", appointmentId: appt.id },
        });

        await new Promise((resolve) => {
          const tx = db.transaction(APPT_STORE, "readwrite");
          tx.objectStore(APPT_STORE).put({
            ...appt,
            reminded: true,
            remindedAt: Date.now(),
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
      } else if (
        typeof self.TimestampTrigger === "function" &&
        appt.dueAt > now + 2000
      ) {
        try {
          await self.registration.showNotification("⏰ موعدك حان الآن!", {
            body,
            icon: SVG_APP_ICON,
            badge: SVG_APP_ICON,
            tag,
            renotify: true,
            requireInteraction: true,
            silent: false,
            vibrate: VIBRATION_PATTERN,
            data: { url: "/", appointmentId: appt.id },
            showTrigger: new self.TimestampTrigger(appt.dueAt),
          });
        } catch {
          // TimestampTrigger may be unavailable on this platform
        }
      }
    }
    db.close();
  } catch {
    // Ignore DB/notification failures in restricted environments
  }
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (
    data &&
    (data.type === "AURA_SYNC_APPOINTMENTS" || data.type === "AURA_CHECK_DUE")
  ) {
    event.waitUntil(checkAndShowDueAppointmentsInSw());
  }
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "aura-appointments-check") {
    event.waitUntil(checkAndShowDueAppointmentsInSw());
  }
});

self.addEventListener("sync", (event) => {
  if (event.tag === "aura-appointments-sync") {
    event.waitUntil(checkAndShowDueAppointmentsInSw());
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ("focus" in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});

function isDevOrSourceModule(url) {
  const p = url.pathname;
  return (
    p.startsWith("/api/") ||
    p.startsWith("/src/") ||
    p.startsWith("/node_modules/") ||
    p.startsWith("/@") ||
    p.endsWith(".ts") ||
    p.endsWith(".tsx") ||
    p.endsWith(".jsx") ||
    url.search.includes("v=") ||
    url.search.includes("t=")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isDevOrSourceModule(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/", copy));
          }
          return networkRes;
        })
        .catch(async () => {
          const cachedRoot = await caches.match("/");
          if (cachedRoot) return cachedRoot;
          const cachedReq = await caches.match(request);
          if (cachedReq) return cachedReq;
          return new Response("Offline", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        })
    );
    return;
  }

  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css")
  ) {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          const contentType = networkRes.headers.get("content-type") || "";
          if (
            networkRes &&
            networkRes.ok &&
            networkRes.type === "basic" &&
            !contentType.includes("text/html")
          ) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return (
            cached ||
            new Response("", {
              status: 504,
              statusText: "Gateway Timeout",
            })
          );
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((networkRes) => {
        if (networkRes && networkRes.ok && networkRes.type === "basic") {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return networkRes;
      });
    })
  );
});
