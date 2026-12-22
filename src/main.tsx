import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import "./index.css";
import { preloadVoices } from "./utils/voice";

try {
  preloadVoices();
} catch {
  // Voice preloading is optional in restricted webviews
}

const rootEl = document.getElementById("root");
if (rootEl) {
  try {
    createRoot(rootEl).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );
  } catch (err) {
    console.error("Fatal Aura AI startup error:", err);
  }
}

if (typeof window !== "undefined") {
  const isDev = import.meta.env.DEV;

  // Purge stale Service Worker caches that could serve outdated HTML/assets (white-screen prevention)
  try {
    if ("caches" in window && window.caches) {
      window.caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) =>
                isDev
                  ? k.startsWith("aura-ai-pwa-")
                  : k === "aura-ai-pwa-v1" ||
                    k === "aura-ai-pwa-v2" ||
                    k === "aura-ai-pwa-v3" ||
                    k === "aura-ai-pwa-v4" ||
                    k === "aura-ai-pwa-v5" ||
                    k === "aura-ai-pwa-v6"
              )
              .map((k) => window.caches.delete(k))
          )
        )
        .catch(() => {});
    }
  } catch {
    // Cache Storage is blocked in some sandboxed iframes / private WebViews
  }

  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker) {
      const sw = navigator.serviceWorker;
      if (isDev) {
        // Never run a caching Service Worker in Vite dev mode; unregister any existing SW cleanly
        sw.getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
      } else {
        window.addEventListener("load", () => {
          try {
            const hadController = Boolean(sw.controller);
            let reloaded = false;

            if (hadController) {
              sw.addEventListener("controllerchange", () => {
                if (reloaded) return;
                try {
                  if (sessionStorage.getItem("aura_sw_reloaded_v5")) return;
                  sessionStorage.setItem("aura_sw_reloaded_v5", "1");
                } catch {
                  // ignore storage limits
                }
                reloaded = true;
                window.location.reload();
              });
            }

            sw.register("/sw.js", { scope: "/", updateViaCache: "none" })
              .then((reg) => reg.update().catch(() => {}))
              .catch(() => {
                // Service worker registration failed silently in unsupported contexts
              });
          } catch {
            // ignore SW errors in restricted browsers
          }
        });
      }
    }
  } catch {
    // Service Workers are blocked in some sandboxed iframes / private WebViews
  }
}
