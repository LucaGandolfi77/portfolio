import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { STR } from "../js/config.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, "..");
const read = (file) => readFileSync(join(APP, file), "utf8");

const html = read("index.html");
const ui = read("js/ui.js");
const main = read("js/main.js");
const css = [
  read("css/app.css"),
  read("../_shared/tokens.css"),
  read("../_shared/base.css"),
  read("../_shared/shell.css")
].join("\n");

function attrs(source) {
  const out = {};
  for (const match of source.matchAll(/([A-Za-z_:][\w:.-]*)="([^"]*)"/g)) out[match[1]] = match[2];
  return out;
}

function localAsset(ref) {
  if (!ref || /^(?:[a-z]+:|\/\/|#)/i.test(ref)) return null;
  const clean = ref.split("?")[0].split("#")[0];
  return clean ? resolve(APP, clean) : null;
}

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
const htmlKeys = [...html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)].map(
  (match) => match[1]
);

test("index.html: structure, meta and accessibility basics", () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/i);
  assert.match(html, /<meta name="theme-color" content="#070a1f">/);
  assert.match(html, /<meta name="color-scheme" content="dark light">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/morse\/index\.html">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<noscript>/);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="morse-converter"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="en,it"/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|top_buttons\.js/i);
  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="button"|type="submit"/, `button without type: ${raw.trim()}`);
  }
  for (const [raw] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(raw, /\brel="[^"]*noopener/, `target blank without noopener: ${raw}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "inline handlers are not allowed");
});

test("index.html: unique ids and JS references exist", () => {
  const all = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(all).size, all.length, "duplicate ids");

  const dynamicIds = new Set(['trainGuess', 'trainCheck', 'trainFeedback', 'dictPlay', 'dictGuess', 'dictCheck', 'speedPrompt', 'speedGuess', 'speedStart', 'speedScore', 'speedTime']);
  const refs = new Set();
  for (const source of [ui, main]) {
    for (const match of source.matchAll(/\$\(['"]([\w-]+)['"]\)/g)) refs.add(match[1]);
    for (const match of source.matchAll(/getElementById\(['"]([\w-]+)['"]\)/g)) refs.add(match[1]);
  }
  const missing = [...refs].filter((id) => !ids.has(id) && !dynamicIds.has(id)).sort();
  assert.deepEqual(missing, [], `ids used by JS but missing in HTML: ${missing.join(", ")}`);
  for (const match of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const id of match[1].split(/\s+/)) assert.ok(ids.has(id), `ARIA reference to missing id: ${id}`);
  }
});

test("local assets, manifest and offline shell", () => {
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === "script" ? map.src : map.href;
    if (!ref) continue;
    if (tag === "link" && map.rel && !/stylesheet|manifest|icon|apple-touch-icon/.test(map.rel)) continue;
    const file = localAsset(ref);
    assert.ok(file, `remote asset not allowed: ${ref}`);
    assert.ok(existsSync(file) && statSync(file).isFile(), `missing asset: ${ref}`);
  }
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./index.html");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.theme_color, "#070a1f");
  assert.equal(manifest.background_color, "#070a1f");
  assert.match(manifest.description, /Morse/i);
  for (const icon of manifest.icons) {
    assert.ok(existsSync(localAsset(icon.src)), `missing icon: ${icon.src}`);
  }

  const sw = read("sw.js");
  assert.match(sw, /const __VERSIONED_APP_ID = "morse-converter"/);
  const list = sw.match(/const ASSETS = \[([\s\S]*?)\];/);
  assert.ok(list, "SW ASSETS list missing");
  const listed = new Set([...list[1].matchAll(/'([^']+)'/g)].map((match) => posix.normalize(match[1])));
  const expected = new Set();
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === "script" ? map.src : map.href;
    if (!ref) continue;
    if (tag === "link" && map.rel && !/stylesheet|manifest|icon|apple-touch-icon/.test(map.rel)) continue;
    expected.add(posix.normalize(ref));
  }
  const modules = ["js/main.js"];
  const seen = new Set();
  while (modules.length) {
    const rel = modules.pop();
    if (seen.has(rel)) continue;
    seen.add(rel);
    expected.add(rel);
    for (const match of read(rel).matchAll(/from\s+'(\.\.?\/[^']+)'/g)) {
      modules.push(posix.normalize(posix.join(posix.dirname(rel), match[1])));
    }
  }
  for (const asset of expected) {
    assert.ok(listed.has(asset), `asset missing from SW ASSETS: ${asset}`);
    const file = localAsset(asset);
    assert.ok(file && existsSync(file), `asset referenced but missing: ${asset}`);
  }
});

test("CSS covers HTML/JS classes and liquid glass requirements", () => {
  const classes = new Set();
  for (const match of html.matchAll(/class="([^"]+)"/g)) {
    for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
  }
  for (const source of [ui, main]) {
    for (const match of source.matchAll(/class="([^"]+)"/g)) {
      for (const token of match[1].split(/\s+/)) {
        if (/^[A-Za-z][\w-]*$/.test(token)) classes.add(token);
      }
    }
    for (const match of source.matchAll(/className\s*=\s*['"]([^'"]+)['"]/g)) {
      for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
    }
    for (const match of source.matchAll(/classList\.(?:add|remove|toggle)\(\s*['"]([^'"]+)['"]/g)) {
      classes.add(match[1]);
    }
  }
  const missing = [];
  for (const cls of classes) {
    const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (!new RegExp(`\\.${escaped}(?![\\w-])`).test(css)) missing.push(cls);
  }
  assert.deepEqual(missing.sort(), [], `classes missing from CSS: ${missing.join(", ")}`);

  const own = read("css/app.css");
  assert.match(own, /min-height:\s*100dvh/);
  assert.match(own, /--pf-safe-bottom/);
  assert.match(own, /min-height:\s*44px/);
  assert.match(css, /font-size:\s*16px/);
  assert.match(own, /backdrop-filter:\s*blur/);
  assert.match(own, /prefers-reduced-motion/);
  assert.match(own, /prefers-color-scheme|data-theme="light"/);
  assert.doesNotMatch(own, /https?:\/\//);
  assert.doesNotMatch(own, /@import|fonts\.googleapis/i);
});

test("i18n: EN/IT strings aligned and all used keys exist", () => {
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  assert.deepEqual(en, it, "EN/IT keys not aligned");
  assert.ok(en.length >= 60, `dictionary too small: ${en.length}`);
  for (const key of en) {
    assert.ok(typeof STR.en[key] === "string" && STR.en[key].trim().length > 0, `empty EN ${key}`);
    assert.ok(typeof STR.it[key] === "string" && STR.it[key].trim().length > 0, `empty IT ${key}`);
  }
  const used = new Set(htmlKeys);
  for (const source of [ui, main]) {
    for (const match of source.matchAll(/\bt\(\s*'([A-Za-z][\w-]*)'/g)) used.add(match[1]);
  }
  for (const key of [
    "favAdded", "favRemoved", "favoritesEmpty", "restore", "remove",
    "clearHistory", "confirmClear", "resetProgress", "resetConfirm",
    "waveform", "waveSine", "waveTriangle", "waveSquare",
    "statDots", "statDashes", "statUnits", "duration",
    "catAll", "catLetters", "catNumbers", "catPunctuation", "footerNote"
  ]) used.add(key);
  for (const key of used) {
    assert.ok(Object.prototype.hasOwnProperty.call(STR.en, key), `missing EN key: ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(STR.it, key), `missing IT key: ${key}`);
  }
});

test("accessibility and improved controls are wired", () => {
  for (const id of ["refToggle", "trainToggle", "histToggle", "favToggle"]) {
    assert.match(html, new RegExp(`id="${id}"[^>]*aria-expanded="false"`), `${id} should start collapsed`);
    assert.match(html, new RegExp(`id="${id}"[^>]*aria-controls="`), `${id} should have aria-controls`);
  }
  assert.match(html, /id="waveform"/);
  assert.match(html, /id="favPanel"/);
  assert.match(html, /id="clearHistoryBtn"/);
  assert.match(html, /id="resetProgressBtn"/);
  assert.match(ui, /button type="button" class="ref-item"/);
  assert.match(ui, /class="hist-row"/);
  assert.match(ui, /class="fav-row"/);
  assert.match(ui, /closeModal/);
  assert.match(ui, /interactive.*BUTTON/, "Space shortcut must ignore interactive elements");
  assert.match(main, /requestVideoFrameCallback|drawScope/);
  assert.match(main, /if \(!tx\.isPlaying && !vizDirty\) return/);
  assert.match(main, /clearHistory/);
  assert.match(main, /resetRecords/);
  assert.match(main, /tx\.onToken/);
  assert.match(main, /playToken/);
});
