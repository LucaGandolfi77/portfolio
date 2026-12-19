/* Cena della Ditta 2026 — asset loader */

const ROOT = 'assets/generated/';

export const MANIFEST = {
  backgrounds: {
    hub: ROOT + 'bg/hub.webp',
    table: ROOT + 'bg/table.webp',
    throw: ROOT + 'bg/throw.webp',
    raffle: ROOT + 'bg/raffle.webp',
    runway: ROOT + 'bg/runway.webp',
    dj: ROOT + 'bg/dj.webp',
    bar: ROOT + 'bg/bar.webp',
    gifts: ROOT + 'bg/gifts.webp',
    photo: ROOT + 'bg/photo.webp',
    kitchen: ROOT + 'bg/kitchen.webp'
  },
  chars: {
    classic_front: ROOT + 'chars/player_classic_front.webp',
    classic_back: ROOT + 'chars/player_classic_back.webp',
    elegant_front: ROOT + 'chars/player_elegant_front.webp',
    elegant_back: ROOT + 'chars/player_elegant_back.webp',
    sweater_front: ROOT + 'chars/player_sweater_front.webp',
    sweater_back: ROOT + 'chars/player_sweater_back.webp',
    boss: ROOT + 'chars/boss.webp',
    host: ROOT + 'chars/host.webp',
    waiter: ROOT + 'chars/waiter.webp',
    dj: ROOT + 'chars/dj.webp',
    colleague: ROOT + 'chars/colleague.webp',
    photographer: ROOT + 'chars/photographer.webp',
    zia: ROOT + 'chars/zia.webp'
  },
  props: {
    table: ROOT + 'props/table.webp',
    chair: ROOT + 'props/chair.webp',
    bottle: ROOT + 'props/bottle.webp',
    panettone_box: ROOT + 'props/panettone_box.webp',
    speaker: ROOT + 'props/speaker.webp',
    tree: ROOT + 'props/tree.webp',
    tray: ROOT + 'props/tray.webp',
    camera: ROOT + 'props/camera.webp'
  },
  items: {
    panettone: ROOT + 'items/panettone.webp',
    ticket: ROOT + 'items/ticket.webp',
    tortelli: ROOT + 'items/tortelli.webp',
    gift: ROOT + 'items/gift.webp',
    gift_green: ROOT + 'items/gift_green.webp',
    gift_gold: ROOT + 'items/gift_gold.webp',
    gift_blue: ROOT + 'items/gift_blue.webp',
    gift_cream: ROOT + 'items/gift_cream.webp',
    flute: ROOT + 'items/flute.webp'
  },
  powerups: {
    plate: ROOT + 'powerups/plate.webp',
    spumante: ROOT + 'powerups/spumante.webp',
    espresso: ROOT + 'powerups/espresso.webp',
    mistletoe: ROOT + 'powerups/mistletoe.webp'
  }
};

const cache = new Map();
const progressListeners = [];
let loading = null;
let progress = 0;

function loadImage(path) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      console.warn('[CDD] missing asset', path);
      resolve(null);
    };
    img.src = path;
  });
}

function flatten() {
  const items = [];
  for (const group of ['backgrounds', 'chars', 'props', 'items', 'powerups']) {
    for (const [id, path] of Object.entries(MANIFEST[group])) {
      items.push({ group, id, path });
    }
  }
  return items;
}

function emit() {
  for (const listener of progressListeners) {
    try { listener(progress); } catch (e) { /* noop */ }
  }
}

export const Assets = {
  load() {
    if (loading) return loading;
    const items = flatten();
    let done = 0;
    progress = 0;
    emit();
    loading = Promise.all(items.map((entry) =>
      loadImage(entry.path).then((img) => {
        cache.set(entry.group + ':' + entry.id, img);
        done++;
        progress = done / items.length;
        emit();
        return img;
      })
    )).then(() => {
      progress = 1;
      emit();
      console.log('[CDD] assets loaded', done + '/' + items.length);
      return cache;
    });
    return loading;
  },
  onProgress(listener) {
    if (typeof listener === 'function') progressListeners.push(listener);
  },
  getProgress() { return progress; },
  img(group, id) { return cache.get(group + ':' + id) || null; },
  bg(id) { return cache.get('backgrounds:' + id) || null; },
  char(id) { return cache.get('chars:' + id) || null; },
  prop(id) { return cache.get('props:' + id) || null; },
  item(id) { return cache.get('items:' + id) || null; },
  power(id) { return cache.get('powerups:' + id) || null; }
};
