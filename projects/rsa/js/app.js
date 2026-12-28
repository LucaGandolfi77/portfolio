import * as Core from './crypto-core.js';
import { initGlass, refreshGlass } from './glass.js';
import { initVault, setVaultState, getVaultState, showVault, hideVault, refreshVaultLayout } from './rsa-3d.js';

const {
  modPow, gcd, egcdIter, modInv, isProbablyPrime, bitLen, fmtN,
  toHexBytes, fromHexBytes, bytesToBigInt, bigIntToBytes, bigIntToText,
  rsaCrtDecrypt, factorize, trialDivision, fermatFactor, pollardRho,
  caesarShift, vigenere, atbash, railFence, xorText, xorHex,
  bruteForceCaesar, frequencyAnalysis, derivePbkdf2, deriveHkdf, sha256Hex, findPow,
  rngBytes, rngBig, isqrt, sleep
} = Core;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = new TextEncoder();
const dec = new TextDecoder();

function toast(msg) {
  const t = $('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('on'), 2800);
}

function copyText(t) {
  try {
    navigator.clipboard.writeText(t).then(() => toast('📋 Copiato'));
  } catch (err) {
    const ta = document.createElement('textarea');
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('📋 Copiato'); } catch (e) {}
    ta.remove();
  }
}

function download(name, text) {
  const b = new Blob([text], { type: 'text/plain' });
  const u = URL.createObjectURL(b);
  const a = document.createElement('a');
  a.href = u; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
  toast('💾 Scaricato');
}

function b64FromBytes(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}
function bytesFromB64(text) {
  const raw = atob(String(text || '').trim());
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/* ── Liquid glass theme ────────────────────────────────────────────── */
const SETTINGS_KEY = 'lab_crypto_settings_v1';
let uiSettings = { theme: 'midnight', motion: true };
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
  if (saved && typeof saved === 'object') {
    if (saved.theme === 'opal' || saved.theme === 'midnight') uiSettings.theme = saved.theme;
    if (typeof saved.motion === 'boolean') uiSettings.motion = saved.motion;
  }
} catch (err) {}

function applyTheme() {
  const rootEl = document.documentElement;
  rootEl.dataset.theme = uiSettings.theme;
  rootEl.dataset.motion = uiSettings.motion ? 'on' : 'off';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', uiSettings.theme === 'opal' ? '#e7ecff' : '#060818');
  const label = $('themeToggleLabel');
  const next = uiSettings.theme === 'opal' ? 'Midnight' : 'Opal';
  if (label) label.textContent = next;
  const btn = $('themeToggle');
  if (btn) {
    btn.setAttribute('aria-label', 'Passa al tema ' + next + ' Glass');
    btn.setAttribute('title', 'Tema ' + next + ' Glass');
  }
  refreshGlass();
  refreshVaultLayout();
}

function saveUiSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(uiSettings)); } catch (err) {}
}

/* ── RSA keys + worker ─────────────────────────────────────────────── */
const KEY_KEY = 'lab_rsa_key_v2';
let current = null;
let keygenWorker = null;
let cancelGen = false;

function cancelKeygen() {
  cancelGen = true;
  if (keygenWorker) {
    try { keygenWorker.terminate(); } catch (err) {}
    keygenWorker = null;
  }
}

function saveKey() {
  try {
    localStorage.setItem(KEY_KEY, current
      ? JSON.stringify({ n: current.n.toString(), e: current.e.toString(), d: current.d.toString(), p: current.p.toString(), q: current.q.toString() })
      : '');
  } catch (err) {}
}

function loadKey() {
  try {
    const raw = localStorage.getItem(KEY_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw);
    return {
      n: BigInt(j.n), e: BigInt(j.e), d: BigInt(j.d), p: BigInt(j.p), q: BigInt(j.q),
      phi: (BigInt(j.p) - 1n) * (BigInt(j.q) - 1n), bits: bitLen(BigInt(j.n))
    };
  } catch (err) { return null; }
}

function setCurrent(k) {
  current = k;
  saveKey();
  $('pub').textContent = 'n = ' + fmtN(k.n) + '\ne = ' + k.e;
  $('priv').textContent = 'd = ' + fmtN(k.d) + '\np = ' + fmtN(k.p) + '\nq = ' + fmtN(k.q);
  const L = bitLen(k.n);
  const strength = L >= 2048 ? 'alta' : L >= 1024 ? 'media' : 'bassa';
  $('keyStats').innerHTML = '<span class="stat">n · <b>' + L + ' bit</b></span><span class="stat">e · <b>' + k.e + '</b></span>' +
    '<span class="stat">d · <b>' + bitLen(k.d) + ' bit</b></span><span class="stat">p,q · <b>primi ✓</b></span>' +
    '<span class="stat">max messaggio · <b>' + Math.max(0, Math.floor((L - 1) / 8)) + ' byte</b></span>' +
    '<span class="stat">φ(n) · <b>' + bitLen(k.phi || (k.p - 1n) * (k.q - 1n)) + ' bit</b></span>';
  $('pubMeter').style.width = Math.min(100, L / 20.48) + '%';
  $('pubStrength').textContent = strength;
  $('privMeter').style.width = Math.min(100, bitLen(k.d) / 20.48) + '%';
  $('privStrength').textContent = strength;
  $('limitHint').textContent = 'Max ' + Math.max(0, Math.floor((L - 1) / 8)) + ' byte';
  $('rsaLog').innerHTML = '<span class="good">✅ Coppia pronta (' + (k.bits || L) + ' bit). Puoi cifrare, decifrare e firmare.</span>';
  $('fingerBtn').disabled = false;
  setVaultState('idle');
}

function setCurrentManual(k) {
  cancelKeygen();
  genSpinner(false);
  setCurrent(k);
}

function genSpinner(on) {
  $('gen').disabled = on;
  $('cancelGen').hidden = !on;
  $('gen').innerHTML = on ? '<span class="spin"></span> cerco primi…' : 'Genera coppia di chiavi';
  $('genProgress').classList.toggle('on', on);
  if (!on) $('genBar').style.width = '0%';
}

function generateWithWorker(bits) {
  cancelKeygen();
  cancelGen = false;
  genSpinner(true);
  $('genBar').style.width = '5%';
  $('keyGenBadge').textContent = 'Web Worker · Miller–Rabin';
  try {
    keygenWorker = new Worker(new URL('./keygen-worker.js', import.meta.url), { type: 'module' });
  } catch (err) {
    keygenWorker = null;
    $('rsaLog').textContent = 'Errore: Worker non disponibile';
    genSpinner(false);
    return;
  }
  const worker = keygenWorker;
  worker.onmessage = (event) => {
    const msg = event.data || {};
    if (msg.type === 'progress') {
      $('genBar').style.width = Math.min(95, 8 + msg.tries * 2.5) + '%';
      const badge = $('keyGenBadge');
      if (badge) badge.textContent = 'candidati testati: ' + msg.tries;
    } else if (msg.type === 'done') {
      if (keygenWorker !== worker) return;
      try { worker.terminate(); } catch (err) {}
      keygenWorker = null;
      const j = msg.key;
      const k = { p: BigInt(j.p), q: BigInt(j.q), n: BigInt(j.n), e: BigInt(j.e), d: BigInt(j.d), phi: BigInt(j.phi), bits: j.bits };
      genSpinner(false);
      setCurrent(k);
      $('keyGenBadge').textContent = k.bits + ' bit · Miller–Rabin';
      toast('🔑 Chiavi ' + bits + ' bit generate');
    } else if (msg.type === 'error') {
      if (keygenWorker !== worker) return;
      try { worker.terminate(); } catch (err) {}
      keygenWorker = null;
      genSpinner(false);
      $('rsaLog').textContent = msg.message === 'annullata' ? 'Generazione annullata' : 'Errore: ' + msg.message;
    }
  };
  worker.onerror = () => {
    if (keygenWorker !== worker) return;
    try { worker.terminate(); } catch (err) {}
    keygenWorker = null;
    genSpinner(false);
    $('rsaLog').textContent = 'Errore: generazione non riuscita';
  };
  worker.postMessage({ type: 'generate', bits });
}

function doGenerate() {
  const bits = parseInt($('bits').value, 10) || 512;
  $('rsaLog').textContent = 'Generazione in corso nel Web Worker…';
  generateWithWorker(bits);
}

function parseHexBig(str) {
  const clean = String(str || '').trim().replace(/^0x/i, '');
  if (!clean || !/^[0-9a-f]+$/i.test(clean)) throw new Error('Hex non valido');
  return BigInt('0x' + clean);
}

function encryptCurrent() {
  if (!current) { toast('Genera prima una chiave'); return null; }
  const txt = $('plain').value || '';
  if (!txt) { toast('Scrivi un messaggio'); return null; }
  const bytes = enc.encode(txt);
  const maxB = Math.floor((bitLen(current.n) - 1) / 8);
  if (bytes.length > maxB) { toast('Messaggio troppo lungo (' + maxB + ' byte max)'); return null; }
  const m = bytesToBigInt(bytes);
  if (m <= 1n || m >= current.n) { toast('m deve essere tra 2 e n−1'); return null; }
  const c = modPow(m, current.e, current.n);
  $('cipher').value = c.toString(16);
  setVaultState('encrypt');
  return { m, c, txt };
}

/* ── RSA encrypt/decrypt/CRT/sign ─────────────────────────────────── */
function decryptCurrent() {
  if (!current) { toast('Genera prima una chiave'); return; }
  try {
    const c = parseHexBig($('cipher').value);
    const useCrt = $('useCrt') && $('useCrt').checked;
    const t0 = performance.now();
    const m = useCrt ? rsaCrtDecrypt(c, current).m : modPow(c, current.d, current.n);
    const elapsed = performance.now() - t0;
    const txt = bigIntToText(m);
    $('rsaLog').innerHTML = '🔓 ' + (useCrt ? 'CRT/Garner' : 'diretto') + ': m = ' + (useCrt ? 'CRT(c)' : 'c<sup>d</sup> mod n') +
      ' → <b class="good">' + esc(txt || '(non testuale)') + '</b> <span class="hint">(' + elapsed.toFixed(3) + ' ms)</span>';
    if (txt) $('plain').value = txt;
    setVaultState('decrypt');
  } catch (err) {
    toast('Hex non valido');
  }
}

function compareCrt() {
  if (!current) { toast('Genera prima una chiave'); return; }
  let c;
  try { c = parseHexBig($('cipher').value); } catch (err) { toast('Cifra prima un messaggio'); return; }
  const t0 = performance.now();
  const direct = modPow(c, current.d, current.n);
  const t1 = performance.now();
  const crt = rsaCrtDecrypt(c, current);
  const t2 = performance.now();
  const same = direct === crt.m;
  $('rsaLog').innerHTML = '⚖ <b>CRT vs diretto</b><br>diretto: ' + (t1 - t0).toFixed(4) + ' ms · CRT: ' + (t2 - t1).toFixed(4) + ' ms<br>' +
    'dp = ' + esc(String(crt.dp)) + ' · dq = ' + esc(String(crt.dq)) + ' · q⁻¹ mod p = ' + esc(String(crt.qInv)) + '<br>' +
    'm₁ mod p = ' + esc(String(crt.m1)) + ' · m₂ mod q = ' + esc(String(crt.m2)) + '<br>' +
    'risultati coincidono: <b class="' + (same ? 'good">SÌ ✓' : 'bad">NO ✗') + '</b>';
  setVaultState(same ? 'verified' : 'error');
  toast(same ? '✅ CRT e diretto coincidono' : '❌ CRT non coincide');
}

async function signMessage() {
  if (!current) { toast('Genera prima una chiave'); return; }
  const txt = $('signText').value || '';
  if (!txt) { toast('Scrivi un messaggio'); return; }
  const maxBytes = Math.floor((bitLen(current.n) - 1) / 8);
  const u = fromHexBytes(await sha256Hex(txt));
  const hb = bytesToBigInt(u.slice(u.length - maxBytes));
  const s = modPow(hb, current.d, current.n);
  $('signature').value = s.toString(16);
  $('verifyStatus').innerHTML = '<span class="good">✍️ Firmato</span>';
  setVaultState('sign');
  toast('✍️ Firma creata');
}

async function verifySignature() {
  if (!current) { toast('Genera prima una chiave'); return; }
  try {
    const s = parseHexBig($('signature').value);
    const maxBytes = Math.floor((bitLen(current.n) - 1) / 8);
    const u = fromHexBytes(await sha256Hex($('signText').value || ''));
    const hb = bytesToBigInt(u.slice(u.length - maxBytes));
    const check = modPow(s, current.e, current.n);
    const ok = check === hb;
    $('verifyStatus').innerHTML = ok ? '<span class="good">✅ Firma valida</span>' : '<span class="bad">❌ Firma non valida</span>';
    setVaultState(ok ? 'verified' : 'error');
  } catch (err) {
    toast('Hex firma non valido');
  }
}

/* ── Attacks demo ─────────────────────────────────────────────────── */
function randomSmallPrime(bits) {
  const bytes = Math.ceil(bits / 8);
  while (true) {
    let p = rngBig(bytes) & ((1n << BigInt(bits)) - 1n);
    p |= 1n << (BigInt(bits) - 1n);
    p |= 1n;
    if (isProbablyPrime(p, 10)) return p;
  }
}

function runAttack() {
  const raw = String($('attackN').value || '').trim().replace(/\s+/g, '');
  let n;
  try { n = BigInt(raw); } catch (err) { toast('n non valido'); return; }
  if (n < 4n) { toast('n deve essere ≥ 4'); return; }
  if (bitLen(n) > 80) {
    $('attackOut').textContent = 'n ha ' + bitLen(n) + ' bit: la ricerca esaustiva demo è disattivata oltre 80 bit. Una chiave RSA reale (1024–2048 bit) non è fattorizzabile in questo modo.';
    return;
  }
  if (isProbablyPrime(n, 8)) {
    $('attackOut').textContent = n + ' sembra primo: scegli un n composto (es. 10403 = 101 × 103).';
    return;
  }
  const method = $('attackMethod').value;
  const t0 = performance.now();
  const res = factorize(n, method, { maxSteps: 400000, limit: 200000, fermatSteps: 100000 });
  const ms = performance.now() - t0;
  if (!res.factor) {
    $('attackOut').textContent = 'Metodo ' + method + ': nessun fattore trovato in ' + res.steps + ' passi (' + ms.toFixed(2) + ' ms). Prova un altro metodo o un n più piccolo.';
    return;
  }
  const p = res.factor < res.other ? res.factor : res.other;
  const q = res.factor < res.other ? res.other : res.factor;
  $('attackOut').textContent = '💥 Fattorizzato con ' + res.method + ' in ' + ms.toFixed(2) + ' ms (' + res.steps + ' passi)\n' +
    'p = ' + p + '\nq = ' + q + '\nverifica p·q = ' + (p * q === n ? 'n ✓' : 'errore') +
    '\nDa p e q si ricava φ(n) e quindi d: chiave privata compromessa.' +
    (current && n === current.n ? '\n⚠️ È proprio il tuo n attuale!' : '');
  setVaultState('attack');
  toast('💥 Fattore trovato: ' + p);
}

function attackDemo() {
  const p = randomSmallPrime(24);
  let q = randomSmallPrime(24);
  while (q === p) q = randomSmallPrime(24);
  const n = p * q;
  $('attackN').value = n.toString();
  $('attackMethod').value = 'auto';
  const out = $('attackOut');
  out.textContent = 'Coppia 48-bit generata: pronto per l\'attacco…';
  const t0 = performance.now();
  const res = factorize(n, 'auto', { maxSteps: 300000, limit: 200000, fermatSteps: 100000 });
  const ms = performance.now() - t0;
  if (res.factor) {
    const a = res.factor < res.other ? res.factor : res.other;
    const b = res.factor < res.other ? res.other : res.factor;
    out.textContent = '🎲 n = ' + n + ' (' + bitLen(n) + ' bit)\n💥 Fattorizzato con ' + res.method + ' in ' + ms.toFixed(2) + ' ms (' + res.steps + ' passi)\n' +
      'p = ' + a + ' · q = ' + b + ' · p·q = ' + (a * b === n ? 'n ✓' : 'errore') +
      '\nUna chiave 48-bit cade in un attimo: per questo servono ≥2048 bit.';
    setVaultState('attack');
    toast('💥 Fattorizzato in ' + ms.toFixed(1) + ' ms');
  } else {
    out.textContent = 'n = ' + n + ': nessun fattore trovato nei limiti demo. Riprova.';
  }
}

function attackMyKey() {
  if (!current) { toast('Genera prima una chiave'); return; }
  if (bitLen(current.n) > 80) {
    $('attackOut').textContent = 'La tua n ha ' + bitLen(current.n) + ' bit: oltre il limite demo di 80 bit. Genera una chiave corta (non offerta dal selettore) per vedere l\'attacco, oppure usa “coppia 48-bit”.';
    toast('Chiave troppo grande per la demo');
    return;
  }
  $('attackN').value = current.n.toString();
  runAttack();
}

function malleabilityCipher() {
  if (!current) { toast('Genera prima una chiave'); return; }
  if (!$('cipher').value.trim()) {
    if (!encryptCurrent()) return;
  }
  try {
    const c = parseHexBig($('cipher').value);
    const k = 2n;
    const c2 = (c * modPow(k, current.e, current.n)) % current.n;
    const m = modPow(c, current.d, current.n);
    const m2 = modPow(c2, current.d, current.n);
    const expected = (m * k) % current.n;
    $('malleaOut').textContent = '🔁 c\' = c · ' + k + 'ᵉ mod n = ' + c2.toString(16).slice(0, 48) + (c2.toString(16).length > 48 ? '…' : '') + '\n' +
      'Decifrando c\' si ottiene m\' = ' + m2 + '\n' +
      'Atteso 2·m mod n = ' + expected + ' → ' + (m2 === expected ? 'coincide ✓' : 'diverso ✗') +
      '\nRSA grezzo è malleabile: senza OAEP il cifrato si può moltiplicare.';
    toast(m2 === expected ? '🔁 Malleabilità dimostrata' : 'Risultato inatteso');
  } catch (err) { toast('Cifrato non valido'); }
}

function malleabilitySignature() {
  if (!current) { toast('Genera prima una chiave'); return; }
  if (!$('signature').value.trim()) { toast('Firma prima un messaggio'); return; }
  try {
    const s = parseHexBig($('signature').value);
    const k = 2n;
    const s2 = (s * k) % current.n;
    const h = modPow(s, current.e, current.n);
    const h2 = (h * modPow(k, current.e, current.n)) % current.n;
    const check = modPow(s2, current.e, current.n);
    $('malleaOut').textContent = '🖋 s\' = 2·s mod n = ' + s2.toString(16).slice(0, 48) + (s2.toString(16).length > 48 ? '…' : '') + '\n' +
      'hash originale h = ' + h.toString(16).slice(0, 32) + '…\n' +
      'h\' = h · 2ᵉ mod n = ' + h2.toString(16).slice(0, 32) + '…\n' +
      'verifica (s\')ᵉ mod n == h\' → ' + (check === h2 ? 'SÌ ✓' : 'NO ✗') +
      '\nSu hash arbitrario si può forgiare una firma valida senza d: per questo si usa PSS/PKCS#1.';
    toast('🖋 Falsificazione dimostrata');
  } catch (err) { toast('Firma non valida'); }
}

/* ── Hybrid RSA-OAEP + AES-GCM ────────────────────────────────────── */
let oaepKeys = null;

async function oaepGenerate() {
  try {
    $('oaepStatus').textContent = 'generazione chiave OAEP 2048…';
    oaepKeys = await crypto.subtle.generateKey(
      { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true, ['encrypt', 'decrypt']
    );
    $('oaepStatus').textContent = 'chiave OAEP 2048 pronta · RSA-OAEP SHA-256 + AES-256-GCM';
    toast('🔑 Chiave OAEP generata');
  } catch (err) {
    oaepKeys = null;
    $('oaepStatus').textContent = 'generazione OAEP non disponibile';
    toast('Errore generazione OAEP');
  }
}

async function oaepEncrypt() {
  if (!oaepKeys) { toast('Genera prima la coppia OAEP'); return; }
  const text = $('oaepPlain').value || '';
  if (!text) { toast('Scrivi un messaggio'); return; }
  try {
    const aesKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const iv = rngBytes(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, enc.encode(text)));
    const rawAes = new Uint8Array(await crypto.subtle.exportKey('raw', aesKey));
    const wrapped = new Uint8Array(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, oaepKeys.publicKey, rawAes));
    const payload = { v: 1, alg: 'RSA-OAEP-256+AES-256-GCM', key: b64FromBytes(wrapped), iv: b64FromBytes(iv), ct: b64FromBytes(ct) };
    $('oaepOut').value = JSON.stringify(payload);
    toast('🔒 Ibrido cifrato (OAEP + AES-GCM)');
  } catch (err) {
    toast('Errore cifratura ibrida');
  }
}

async function oaepDecrypt() {
  if (!oaepKeys) { toast('Genera prima la coppia OAEP'); return; }
  try {
    const payload = JSON.parse($('oaepOut').value || '{}');
    if (!payload.key || !payload.iv || !payload.ct) throw new Error('campi mancanti');
    const rawAes = new Uint8Array(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, oaepKeys.privateKey, bytesFromB64(payload.key)));
    const aesKey = await crypto.subtle.importKey('raw', rawAes, { name: 'AES-GCM' }, false, ['decrypt']);
    const pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytesFromB64(payload.iv) }, aesKey, bytesFromB64(payload.ct)));
    $('oaepPlain').value = dec.decode(pt);
    toast('🔓 Ibrido decifrato');
  } catch (err) {
    toast('❌ Decifratura ibrida fallita');
  }
}

/* ── AES-256-GCM ──────────────────────────────────────────────────── */
let aesKeyCache = null;
async function deriveKey(pass, salt, mode) {
  const iters = mode === 'fast' ? 1000 : mode === 'strong' ? 310000 : 120000;
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iters },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

function passStrength(p) {
  let s = 0;
  if (p.length >= 8) s += 25;
  if (p.length >= 12) s += 20;
  if (p.length >= 16) s += 15;
  if (/[a-z]/.test(p)) s += 10;
  if (/[A-Z]/.test(p)) s += 10;
  if (/\d/.test(p)) s += 10;
  if (/[^a-zA-Z0-9]/.test(p)) s += 10;
  return Math.min(100, s);
}

function updatePass() {
  const s = passStrength($('aesPass').value);
  $('passMeter').style.width = s + '%';
  $('passScore').textContent = s < 40 ? 'debole' : s < 70 ? 'media' : s < 90 ? 'buona' : 'ottima';
}

function aesAad() {
  const val = $('aesAad').value;
  return val ? enc.encode(val) : undefined;
}

async function aesEncrypt() {
  const pass = $('aesPass').value || '';
  const txt = $('aesPlain').value;
  if (!pass) { toast('Inserisci una password'); return; }
  if (!txt) { toast('Scrivi un messaggio'); return; }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt, $('aesKdf').value);
  const params = { name: 'AES-GCM', iv };
  const aad = aesAad();
  if (aad) params.additionalData = aad;
  const ct = new Uint8Array(await crypto.subtle.encrypt(params, key, enc.encode(txt)));
  $('aesOut').value = b64FromBytes(salt) + '|' + b64FromBytes(iv) + '|' + b64FromBytes(ct);
  toast('🔒 Cifrato AES-256-GCM' + (aad ? ' con AAD' : ''));
}

async function aesDecrypt() {
  const pass = $('aesPass').value || '';
  const data = $('aesOut').value.trim();
  if (!pass) { toast('Inserisci la password'); return; }
  if (!data) { toast('Nessun output'); return; }
  const parts = data.split('|');
  if (parts.length !== 3) { toast('Formato non valido'); return; }
  try {
    const key = await deriveKey(pass, bytesFromB64(parts[0]), $('aesKdf').value);
    const params = { name: 'AES-GCM', iv: bytesFromB64(parts[1]) };
    const aad = aesAad();
    if (aad) params.additionalData = aad;
    const pt = new Uint8Array(await crypto.subtle.decrypt(params, key, bytesFromB64(parts[2])));
    $('aesPlain').value = dec.decode(pt);
    toast('🔓 Decifrato');
  } catch (err) {
    toast('❌ Decifratura fallita (password, AAD o dato manomesso)');
  }
}

function tamperAes() {
  const val = $('aesOut').value.trim();
  if (!val) { toast('Cifra prima un messaggio'); return; }
  const parts = val.split('|');
  if (parts.length !== 3) { toast('Formato non valido'); return; }
  const chars = parts[2].split('');
  const idx = Math.floor(chars.length / 2);
  chars[idx] = chars[idx] === 'A' ? 'B' : 'A';
  $('aesOut').value = parts[0] + '|' + parts[1] + '|' + chars.join('');
  toast('🧪 Output manomesso: prova a decifrare');
}

/* ── Classic ciphers ──────────────────────────────────────────────── */
const clText = $('clText'), clOut = $('clOut');

function runClassic(encrypting) {
  const txt = clText.value || '';
  if (!txt) { toast('Scrivi un testo'); return; }
  const m = $('clMethod').value;
  let r = '';
  if (m === 'caesar') {
    const sh = parseInt($('clShift').value || '3', 10) || 3;
    r = caesarShift(txt, encrypting ? sh : -sh);
  } else if (m === 'vigenere') {
    if (!$('clKey').value) { toast('Serve una chiave'); return; }
    r = vigenere(txt, $('clKey').value, !encrypting);
  } else if (m === 'xor') {
    if (!$('clKey').value) { toast('Serve una chiave'); return; }
    r = encrypting ? xorText(txt, $('clKey').value) : xorHex(txt, $('clKey').value);
  } else if (m === 'atbash') {
    r = atbash(txt);
  } else if (m === 'railfence') {
    const rails = parseInt($('clRails').value || '3', 10) || 3;
    r = railFence(txt, rails, !encrypting);
  }
  clOut.textContent = r;
  toast((encrypting ? '🔒 Cifrato' : '🔓 Decifrato') + ' con ' + m);
}

function renderFreq() {
  const source = ($('clOut').textContent && $('clOut').textContent !== '…') ? $('clOut').textContent : clText.value;
  if (!source || !source.trim()) { toast('Scrivi un testo'); return; }
  const freq = frequencyAnalysis(source);
  if (!freq.rows.length) { toast('Nessuna lettera da analizzare'); return; }
  const max = freq.rows[0].count || 1;
  $('freqBox').innerHTML = freq.rows.slice(0, 14).map((r) =>
    '<div class="freq-row"><b>' + esc(r.ch.toUpperCase()) + '</b><span class="freq-bar"><i style="width:' +
    Math.max(2, Math.round(r.count / max * 100)) + '%"></i></span><span>' + r.count + ' · ' + r.pct.toFixed(1) + '%</span></div>'
  ).join('');
  $('freqBox').classList.remove('hidden');
  toast('📊 Analizzate ' + freq.total + ' lettere');
}

/* ── Hash / HMAC ──────────────────────────────────────────────────── */
const hashInput = $('hashInput'), hashOut = $('hashOut'), hashAlg = $('hashAlg'), hashFmt = $('hashFmt'), hmacKey = $('hmacKey');

function fmtDigest(bytes, fmt) {
  return fmt === 'b64' ? b64FromBytes(bytes) : fmt === 'HEX' ? toHexBytes(bytes).toUpperCase() : toHexBytes(bytes);
}

async function digestData(data) {
  const alg = hashAlg.value;
  if (hmacKey.value) {
    const raw = await crypto.subtle.importKey('raw', enc.encode(hmacKey.value), { name: 'HMAC', hash: alg }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', raw, data));
  }
  return new Uint8Array(await crypto.subtle.digest(alg, data));
}

async function computeHash() {
  const txt = hashInput.value;
  if (!txt) { hashOut.textContent = '…'; return; }
  hashOut.textContent = fmtDigest(await digestData(enc.encode(txt)), hashFmt.value);
}

/* ── KDF & PoW ────────────────────────────────────────────────────── */
async function runKdf() {
  const alg = $('kdfAlg').value;
  const pass = $('kdfPass').value || '';
  const salt = $('kdfSalt').value || '';
  if (!pass) { toast('Inserisci password o IKM'); return; }
  try {
    let out;
    if (alg === 'hkdf') {
      out = await deriveHkdf(pass, salt, $('kdfInfo').value || '', 256);
    } else {
      const iters = parseInt($('kdfIters').value, 10) || 10000;
      out = await derivePbkdf2(pass, enc.encode(salt), iters, 'SHA-256', 256);
    }
    $('kdfOut').textContent = alg.toUpperCase() + ' · 256 bit\nhex: ' + toHexBytes(out) + '\nb64: ' + b64FromBytes(out);
    toast('🔑 Chiave derivata con ' + alg.toUpperCase());
  } catch (err) {
    toast('Errore KDF');
  }
}

let powRunning = false;
let powCancel = false;

async function runPow() {
  if (powRunning) return;
  const prefix = $('powPrefix').value || '';
  const bits = parseInt($('powBits').value, 10) || 8;
  powRunning = true;
  powCancel = false;
  $('powRun').disabled = true;
  $('powCancel').hidden = false;
  $('powOut').textContent = '⛏ Ricerca nonce per ' + bits + ' bit a zero…';
  try {
    const res = await findPow(prefix, bits, {
      isCancelled: () => powCancel,
      onProgress: (attempts, elapsed) => {
        $('powOut').textContent = '⛏ ' + attempts + ' tentativi · ' + (elapsed / 1000).toFixed(1) + ' s…';
      }
    });
    const zeroNibbles = Math.max(1, Math.floor(bits / 4));
    const ok = res.hash.startsWith('0'.repeat(zeroNibbles));
    $('powOut').textContent = '✅ Nonce trovato: ' + res.nonce +
      '\nSHA-256("' + prefix + '" + ' + res.nonce + ') = ' + res.hash +
      '\nbit a zero: ' + bits + ' (' + zeroNibbles + ' nibble) · verifica: ' + (ok ? 'SÌ ✓' : 'NO ✗') +
      '\ntentativi: ' + res.attempts + ' · tempo: ' + res.elapsed + ' ms';
    toast('⛏ Nonce trovato: ' + res.nonce);
  } catch (err) {
    $('powOut').textContent = 'Ricerca annullata.';
    toast('Ricerca annullata');
  } finally {
    powRunning = false;
    $('powRun').disabled = false;
    $('powCancel').hidden = true;
  }
}

/* ── Visual RSA step flow ─────────────────────────────────────────── */
const vp = $('vp'), vq = $('vq'), vm = $('vm'), vizSteps = $('vizSteps');
let vizTimers = [];
let vizPaused = false;
let vizResult = null;

function randomPrimeSmall(max) {
  while (true) {
    const c = Math.floor(Math.random() * (max - 12)) + 12;
    if (isProbablyPrime(BigInt(c), 4)) return BigInt(c);
  }
}

function vstep(icon, title, tag, inner, cls, i) {
  return '<div class="fstep ' + (cls || '') + '" data-i="' + i + '"><div class="fn"><span class="num">' + (i + 1) + '</span>' + icon + ' ' + title +
    (tag ? '<span class="tag">' + tag + '</span>' : '') + '</div><div class="fe">' + inner + '</div></div>';
}

function runViz() {
  const p = BigInt(vp.value || '0'), q = BigInt(vq.value || '0'), m = BigInt(vm.value || '0');
  vizTimers.forEach(clearTimeout);
  vizTimers = [];
  vizSteps.innerHTML = '';
  vizResult = null;
  const fail = (msg) => {
    vizResult = false;
    vizSteps.innerHTML = '<div class="fstep in"><div class="fn">⚠️ Dati non validi</div><div class="fe">' + esc(msg) + '</div></div>';
    setVaultState('error');
  };
  if (!isProbablyPrime(p, 6) || p < 2n) return fail('p non è primo');
  if (!isProbablyPrime(q, 6) || q < 2n) return fail('q non è primo');
  if (p === q) return fail('p e q devono essere diversi');
  const n = p * q, phi = (p - 1n) * (q - 1n);
  let e = 65537n;
  if (gcd(e, phi) !== 1n) { e = 3n; while (gcd(e, phi) !== 1n) e += 2n; }
  const d = modInv(e, phi);
  if (m < 2n || m >= n) return fail('m deve essere tra 2 e n−1 (' + fmtN(n - 1n) + ')');
  const c = modPow(m, e, n);
  const crt = rsaCrtDecrypt(c, { p, q, d });
  const m2 = crt.m;
  const rows = [
    vstep('1️⃣', 'Scegli due primi', 'segreti', 'p = <b>' + fmtN(p) + '</b> · q = <b>' + fmtN(q) + '</b>', '', 0),
    vstep('2️⃣', 'Calcola il modulo', 'pubblico', 'n = p × q = <b>' + fmtN(n) + '</b>', '', 1),
    vstep('3️⃣', 'φ(n) ed e', '', 'φ(n) = (p−1)(q−1) = ' + fmtN(phi) + '<br>e = <b>' + e + '</b> — gcd(e, φ) = 1', '', 2),
    vstep('4️⃣', 'Chiave privata', 'segreta', 'd = e⁻¹ mod φ(n) = <b>' + fmtN(d) + '</b><br>d·e mod φ = ' + (e * d) % phi, '', 3),
    vstep('5️⃣', 'Cifra', '', 'c = m<sup>e</sup> mod n = <b>' + fmtN(c) + '</b>', '', 4),
    vstep('6️⃣', 'Decifra via CRT (Garner)', 'veloce', 'dp = d mod (p−1) = ' + fmtN(crt.dp) + ' · dq = d mod (q−1) = ' + fmtN(crt.dq) +
      '<br>m₁ = c<sup>dp</sup> mod p = ' + crt.m1 + ' · m₂ = c<sup>dq</sup> mod q = ' + crt.m2 +
      '<br>q⁻¹ mod p = ' + crt.qInv + ' · h = ' + crt.h, '', 5),
    vstep('7️⃣', 'Ricomponi m′', '', 'm′ = m₂ + h·q = <b>' + fmtN(m2) + '</b> (uguale a c<sup>d</sup> mod n)', '', 6),
    vstep('✅', 'Verifica', 'round-trip', 'm′ = m ? <b class="' + (m2 === m ? 'good">SÌ ✓' : 'bad">NO ✗') +
      '</b><br><span class="hint">(m<sup>e</sup>)<sup>d</sup> ≡ m mod n — piccolo teorema di Fermat</span>', 'ok', 7)
  ];
  vizSteps.innerHTML = rows.join('');
  let i = 0;
  const speed = () => +$('vizSpeed').value;
  function reveal() {
    if (i >= rows.length) return;
    const el = vizSteps.querySelector('[data-i="' + i + '"]');
    if (el) el.classList.add('in');
    if (i === 4) setVaultState('encrypt');
    if (i === 5 || i === 6) setVaultState('decrypt');
    if (i === rows.length - 1) {
      vizResult = m2 === m;
      setVaultState(vizResult ? 'verified' : 'error');
    }
    i++;
    vizTimers.push(setTimeout(() => { if (!vizPaused) reveal(); }, speed()));
  }
  vizPaused = false;
  $('vizPause').innerHTML = '<svg><use href="#i-pause"/></svg>pausa';
  reveal();
}

/* ── Tabs, help, events ───────────────────────────────────────────── */
function selectTab(name) {
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle('on', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('[data-panel]').forEach((p) => p.classList.toggle('on', p.dataset.panel === name));
  if (name === 'vault') showVault(); else hideVault();
  if (name === 'hash') computeHash();
}

function bindEvents() {
  $('themeToggle').addEventListener('click', () => {
    uiSettings.theme = uiSettings.theme === 'opal' ? 'midnight' : 'opal';
    saveUiSettings();
    applyTheme();
  });

  $('gen').addEventListener('click', doGenerate);
  $('cancelGen').addEventListener('click', () => {
    cancelKeygen();
    genSpinner(false);
    toast('Annullamento…');
    $('rsaLog').textContent = 'Generazione annullata.';
  });
  $('copyPub').addEventListener('click', () => current ? copyText('n:' + current.n + '\ne:' + current.e) : toast('Genera prima le chiavi'));
  $('copyPriv').addEventListener('click', () => {
    if (!current) return toast('Genera prima le chiavi');
    copyText('n:' + current.n + '\nd:' + current.d + '\np:' + current.p + '\nq:' + current.q);
    toast('🔐 Chiave privata copiata');
  });
  $('exportBtn').addEventListener('click', () => {
    if (!current) return toast('Genera prima le chiavi');
    const j = { n: current.n.toString(), e: current.e.toString(), d: current.d.toString(), p: current.p.toString(), q: current.q.toString() };
    download('../rsa-keys.json', JSON.stringify(j));
    copyText(JSON.stringify(j));
  });
  $('importBtn').addEventListener('click', () => { $('importBox').hidden = false; $('importRow').hidden = false; $('importBox').focus(); });
  $('pasteImport').addEventListener('click', async () => {
    try { $('importBox').textContent = await navigator.clipboard.readText(); toast('📋 Incollato'); } catch (err) { toast('Incolla manualmente'); }
  });
  $('loadImport').addEventListener('click', () => {
    try {
      const j = JSON.parse($('importBox').textContent.trim());
      for (const key of ['n', 'e', 'd', 'p', 'q']) if (j[key] === undefined) throw new Error('campo mancante ' + key);
      const k = { n: BigInt(j.n), e: BigInt(j.e), d: BigInt(j.d), p: BigInt(j.p), q: BigInt(j.q) };
      k.phi = (k.p - 1n) * (k.q - 1n);
      k.bits = bitLen(k.n);
      if (k.n !== k.p * k.q) throw new Error('n ≠ p·q');
      if (gcd(k.e, k.phi) !== 1n) throw new Error('e non coprimo con φ(n)');
      if ((k.e * k.d) % k.phi !== 1n) throw new Error('d non è l’inverso di e');
      setCurrentManual(k);
      $('importBox').hidden = true;
      $('importRow').hidden = true;
      toast('📥 Chiavi valide importate');
    } catch (err) { toast('Import non valido: ' + err.message); }
  });
  $('fingerBtn').addEventListener('click', async () => {
    if (!current) return;
    const hex = await sha256Hex('n=' + current.n + '|e=' + current.e);
    toast('🔎 Fingerprint: ' + hex.slice(0, 16) + '…');
    copyText(hex);
  });

  const RANDOM_MSGS = ['ciao, è un messaggio segreto', 'la risposta è 42', 'meridiana di mezzanotte', 'non dirlo a nessuno'];
  $('randMsg').addEventListener('click', () => { $('plain').value = RANDOM_MSGS[Math.floor(Math.random() * RANDOM_MSGS.length)]; });
  $('enc').addEventListener('click', () => {
    const res = encryptCurrent();
    if (res) $('rsaLog').innerHTML = '🔒 Cifrato: c = m<sup>e</sup> mod n = <span class="mono">' + esc(res.c.toString(16)) + '</span>';
  });
  $('dec').addEventListener('click', decryptCurrent);
  $('crtCompare').addEventListener('click', compareCrt);
  $('copyCipher').addEventListener('click', () => $('cipher').value && copyText($('cipher').value));
  $('pasteCipher').addEventListener('click', async () => {
    try { $('cipher').value = await navigator.clipboard.readText(); } catch (err) { toast('Incolla manualmente'); }
  });
  $('signBtn').addEventListener('click', signMessage);
  $('verifyBtn').addEventListener('click', verifySignature);
  $('copySign').addEventListener('click', () => $('signature').value && copyText($('signature').value));

  $('attackRun').addEventListener('click', runAttack);
  $('attackDemo').addEventListener('click', attackDemo);
  $('attackMyKey').addEventListener('click', attackMyKey);
  $('malleaBtn').addEventListener('click', malleabilityCipher);
  $('malleaSigBtn').addEventListener('click', malleabilitySignature);

  $('oaepGen').addEventListener('click', oaepGenerate);
  $('oaepEnc').addEventListener('click', oaepEncrypt);
  $('oaepDec').addEventListener('click', oaepDecrypt);

  $('aesPass').addEventListener('input', updatePass);
  $('aesShow').addEventListener('click', () => { const i = $('aesPass'); i.type = i.type === 'password' ? 'text' : 'password'; });
  $('genPass').addEventListener('click', () => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    const a = new Uint8Array(20);
    crypto.getRandomValues(a);
    $('aesPass').value = Array.from(a, (b) => chars[b % chars.length]).join('');
    updatePass();
    copyText($('aesPass').value);
  });
  $('aesEnc').addEventListener('click', aesEncrypt);
  $('aesDec').addEventListener('click', aesDecrypt);
  $('aesTamper').addEventListener('click', tamperAes);
  $('aesCopy').addEventListener('click', () => $('aesOut').value && copyText($('aesOut').value));
  $('aesSave').addEventListener('click', () => $('aesOut').value && download('aes-output.txt', $('aesOut').value));

  $('clEnc').addEventListener('click', () => runClassic(true));
  $('clDec').addEventListener('click', () => runClassic(false));
  $('clSwap').addEventListener('click', () => { const t = clText.value; clText.value = clOut.textContent; clOut.textContent = t; toast('🔄 Swap fatto'); });
  $('clCopy').addEventListener('click', () => clOut.textContent && copyText(clOut.textContent));
  $('clBrute').addEventListener('click', () => {
    const txt = clText.value || '';
    if (!txt) return toast('Scrivi un testo');
    const rows = bruteForceCaesar(txt);
    const best = rows[0].sh;
    $('bruteBox').innerHTML = rows.slice(0, 8).map((r) => '<div class="brute-row' + (r.sh === best ? ' best' : '') + '" data-sh="' + r.sh + '">' +
      '<span class="sh">' + r.sh + '</span><span class="tx">' + esc(r.d.slice(0, 110)) + '</span></div>').join('');
    $('bruteBox').classList.remove('hidden');
    $('freqBox').classList.add('hidden');
    toast('🔍 Miglior scorrimento: ' + best);
  });
  $('bruteBox').addEventListener('click', (e) => {
    const r = e.target.closest('[data-sh]');
    if (r) { $('clShift').value = r.dataset.sh; $('clOut').textContent = caesarShift(clText.value || '', +r.dataset.sh); }
  });
  $('clFreq').addEventListener('click', renderFreq);

  [hashInput, hmacKey, hashAlg, hashFmt].forEach((el) => el.addEventListener('input', computeHash));
  $('hashCopy').addEventListener('click', () => hashOut.textContent !== '…' && copyText(hashOut.textContent));
  $('fileDrop').addEventListener('click', () => $('fileInput').click());
  $('fileInput').addEventListener('change', async function () {
    const f = this.files[0];
    if (!f) return;
    hashOut.textContent = '⏳ hash del file…';
    const data = await f.arrayBuffer();
    hashOut.textContent = '📄 ' + f.name + '\n' + fmtDigest(await digestData(data), hashFmt.value);
    toast('Hash del file calcolato');
  });
  ['dragenter', 'dragover'].forEach((ev) => $('fileDrop').addEventListener(ev, (e) => { e.preventDefault(); $('fileDrop').classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => $('fileDrop').addEventListener(ev, (e) => { e.preventDefault(); $('fileDrop').classList.remove('over'); }));
  $('fileDrop').addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) $('fileInput').files = e.dataTransfer.files; $('fileInput').dispatchEvent(new Event('change')); });
  $('cmpBtn').addEventListener('click', () => {
    const a = $('cmpA').value.trim(), b = $('cmpB').value.trim();
    if (!a || !b) return toast('Inserisci due digest');
    let html = '';
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) html += a[i] === b[i] ? '<span class="same">' + esc(a[i] || ' ') + '</span>' : '<span class="chg">' + esc(b[i] || a[i]) + '</span>';
    $('diffOut').innerHTML = html;
    $('diffOut').classList.remove('hidden');
    toast(a === b ? '✅ Digest identici' : '⚠️ Digest diversi');
  });

  $('kdfRun').addEventListener('click', runKdf);
  $('powRun').addEventListener('click', runPow);
  $('powCancel').addEventListener('click', () => { powCancel = true; });

  $('demoPair').addEventListener('click', () => {
    vp.value = randomPrimeSmall(200).toString();
    vq.value = randomPrimeSmall(200).toString();
    vm.value = String(Math.floor(Math.random() * 100) + 2);
  });
  $('runViz').addEventListener('click', runViz);
  $('vizPause').addEventListener('click', () => {
    vizPaused = !vizPaused;
    $('vizPause').innerHTML = vizPaused ? '<svg><use href="#i-play"/></svg>riprendi' : '<svg><use href="#i-pause"/></svg>pausa';
  });
  $('vizToVault').addEventListener('click', () => {
    selectTab('vault');
    if (vizResult === true) setVaultState('verified');
    else if (vizResult === false) setVaultState('error');
    else setVaultState('idle');
  });

  $('vaultEncTest').addEventListener('click', () => { setVaultState('encrypt'); toast('Caveau: stato cifratura'); });
  $('vaultDecTest').addEventListener('click', () => { setVaultState('decrypt'); toast('Caveau: stato decifratura'); });
  $('vaultErrTest').addEventListener('click', () => { setVaultState('error'); toast('Caveau: stato errore'); });

  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => selectTab(t.dataset.tab)));
  $('rsaHelp').addEventListener('click', () => $('helpModal').classList.add('on'));
  $('helpClose').addEventListener('click', () => $('helpModal').classList.remove('on'));
  $('helpModal').addEventListener('click', (e) => { if (e.target === $('helpModal')) $('helpModal').classList.remove('on'); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $('helpModal').classList.remove('on');
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      const tab = document.querySelector('.tab.on').dataset.tab;
      const actions = {
        rsa: () => $('enc').click(), aes: () => $('aesEnc').click(),
        classic: () => $('clEnc').click(), hash: computeHash, visual: runViz
      };
      (actions[tab] || computeHash)();
    }
  });
}

/* ── Boot ─────────────────────────────────────────────────────────── */
function boot() {
  initGlass();
  initVault();
  applyTheme();
  bindEvents();
  $('plain').value = 'ciao, è un messaggio segreto';
  $('signText').value = 'la risposta è 42';
  updatePass();
  const restored = loadKey();
  if (restored) {
    setCurrent(restored);
    $('rsaLog').innerHTML = '<span class="good">🔑 Chiavi recuperate dal salvataggio locale.</span>';
  } else {
    generateWithWorker(512);
  }
  computeHash();
  refreshGlass();
}

window.__lab = {
  get current() { return current; },
  setCurrent(k) { setCurrentManual(k); },
  modPow, isProbablyPrime, generateKeypair: Core.generateKeypair, caesarShift, vigenere, atbash,
  railFence, xorText, xorHex, frequencyAnalysis, factorize, rsaCrtDecrypt, runViz,
  setVaultState, getVaultState, Core
};

boot();
