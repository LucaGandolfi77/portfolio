import "./styles.css";
import { App } from "./ui/app";

const root = document.getElementById("app");
if (root) {
  const app = new App(root);
  app.start();
}

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    const registering = navigator.serviceWorker.register("./sw.js");
    registering
      .then(async () => {
        try {
          const registration = await navigator.serviceWorker.ready;
          const target = navigator.serviceWorker.controller ?? registration.active;
          const small = window.matchMedia?.("(max-width: 900px), (pointer: coarse)").matches ?? false;
          const warm = (): void => {
            target?.postMessage({ type: "warm-heavy", small });
          };
          const idle = (
            window as Window & {
              requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
            }
          ).requestIdleCallback;
          if (idle) idle(warm, { timeout: 6000 });
          else window.setTimeout(warm, 3000);
        } catch {
          /* cache on first use remains active */
        }
      })
      .catch((error) => console.warn("Service worker registration failed", error));
  });
}
