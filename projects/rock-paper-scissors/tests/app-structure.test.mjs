import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { dictKeys, initLang, t } from "../js/i18n.js";
import { fileManifest } from "../js/model.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, "..");
const read = (file) => readFileSync(join(APP, file), "utf8");

const html = read("index.html");
const app = read("js/app.js");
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

test("index.html: structure, meta and basic accessibility", () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/i);
  assert.match(html, /<meta name="theme-color" content="#070a1f">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/rock-paper-scissors\/">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<noscript>/);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="rock-paper-scissors"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="en,it"/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|top_buttons\.js/i);
  assert.doesNotMatch(html, /jsdelivr|unpkg|cdn\./i);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="button"|type="submit"/, `button without type: ${raw.trim()}`);
  }
  for (const [raw] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(raw, /\brel="[^"]*noopener/, `target blank without noopener: ${raw}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "inline handlers are not allowed");
});

test("index.html: unique ids, controller references and ARIA targets", () => {
  const all = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(all).size, all.length, "duplicate ids");

  const refs = new Set();
  for (const match of app.matchAll(/\$\('#([\w-]+)'/g)) refs.add(match[1]);
  for (const match of app.matchAll(/getElementById\('([\w-]+)'\)/g)) refs.add(match[1]);
  const missing = [...refs].filter((id) => !ids.has(id)).sort();
  assert.deepEqual(missing, [], `ids used by app.js but missing in HTML: ${missing.join(", ")}`);

  for (const match of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    assert.ok(ids.has(match[1]), `ARIA reference to missing id: ${match[1]}`);
  }
});

test("local assets only, manifest and shared vision files", () => {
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
  assert.match(manifest.description, /Rock Paper Scissors/i);

  for (const icon of manifest.icons) {
    const file = localAsset(icon.src);
    assert.ok(file && existsSync(file), `missing icon: ${icon.src}`);
  }
  assert.ok(existsSync(localAsset("../../assets/icon-192.png")));
  assert.ok(existsSync(localAsset("../../assets/icon-512.png")));
  assert.ok(existsSync(localAsset("../../assets/icon-512-maskable.png")));

  for (const [key, meta] of Object.entries(fileManifest(true))) {
    assert.match(meta.url, /\/projects\/_vision\//, `non-local vision asset ${key}: ${meta.url}`);
    const file = fileURLToPath(meta.url);
    assert.ok(existsSync(file), `missing shared vision file: ${file}`);
    assert.equal(statSync(file).size, meta.bytes, `byte size mismatch for ${key}`);
  }
  for (const [key, meta] of Object.entries(fileManifest(false))) {
    const file = fileURLToPath(meta.url);
    assert.ok(existsSync(file), `missing shared vision file: ${file}`);
    assert.equal(statSync(file).size, meta.bytes, `byte size mismatch for ${key}`);
  }
});

test("service worker: CORE includes shell modules and bypasses vision path", () => {
  const sw = read("sw.js");
  assert.match(sw, /const __VERSIONED_APP_ID = "rock-paper-scissors"/);
  assert.match(sw, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--/);
  assert.match(sw, /var CACHE = __VERSIONED_CACHE_NAME/);
  for (const event of ["install", "activate", "fetch"]) {
    assert.match(sw, new RegExp(`addEventListener\\('${event}'`));
  }
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /cache\.addAll\(CORE\)/);
  assert.match(sw, /response\.status === 200|res\.status === 200/);
  assert.match(sw, /\/projects\/_vision\//);
  assert.doesNotMatch(sw, /top_buttons\.js/);

  const list = sw.match(/var CORE = \[([\s\S]*?)\];/);
  const core = new Set([...list[1].matchAll(/'([^']+)'/g)].map((match) => posix.normalize(match[1])));
  const expected = new Set();
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === "script" ? map.src : map.href;
    if (!ref) continue;
    if (tag === "link" && map.rel && !/stylesheet|manifest|icon|apple-touch-icon/.test(map.rel)) continue;
    expected.add(posix.normalize(ref));
  }
  const modules = ["js/app.js"];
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
    assert.ok(core.has(asset), `asset missing from SW CORE: ${asset}`);
    const file = localAsset(asset);
    assert.ok(file && existsSync(file), `asset referenced but missing: ${asset}`);
  }
});

test("CSS covers all HTML/JS classes and liquid glass constraints", () => {
  const classes = new Set();
  for (const match of html.matchAll(/class="([^"]+)"/g)) {
    for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
  }
  for (const match of app.matchAll(/className\s*=\s*['"]([^'"]+)['"]/g)) {
    for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
  }
  for (const match of app.matchAll(/classList\.(?:add|remove|toggle)\(\s*['"]([^'"]+)['"]/g)) {
    classes.add(match[1]);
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
  assert.match(own, /min-height:\s*50px/);
  assert.match(css, /font-size:\s*16px/);
  assert.doesNotMatch(own, /https?:\/\//);
  assert.doesNotMatch(own, /@import|fonts\.googleapis/i);
});

test("i18n: EN/IT parity and every used key exists", () => {
  const en = dictKeys("en");
  const it = dictKeys("it");
  assert.deepEqual(en.slice().sort(), it.slice().sort(), "EN/IT keys are not aligned");
  assert.ok(en.length >= 40, `dictionary too small: ${en.length}`);
  for (const lang of ["en", "it"]) {
    initLang(lang);
    for (const key of en) assert.ok(String(t(key)).trim().length > 0, `empty translation ${lang}: ${key}`);
  }
  initLang("en");

  const required = new Set(htmlKeys);
  for (const match of app.matchAll(/\bt\(\s*'([A-Za-z][\w-]*)'/g)) required.add(match[1]);
  for (const key of [
    "statusReady", "statusCameraWait", "statusModelWait", "statusShoot", "statusNoMove",
    "statusDraw", "statusYouWin", "statusAiWin", "playAgain", "startRound",
    "phaseEngine", "phaseWasm", "phaseModel", "phaseInit", "phaseDone",
    "gestureRock", "gesturePaper", "gestureScissors", "gestureUnknown", "gestureNone",
    "cameraDenied", "cameraNotFound", "cameraBusy", "cameraUnsupported", "cameraInsecure", "cameraError",
    "engineError", "loaderCached", "loaderBytes", "aiMoveAlt", "controlsHint"
  ]) required.add(key);
  for (const key of required) {
    assert.ok(en.includes(key), `missing EN key: ${key}`);
    assert.ok(it.includes(key), `missing IT key: ${key}`);
  }
});
