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

if (typeof window !== "undefined") {
  // Purge any legacy v1/v2 Service Worker caches that may hold stale dev modules
  if ("caches" in window) {
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k === "aura-ai-pwa-v1" || k === "aura-ai-pwa-v2")
            .map((k) => caches.delete(k))
        )
      )
      .catch(() => {});
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloaded = false;

      if (hadController) {
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (reloaded) return;
          try {
            if (sessionStorage.getItem("aura_sw_reloaded_v3")) return;
            sessionStorage.setItem("aura_sw_reloaded_v3", "1");
          } catch {
            // ignore storage limits
          }
          reloaded = true;
          window.location.reload();
        });
      }

      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {
          // Service worker registration failed silently in unsupported contexts
        });
    });
  }
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
