import type { Chapter, CharacterId, Hotspot, SignalCode, StoryScene } from "../data/types";

/**
 * Interfaccia comune fra il mondo 3D (src/world/world.ts) e la modalità
 * manga 2D (src/manga/MangaStage.ts). L'app (src/ui/app.ts) parla solo con
 * questo contratto: stessa storia, stessi salvataggi, stessa UI.
 */
export interface StageCallbacks {
  /** Hotspot più vicino (solo 3D: nel manga si tocca direttamente). */
  onNearby?: (hotspot: Hotspot | null) => void;
  /** Hotspot attivato direttamente (tap/click/Invio su un cartiglio). */
  onHotspot?: (hotspot: Hotspot) => void;
  /** WebGL context perso (solo 3D). */
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export interface GameStage {
  readonly kind: "3d" | "manga";
  loadChapter(chapter: Chapter, hotspots: Hotspot[]): void;
  setHotspots(hotspots: Hotspot[]): void;
  setInputEnabled(enabled: boolean): void;
  clearInput(): void;
  focusDialogue(character: CharacterId | null): void;
  clearDialogueFocus(): void;
  punchRewind(): void;
  setPhotoMode(enabled: boolean): void;
  captureFrame(): string | null;
  update(dt: number): void;
  isMoving(): boolean;
  dispose(): void;
  setJoystick(x: number, z: number): void;
  /** Cambia ambiente: isola all'aperto o sala della luce (lente di Fresnel). */
  setScene(scene: StoryScene): void;
  /** Riproduce il segnale della lingua dei lampi (1 lungo / 2 / 3 lampi). */
  playFlashSignal(code: SignalCode, correct?: boolean): void;
  /** Aggiorna le etichette localizzate senza ricaricare la scena (manga). */
  refreshLanguage?(): void;
}
