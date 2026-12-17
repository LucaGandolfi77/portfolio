import * as THREE from "three";

/**
 * Environment map per capitolo (blender/render_env.py → public/art/env-*.webp).
 *
 * La mappa equirettangolare viene filtrata con PMREMGenerator e assegnata a
 * scene.environment: vetri, metalli, acqua e pietra bagnata riflettono il
 * cielo del capitolo. Facoltativa: se il file manca (build senza Blender,
 * offline) la scena resta identica a prima.
 */
let pmrem: THREE.PMREMGenerator | null = null;
let currentTexture: THREE.Texture | null = null;
let currentId = "";
let token = 0;

export function applyEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  chapterId: string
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
      if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
      const target = pmrem.fromEquirectangular(texture);
      texture.dispose();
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
