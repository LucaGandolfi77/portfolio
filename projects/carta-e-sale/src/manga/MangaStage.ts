import type { Chapter, CharacterId, Hotspot, Lang, SignalCode, StoryScene } from "../data/types";
import { t } from "../data/strings";
import type { GameStage, StageCallbacks } from "../game/stage";
import { INSERT_PLATES, plateAnchor, plateForChapter } from "./plates";
import { mangaAsset } from "./sprites";

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function pageLang(): Lang {
  return typeof document !== "undefined" && document.documentElement.lang === "en" ? "en" : "it";
}

/** Paesaggio a inchiostro disegnato in SVG: fallback se una tavola non arriva. */
const FALLBACK_SVG = `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  <rect width="1600" height="900" fill="#f4f0e4"/>
  <g fill="none" stroke="#121213" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M0 640 Q240 610 480 634 T960 630 T1600 640" stroke-width="3"/>
    <path d="M0 690 Q280 660 560 682 T1120 678 T1600 690"/>
    <path d="M0 760 Q320 730 640 748 T1280 744 T1600 756" stroke-width="2"/>
    <path d="M640 640 L700 250 Q780 218 860 250 L905 640 Z" fill="#f4f0e4"/>
    <path d="M660 480 L888 480 M674 350 L876 350"/>
    <path d="M690 250 L690 200 M870 250 L870 200 M668 200 L892 200 L892 250 L668 250 Z"/>
    <path d="M700 200 L780 130 L860 200" fill="#f4f0e4"/>
    <circle cx="780" cy="222" r="20" fill="#f4f0e4"/>
    <path d="M700 250 L480 200 M700 220 L470 90" stroke-width="2"/>
    <path d="M180 640 L210 540 L340 520 L380 640" fill="#f4f0e4"/>
    <path d="M195 540 L260 470 L362 520" fill="#f4f0e4"/>
    <path d="M1090 640 L1120 560 L1320 540 L1350 640" fill="#f4f0e4"/>
    <path d="M1105 560 L1200 490 L1335 540" fill="#f4f0e4"/>
    <rect x="1140" y="580" width="30" height="42"/>
    <rect x="1250" y="580" width="46" height="34"/>
    <path d="M410 380 q20 -20 40 0 q20 -20 40 0 M1010 300 q16 -16 32 0 q16 -16 32 0 M520 250 q14 -14 28 0 q14 -14 28 0"/>
    <path d="M120 620 L260 620 M230 620 L230 560 M260 620 L260 560 M220 560 L270 560"/>
  </g>
  <g fill="#121213">
    <circle cx="780" cy="222" r="8"/>
    <path d="M760 560 L790 560 L786 610 L764 610 Z"/>
    <path d="M1130 630 L1140 610 L1250 604 L1274 620 L1260 632 Z"/>
  </g>
  <text x="800" y="840" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="30" fill="#121213" opacity=".75">Isola di Sale · inchiostro</text>
</svg>`;

/**
 * Modalità manga: una tavola per capitolo, hotspot come cartigli a inchiostro,
 * nessun WebGL né Three.js. Riceve lo stesso contratto di World (GameStage).
 */
export class MangaStage implements GameStage {
  readonly kind = "manga" as const;
  private readonly container: HTMLElement;
  private readonly callbacks: StageCallbacks;
  private chapter: Chapter | null = null;
  private hotspots: Hotspot[] = [];
  private inputEnabled = true;
  private photoMode = false;
  private scene: StoryScene = "exterior";
  private plateImg: HTMLImageElement | null = null;
  private hotspotsEl: HTMLElement | null = null;
  private rewindTimer = 0;
  private flashTimers: number[] = [];

  constructor(container: HTMLElement, callbacks: StageCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.container.classList.add("manga-stage");
    this.container.hidden = false;
    this.container.addEventListener("click", this.onClick);
  }

  private onClick = (event: Event): void => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-manga-hotspot]");
    if (!target || !this.inputEnabled || this.photoMode) return;
    const id = target.dataset.mangaHotspot;
    const hotspot = this.hotspots.find((entry) => entry.id === id);
    if (hotspot) this.callbacks.onHotspot?.(hotspot);
  };

  loadChapter(chapter: Chapter, hotspots: Hotspot[]): void {
    this.chapter = chapter;
    this.hotspots = hotspots;
    this.scene = "exterior";
    this.clearFlash();
    this.container.classList.remove("is-rewinding", "is-dialogue", "is-fallback", "is-loaded", "is-lamp-room");
    this.render();
  }

  private captionText(): string {
    if (!this.chapter) return "";
    const lang = pageLang();
    return this.scene === "lampRoom" ? t(lang, "lampRoomCaption") : this.chapter.location[lang];
  }

  private render(): void {
    if (!this.chapter) return;
    const chapter = this.chapter;
    const lampRoom = this.scene === "lampRoom";
    const plate = lampRoom ? null : plateForChapter(chapter.id);
    const file = lampRoom ? INSERT_PLATES.lens : plate!.file;
    const src = mangaAsset(file);
    this.container.dataset.chapter = chapter.id;
    this.container.dataset.weather = chapter.weather;
    this.container.dataset.scene = this.scene;
    this.container.classList.toggle("is-lamp-room", lampRoom);
    const sfx = lampRoom
      ? ""
      : (plate!.sfx ?? [])
          .map(
            (item) =>
              `<span class="manga-sfx" style="left:${item.x}%;top:${item.y}%;transform:translate(-50%,-50%) rotate(${item.rotate}deg)">${esc(item.text)}</span>`
          )
          .join("");
    this.container.innerHTML = `<div class="manga-plate">
        <img class="manga-plate-img" src="${esc(src)}" alt="" decoding="async" draggable="false">
        <div class="manga-plate-fallback" aria-hidden="true">${FALLBACK_SVG}</div>
      </div>
      <div class="manga-screen" aria-hidden="true"></div>
      <div class="manga-sfx-layer" aria-hidden="true">${sfx}</div>
      <div class="manga-caption" aria-hidden="true">
        <span class="manga-caption-no">${lampRoom ? "✦" : String(chapter.number).padStart(2, "0")}</span>
        <b>${esc(this.captionText())}</b>
      </div>
      <div class="manga-hotspots" data-manga-hotspots></div>`;
    this.plateImg = this.container.querySelector<HTMLImageElement>(".manga-plate-img");
    this.hotspotsEl = this.container.querySelector<HTMLElement>("[data-manga-hotspots]");
    const img = this.plateImg;
    if (img) {
      if (img.complete && img.naturalWidth > 0) this.container.classList.add("is-loaded");
      img.addEventListener("load", () => this.container.classList.add("is-loaded"));
      img.addEventListener("error", () => {
        this.container.classList.remove("is-loaded");
        this.container.classList.add("is-fallback");
      });
    }
    this.renderHotspots();
    this.applyState();
  }

  private renderHotspots(): void {
    if (!this.hotspotsEl || !this.chapter) return;
    if (this.scene === "lampRoom") {
      this.hotspotsEl.innerHTML = "";
      return;
    }
    const chapter = this.chapter;
    const lang = pageLang();
    const anchored: string[] = [];
    const overflow: string[] = [];
    for (const hotspot of this.hotspots) {
      const anchor = plateAnchor(chapter.id, hotspot.id);
      const label = esc(hotspot.label[lang]);
      const hint = esc(hotspot.hint[lang]);
      const kind = hotspot.kind ?? "talk";
      // Verso il bordo destro il cartiglio si apre a sinistra del segnaposto.
      const side = anchor && anchor.x > 55 ? " is-left" : "";
      const button = `<button type="button" class="manga-hotspot kind-${kind}${side}" data-manga-hotspot="${esc(hotspot.id)}" aria-label="${label}: ${hint}"><span class="manga-hotspot-mark" aria-hidden="true"></span><span class="manga-hotspot-label"><b>${label}</b><small>${hint}</small></span></button>`;
      if (anchor) {
        anchored.push(
          button.replace(
            'class="manga-hotspot',
            `style="left:${anchor.x}%;top:${anchor.y}%" class="manga-hotspot`
          )
        );
      } else {
        overflow.push(button.replace('class="manga-hotspot', 'class="manga-hotspot is-chip'));
      }
    }
    this.hotspotsEl.innerHTML = `${anchored.join("")}${
      overflow.length
        ? `<div class="manga-overflow" role="group" aria-label="${lang === "it" ? "Altri luoghi" : "Other places"}">${overflow.join("")}</div>`
        : ""
    }`;
  }

  private applyState(): void {
    this.container.classList.toggle("is-locked", !this.inputEnabled || this.photoMode);
    this.container.classList.toggle("is-photo", this.photoMode);
    this.hotspotsEl?.toggleAttribute("inert", !this.inputEnabled || this.photoMode);
  }

  setHotspots(hotspots: Hotspot[]): void {
    this.hotspots = hotspots;
    this.renderHotspots();
    this.applyState();
  }

  /** Cambio lingua a partita in corso: didascalia e cartigli senza ricaricare la tavola. */
  refreshLanguage(): void {
    if (!this.chapter) return;
    const caption = this.container.querySelector<HTMLElement>(".manga-caption b");
    if (caption) caption.textContent = this.captionText();
    this.renderHotspots();
    this.applyState();
  }

  /** Sala della luce: la tavola diventa la lente di Fresnel, senza cartigli. */
  setScene(scene: StoryScene): void {
    const next = scene === "lampRoom" ? "lampRoom" : "exterior";
    if (next === this.scene) return;
    this.scene = next;
    if (!this.chapter) return;
    this.container.classList.remove("is-rewinding");
    this.render();
    this.applyState();
  }

  private clearFlash(): void {
    for (const timer of this.flashTimers) window.clearTimeout(timer);
    this.flashTimers = [];
    this.container.classList.remove("is-firing");
    this.container.querySelector(".manga-flash-layer")?.remove();
  }

  /**
   * Lingua dei lampi: 1 lampo lungo, 2 o 3 lampi brevi. Con reduced motion
   * i lampi restano accesi senza lampeggiare (niente strobo).
   */
  playFlashSignal(code: SignalCode, correct = true): void {
    this.clearFlash();
    const count = code === "one" ? 1 : code === "two" ? 2 : 3;
    const long = code === "one";
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const layer = document.createElement("div");
    layer.className = `manga-flash-layer${long ? " is-long" : ""}${reduced ? " is-static" : ""}${
      correct ? "" : " is-wrong"
    }`;
    layer.dataset.flash = code;
    layer.setAttribute("aria-hidden", "true");
    let lamps = "";
    for (let index = 0; index < count; index += 1) {
      lamps += `<span class="manga-flash-lamp" style="--i:${index}"></span>`;
    }
    layer.innerHTML = `<div class="manga-flash-bulbs">${lamps}</div><span class="manga-flash-word">${esc(
      t(pageLang(), "flashSent")
    )}</span>`;
    this.container.appendChild(layer);
    this.container.classList.add("is-firing");
    const duration = reduced ? 1300 : long ? 1100 : count * 330 + 300;
    this.flashTimers.push(
      window.setTimeout(() => {
        layer.remove();
        this.container.classList.remove("is-firing");
      }, duration)
    );
  }

  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    this.applyState();
  }

  clearInput(): void {
    /* nessun input da azzerare nel manga */
  }

  focusDialogue(character: CharacterId | null): void {
    this.container.classList.toggle("is-dialogue", Boolean(character));
    if (character) this.container.dataset.speaker = character;
    else delete this.container.dataset.speaker;
  }

  clearDialogueFocus(): void {
    this.focusDialogue(null);
  }

  punchRewind(): void {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduced) return;
    if (this.rewindTimer) window.clearTimeout(this.rewindTimer);
    this.container.classList.remove("is-rewinding");
    void this.container.offsetWidth;
    this.container.classList.add("is-rewinding");
    this.rewindTimer = window.setTimeout(() => {
      this.container.classList.remove("is-rewinding");
      this.rewindTimer = 0;
    }, 900);
  }

  setPhotoMode(enabled: boolean): void {
    this.photoMode = enabled;
    this.applyState();
  }

  /** "Strappa la tavola": PNG della tavola corrente con cornice a inchiostro. */
  captureFrame(): string | null {
    const width = 1600;
    const height = 900;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#f4f0e4";
    ctx.fillRect(0, 0, width, height);
    const img = this.plateImg;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, 0, 0, width, height);
    } else if (this.chapter) {
      ctx.fillStyle = "#121213";
      ctx.font = "700 96px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(this.chapter.title[pageLang()], width / 2, height / 2);
      ctx.textAlign = "start";
    }
    // cornice a inchiostro
    ctx.strokeStyle = "#121213";
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, width - 36, height - 36);
    if (this.chapter) {
      ctx.fillStyle = "#121213";
      ctx.font = "italic 600 34px Georgia, serif";
      ctx.fillText(`${String(this.chapter.number).padStart(2, "0")} · ${this.chapter.title[pageLang()]}`, 46, height - 44);
      ctx.beginPath();
      ctx.arc(width - 86, height - 82, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f4f0e4";
      ctx.font = "bold 38px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("漫", width - 86, height - 84);
      ctx.textAlign = "start";
      ctx.textBaseline = "alphabetic";
    }
    return canvas.toDataURL("image/png");
  }

  update(_dt: number): void {
    /* le tavole manga sono statiche: nessun loop di simulazione */
  }

  isMoving(): boolean {
    return false;
  }

  setJoystick(_x: number, _z: number): void {
    /* nessun joystick nel manga */
  }

  dispose(): void {
    if (this.rewindTimer) window.clearTimeout(this.rewindTimer);
    this.rewindTimer = 0;
    this.clearFlash();
    this.container.removeEventListener("click", this.onClick);
    this.container.innerHTML = "";
    this.container.classList.remove(
      "is-rewinding",
      "is-dialogue",
      "is-fallback",
      "is-loaded",
      "is-locked",
      "is-photo",
      "is-lamp-room"
    );
    delete this.container.dataset.chapter;
    delete this.container.dataset.weather;
    delete this.container.dataset.speaker;
    delete this.container.dataset.scene;
    this.plateImg = null;
    this.hotspotsEl = null;
    this.chapter = null;
    this.hotspots = [];
  }
}
