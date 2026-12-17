import * as THREE from "three";

/**
 * Environment map per capitolo (blender/render_env.py → public/art/env-*.webp).
 *
 * La mappa equirettangolare viene filtrata con PMREMGenerator e assegnata a
 * scene.environment: vetri, metalli, acqua e pietra bagnata riflettono il
 * cielo del capitolo. Sui profili mobile si riduce prima a `maxWidth` (es.
 * 512×256) per risparmiare decodifica e upload; se il file manca (build senza
 * Blender, offline) la scena resta identica a prima.
 */
let pmrem: THREE.PMREMGenerator | null = null;
let currentTexture: THREE.Texture | null = null;
let currentId = "";
let token = 0;

export function applyEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  chapterId: string,
  maxWidth = 1024
): void {
  if (chapterId === currentId) return;
  currentId = chapterId;
  const my = ++token;
  const url = `${import.meta.env.BASE_URL}art/env-${chapterId}.webp`;
  new THREE.TextureLoader().load(
    url,
    (texture) => {
      if (my !== token) {
        texture.dispose();
        return;
      }
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      let source: THREE.Texture = texture;
      const image = texture.image as { width?: number; height?: number } | undefined;
      if (maxWidth > 0 && image?.width && image.width > maxWidth && typeof document !== "undefined") {
        try {
          const width = maxWidth;
          const height = Math.max(1, Math.round((maxWidth * (image.height || image.width / 2)) / image.width));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(texture.image as CanvasImageSource, 0, 0, width, height);
            source = new THREE.CanvasTexture(canvas);
            source.mapping = THREE.EquirectangularReflectionMapping;
            source.colorSpace = THREE.SRGBColorSpace;
            texture.dispose();
          }
        } catch {
          source = texture;
        }
      }
      if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
      const target = pmrem.fromEquirectangular(source);
      source.dispose();
      currentTexture?.dispose();
      currentTexture = target.texture;
      scene.environment = currentTexture;
      // Discreta: illumina i riflessi senza appiattire il lavoro delle luci.
      scene.environmentIntensity = 0.55;
    },
    undefined,
    () => {
      // nessuna mappa per questo capitolo: si resta sulla sola luce diretta
      if (my === token) currentId = "";
    }
  );
}

export function disposeEnvironment(scene: THREE.Scene): void {
  token += 1;
  currentId = "";
  scene.environment = null;
  currentTexture?.dispose();
  currentTexture = null;
  pmrem?.dispose();
  pmrem = null;
}
