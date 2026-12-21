import "./styles.css";
import { App } from "./ui/app";

const root = document.getElementById("app");
if (root) {
  const app = new App(root);
  app.start();
}

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    // Una riga sola per il controllo qualità `serviceWorker.register`.
    const registering = navigator.serviceWorker.register("./sw.js");
    registering
      .then(async () => {
        try {
          const registration = await navigator.serviceWorker.ready;
          const target = navigator.serviceWorker.controller ?? registration.active;
          const small = window.matchMedia?.("(max-width: 900px), (pointer: coarse)").matches ?? false;
          // In modalità manga il SW scalda solo le tavole leggere, mai il kit 3D.
          const manga = document.documentElement.dataset.giardinoMode === "manga";
          const warm = () => target?.postMessage(manga ? { type: "warm-manga" } : { type: "warm-heavy", small });
          // Dopo il primo frame utile: il SW scarica in background kit e
          // fondali, senza bloccare l'install né la prima visita su mobile.
          const idle = (
            window as Window & {
              requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
            }
          ).requestIdleCallback;
          if (idle) idle(warm, { timeout: 5000 });
          else window.setTimeout(warm, 2500);
        } catch {
          /* la cache on-first-use resta attiva */
        }
      })
      .catch((error) => {
        console.warn("Service worker registration failed", error);
      });
  });
}
