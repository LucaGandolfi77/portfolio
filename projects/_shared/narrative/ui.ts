/**
 * Helper UI condivisi fra i giochi narrativi (Seta e Silicio, Aurora, Carta e Sale).
 *
 * Solo DOM e browser API: nessuna dipendenza da Three.js, dallo stato di gioco o
 * dalla grafica dei singoli progetti. Testi, markup delle schermate, classi CSS
 * e flussi specifici restano nelle app.
 */

/** Escape per interpolare stringhe dentro template HTML. */
export function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/* ------------------------------------------------------------ appunti e condivisione */

/** Copia negli appunti con fallback per contesti senza Clipboard API. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export type ShareOutcome = "shared" | "copied" | "unsupported";

/**
 * Condivide con Web Share API se disponibile; altrimenti copia negli appunti.
 * Restituisce com'è andata, così l'app mostra il toast con i propri testi.
 */
export async function shareText(payload: ShareData): Promise<ShareOutcome> {
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (typeof nav.share === "function") {
    try {
      await nav.share(payload);
      return "shared";
    } catch {
      /* fall through to clipboard */
    }
  }
  return (await copyToClipboard(payload.text ?? "")) ? "copied" : "unsupported";
}

/* ------------------------------------------------------------ focus e overlay */

export const OVERLAY_SELECTOR = ".modal-layer, .chapter-overlay";
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Porta il focus sul dialogo/overlay aperto, così tastiera e screen reader restano nel contesto. */
export function focusOverlayLayer(root: ParentNode): void {
  const layer = root.querySelector<HTMLElement>(OVERLAY_SELECTOR);
  if (!layer) return;
  if (layer.tabIndex < 0) layer.tabIndex = -1;
  layer.focus({ preventScroll: true });
}

/**
 * Intrappola Tab/Shift+Tab dentro l'overlay aperto. Restituisce true se il
 * tasto è stato gestito (il chiamante deve interrompere il proprio keydown).
 */
export function trapTabKey(event: KeyboardEvent, root: ParentNode): boolean {
  if (event.key !== "Tab") return false;
  const layer = root.querySelector<HTMLElement>(OVERLAY_SELECTOR);
  if (!layer) return false;
  const focusables = Array.from(layer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0
  );
  if (focusables.length === 0) return false;
  event.preventDefault();
  const active = document.activeElement as HTMLElement | null;
  const index = active ? focusables.indexOf(active) : -1;
  const next = event.shiftKey
    ? index <= 0
      ? focusables.length - 1
      : index - 1
    : index === -1 || index >= focusables.length - 1
      ? 0
      : index + 1;
  focusables[next].focus();
  return true;
}

/** Tiene allineati lang del documento, dataset diagnostico e titolo localizzato. */
export function applyDocumentLanguage(
  lang: string,
  options: { datasetKey: string; title: string }
): void {
  document.documentElement.lang = lang;
  document.documentElement.dataset[options.datasetKey] = lang;
  document.title = options.title;
}

/* ------------------------------------------------------------ toast */

const toastTimers = new WeakMap<HTMLElement, number>();

/** Mostra il toast `#toast` per `durationMs` (default 3200 ms) e riavvia il timer. */
export function showToast(root: ParentNode, message: string, durationMs = 3200): void {
  const element = root.querySelector<HTMLElement>("#toast");
  if (!element) return;
  element.textContent = message;
  element.classList.add("show");
  const previous = toastTimers.get(element);
  if (previous) window.clearTimeout(previous);
  toastTimers.set(
    element,
    window.setTimeout(() => {
      element.classList.remove("show");
      toastTimers.delete(element);
    }, durationMs)
  );
}

export function hideToast(root: ParentNode): void {
  const element = root.querySelector<HTMLElement>("#toast");
  if (!element) return;
  element.classList.remove("show");
  const previous = toastTimers.get(element);
  if (previous) window.clearTimeout(previous);
  toastTimers.delete(element);
}

/* ------------------------------------------------------------ joystick virtuale touch */

export interface VirtualJoystickOptions {
  /** Area del joystick (riceve i pointer event). */
  root: HTMLElement;
  /** Pomello che segue il dito. */
  knob: HTMLElement;
  /** Direzione normalizzata: x a destra, y in avanti, entrambi in [-1, 1]. */
  onChange: (x: number, y: number) => void;
}

/**
 * Joystick virtuale per touch: pointer capture, pomello limitato al cerchio
 * del 38% del raggio e ritorno a riposo al rilascio. Restituisce la funzione di
 * smontaggio (rimuove i listener e azzera la direzione).
 */
export function bindVirtualJoystick({ root, knob, onChange }: VirtualJoystickOptions): () => void {
  let pointerId: number | null = null;

  const move = (event: PointerEvent): void => {
    if (pointerId !== event.pointerId) return;
    const rect = root.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    const radius = rect.width * 0.38;
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    const x = (dx * scale) / radius;
    const y = (-dy * scale) / radius;
    knob.style.transform = `translate(${x * radius}px, ${-y * radius}px)`;
    onChange(x, y);
  };

  const stop = (event?: PointerEvent): void => {
    if (event && event.pointerId !== pointerId) return;
    pointerId = null;
    knob.style.transform = "translate(0, 0)";
    onChange(0, 0);
  };

  const down = (event: PointerEvent): void => {
    event.preventDefault();
    pointerId = event.pointerId;
    root.setPointerCapture(event.pointerId);
    move(event);
  };

  root.addEventListener("pointerdown", down);
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", stop);
  root.addEventListener("pointercancel", stop);

  return () => {
    if (pointerId !== null) stop();
    else onChange(0, 0);
    root.removeEventListener("pointerdown", down);
    root.removeEventListener("pointermove", move);
    root.removeEventListener("pointerup", stop);
    root.removeEventListener("pointercancel", stop);
  };
}

/* ------------------------------------------------------------ overlay contesto WebGL */

export interface ContextOverlayTexts {
  busyTitle: string;
  busyBody: string;
  missingTitle: string;
  missing: string;
  reloadHint: string;
  reload: string;
}

/** Overlay `#gpu-overlay` per contesto WebGL perso, reload automatico o WebGL assente. */
export function showContextOverlay(
  container: HTMLElement,
  kind: "lost" | "reload" | "unsupported",
  texts: ContextOverlayTexts
): void {
  const title = kind === "unsupported" ? texts.missingTitle : texts.busyTitle;
  const body = kind === "unsupported" ? texts.missing : kind === "reload" ? texts.reloadHint : texts.busyBody;
  container.hidden = false;
  container.innerHTML = `<div class="context-card" role="alertdialog" aria-modal="true" aria-labelledby="gpu-overlay-title" tabindex="-1"><h2 id="gpu-overlay-title">${esc(title)}</h2><p>${esc(body)}</p>${
    kind === "reload"
      ? `<button class="button button-primary" type="button" data-gpu-reload>${esc(texts.reload)}</button>`
      : ""
  }</div>`;
  const button = container.querySelector<HTMLButtonElement>("[data-gpu-reload]");
  button?.addEventListener("click", () => window.location.reload());
  (button ?? container.querySelector<HTMLElement>(".context-card"))?.focus();
}

export function hideContextOverlay(container: HTMLElement): void {
  container.hidden = true;
  container.innerHTML = "";
}
