// Preloads high-resolution Blender-rendered 2.5D PNG sprite sheets & breakable props with cached hit-flash sheets.

const ASSET_MANIFEST = {
  player_bat: { src: 'assets/player_bat.png', dirs: 16, frames: 6, cellW: 160, cellH: 160 },
  player_katana: { src: 'assets/player_katana.png', dirs: 16, frames: 6, cellW: 160, cellH: 160 },
  player: { src: 'assets/player.png', dirs: 16, frames: 6, cellW: 160, cellH: 160 },
  bouncer_classic: { src: 'assets/bouncer_classic.png', dirs: 8, frames: 6, cellW: 176, cellH: 176, makeFlash: true },
  bouncer_enforcer: { src: 'assets/bouncer_enforcer.png', dirs: 8, frames: 6, cellW: 176, cellH: 176, makeFlash: true },
  bouncer_master: { src: 'assets/bouncer_master.png', dirs: 8, frames: 6, cellW: 176, cellH: 176, makeFlash: true },
  bouncer_vip: { src: 'assets/bouncer_vip.png', dirs: 8, frames: 6, cellW: 192, cellH: 192, makeFlash: true },
  bouncer_tracksuit: { src: 'assets/bouncer_tracksuit.png', dirs: 8, frames: 6, cellW: 176, cellH: 176, makeFlash: true },
  bouncer_chef: { src: 'assets/bouncer_chef.png', dirs: 8, frames: 6, cellW: 192, cellH: 192, makeFlash: true },
  bouncer_biker: { src: 'assets/bouncer_biker.png', dirs: 8, frames: 6, cellW: 176, cellH: 176, makeFlash: true },
  bouncer_samurai: { src: 'assets/bouncer_samurai.png', dirs: 8, frames: 6, cellW: 192, cellH: 192, makeFlash: true },
  bouncer_titan: { src: 'assets/bouncer_titan.png', dirs: 8, frames: 6, cellW: 208, cellH: 208, makeFlash: true },
  bouncer_boss: { src: 'assets/bouncer_boss.png', dirs: 8, frames: 6, cellW: 240, cellH: 240, makeFlash: true },
  pickups: { src: 'assets/pickups.png', dirs: 1, frames: 4, cellW: 128, cellH: 128 },
  prop_bollard: { src: 'assets/prop_bollard.png' },
  prop_crate: { src: 'assets/prop_crate.png', makeFlash: true },
  prop_barrel: { src: 'assets/prop_barrel.png', makeFlash: true },
  prop_table: { src: 'assets/prop_table.png', makeFlash: true },
  prop_planter: { src: 'assets/prop_planter.png', makeFlash: true },
  prop_velvet_h: { src: 'assets/prop_velvet_h.png' },
  prop_velvet_v: { src: 'assets/prop_velvet_v.png' },
  prop_van_h: { src: 'assets/prop_van_h.png' },
  prop_van_v: { src: 'assets/prop_van_v.png' },
};

function createWhiteFlashCanvas(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function loadImage(src, retries = 3) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (left > 0) {
          setTimeout(() => attempt(left - 1), 160 * (retries - left + 1));
        } else {
          reject(new Error(`Failed to load asset: ${src}`));
        }
      };
      img.src = left < retries ? `${src}?r=${retries - left}` : src;
    };
    attempt(retries);
  });
}

export class AssetStore {
  constructor() {
    this.items = {};
    this.loaded = false;
  }

  async loadAll(onProgress) {
    const entries = Object.entries(ASSET_MANIFEST);
    let done = 0;
    await Promise.all(
      entries.map(async ([key, meta]) => {
        const img = await loadImage(meta.src);
        const record = { ...meta, img, flash: null };
        if (meta.makeFlash) {
          record.flash = createWhiteFlashCanvas(img);
        }
        this.items[key] = record;
        done += 1;
        if (onProgress) onProgress(done / entries.length);
      })
    );
    this.loaded = true;
    return this;
  }

  get(key) {
    return this.items[key];
  }
}

export function angleToDirIndex(angle, numDirs) {
  const tau = Math.PI * 2;
  let norm = angle % tau;
  if (norm < 0) norm += tau;
  return Math.round((norm / tau) * numDirs) % numDirs;
}
