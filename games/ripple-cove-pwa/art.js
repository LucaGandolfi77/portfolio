/*
 * Ripple Cove — Blender art manifest and tiny image loader.
 *
 * All generated sprites live under assets/generated/. The game falls back to
 * the original procedural canvas art whenever an image has not loaded yet, so
 * a slow connection never blocks fishing.
 */

import { FISH } from "./fish-rules.js";

const BASE = new URL(".", import.meta.url);
const IMAGES = new Map();

function url(path) {
  return new URL(path, BASE).href;
}

export function fishSrc(id) {
  return url(`assets/generated/fish/${id}.webp`);
}

export function itemSrc(kind, id) {
  const prefix = {
    rods: "rod",
    boats: "boat",
    baits: "bait",
    furniture: "furn",
    extras: "extra",
    merchant: "merchant",
  }[kind] || kind;
  return url(`assets/generated/items/${prefix}-${id}.webp`);
}

export function sceneSrc(name) {
  return url(`assets/generated/scenes/${name}.webp`);
}

export function imageFor(src) {
  let img = IMAGES.get(src);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = src;
    IMAGES.set(src, img);
  }
  return img;
}

export function imageReady(src) {
  const img = IMAGES.get(src);
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

export function imgTag(src, className = "", alt = "") {
  return `<img class="${className}" src="${src}" alt="${alt}" loading="lazy" decoding="async">`;
}

export function preload(src) {
  const img = imageFor(src);
  if (img.complete) return Promise.resolve(img);
  return new Promise((resolve) => {
    const done = () => resolve(img);
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
  });
}

export function preloadMany(sources) {
  return Promise.allSettled([...new Set(sources)].map(preload));
}

export function locationSources(loc) {
  return [
    sceneSrc(`shore-${loc}`),
    sceneSrc(`foreground-${loc}`),
    sceneSrc("cabin-interior"),
    ...FISH.filter((f) => f.loc === loc && !f.legend).slice(0, 12).map((f) => fishSrc(f.id)),
  ];
}

export function itemSources() {
  const ids = [
    "rod-bamboo", "rod-telescopic", "rod-carbon", "rod-pro", "rod-legend",
    "boat-none", "boat-rowboat", "boat-motor", "boat-sail",
    "bait-worm", "bait-corn", "bait-dough", "bait-glow", "bait-roe",
    "furn-chair", "furn-lamp", "furn-books", "furn-rug", "furn-stove",
    "furn-aquarium", "furn-cat",
    "extra-hat", "extra-gloves", "extra-binoculars", "extra-wetsuit", "extra-clover",
    "merchant-purse", "merchant-hook", "merchant-map",
  ];
  return ids.map((id) => url(`assets/generated/items/${id}.webp`));
}

/*
 * Preload the current location, the gear icons and a few likely fish. The
 * remaining 80+ fish load lazily when the fishopedia or catch card needs them.
 */
export function preloadGame(loc = "river") {
  return preloadMany([...locationSources(loc), ...itemSources()]);
}
