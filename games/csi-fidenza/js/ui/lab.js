/* Voci di Nebbia — attività di laboratorio (canvas 2D).
   Brevi e chiare: il risultato è deciso dai dati del caso; sbagliare costa
   solo qualche minuto in più (nessun vicolo cieco). */
import { h } from './dom.js';

const PAPER = '#efe6d2', INK = '#2b2622';

function hash(s) { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
function rnd(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function canvas(w, hgt, cls) {
  const c = h('canvas', { class: cls || 'lab-canvas' });
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * dpr; c.height = hgt * dpr;
  c.style.aspectRatio = `${w} / ${hgt}`;
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  return [c, x];
}

/* ---------- battistrada ---------- */
export function drawTread(x, key, w, hgt, cast) {
  x.fillStyle = cast ? '#e9e4da' : '#3a3633'; x.fillRect(0, 0, w, hgt);
  const ink = cast ? 'rgba(90,80,70,.75)' : '#1d1b1a';
  const r = rnd(hash(key));
  x.fillStyle = ink; x.strokeStyle = ink;
  const base = key.replace('-nick', '');
  if (base === 'tractor') {
    for (let y = -20; y < hgt + 20; y += 34) {
      x.beginPath(); x.moveTo(w * 0.1, y); x.lineTo(w * 0.48, y + 22); x.lineTo(w * 0.48, y + 34); x.lineTo(w * 0.1, y + 12); x.fill();
      x.beginPath(); x.moveTo(w * 0.9, y + 17); x.lineTo(w * 0.52, y + 39); x.lineTo(w * 0.52, y + 51); x.lineTo(w * 0.9, y + 29); x.fill();
    }
  } else if (base === 'atv' || base === 'suv') {
    const cols = base === 'suv' ? 4 : 5;
    for (let y = 4; y < hgt; y += 18) for (let c = 0; c < cols; c++) {
      const off = (Math.floor(y / 18) % 2) * 6;
      x.fillRect(w * 0.08 + c * (w * 0.84 / cols) + off, y, w * 0.84 / cols - 8, 12);
    }
  } else if (base === 'quad') {
    // quad: grosse V aperte, poche e distanziate
    x.lineWidth = 9; x.lineCap = 'round';
    for (let y = 0; y < hgt + 30; y += 30) { x.beginPath(); x.moveTo(w * 0.12, y); x.lineTo(w * 0.5, y + 16); x.lineTo(w * 0.88, y); x.stroke(); }
  } else if (base === 'galosh') {
    // soprascarpa di gomma: costole orizzontali fitte, tacco liscio
    for (let y = 8; y < hgt * 0.62; y += 9) x.fillRect(w * 0.18, y, w * 0.64, 4);
    x.fillRect(w * 0.22, hgt * 0.72, w * 0.56, hgt * 0.22);
  } else if (base === 'clog') {
    // zoccolo da laboratorio: puntini regolari
    for (let y = 12; y < hgt - 6; y += 16) for (let c = 0; c < 4; c++) { x.beginPath(); x.arc(w * (0.26 + c * 0.16), y, 4.5, 0, Math.PI * 2); x.fill(); }
  } else if (base === 'boot') {
    // stivaletto da neve: chevron profondi
    x.lineWidth = 6;
    for (let y = 6; y < hgt; y += 20) { x.beginPath(); x.moveTo(w * 0.18, y + 10); x.lineTo(w * 0.5, y); x.lineTo(w * 0.82, y + 10); x.stroke(); }
  } else if (base === 'sneaker') {
    // scarpa da ginnastica: onde
    x.lineWidth = 3;
    for (let y = 6; y < hgt; y += 12) { x.beginPath(); for (let xx = w * 0.15; xx <= w * 0.85; xx += 4) x.lineTo(xx, y + Math.sin(xx / 7) * 3); x.stroke(); }
  } else if (base === 'scooter' || base === 'bike') {
    x.lineWidth = base === 'bike' ? 2 : 4;
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      for (let y = 0; y <= hgt; y += 6) x.lineTo(w * (0.35 + k * 0.15) + Math.sin(y / 9 + k) * 6, y);
      x.stroke();
    }
  } else {
    for (let y = 6; y < hgt; y += 14) { x.fillRect(w * 0.1, y, w * 0.35, 6); x.fillRect(w * 0.55, y + 7, w * 0.35, 6); }
  }
  if (key.endsWith('-nick')) {
    x.fillStyle = cast ? '#e9e4da' : '#3a3633';
    // il taglio sulla spalla: un cuneo netto, ben leggibile anche su telefono
    const nx = w * 0.06, ny = hgt * 0.52, nl = Math.max(16, w * 0.22), nh = Math.max(10, hgt * 0.08);
    x.beginPath(); x.moveTo(nx, ny - nh); x.lineTo(nx + nl, ny); x.lineTo(nx, ny + nh); x.closePath(); x.fill();
    x.strokeStyle = cast ? '#8a3b2a' : '#c8b8a0'; x.lineWidth = 2; x.stroke();
  }
  // grana del calco
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.06})`; x.fillRect(r() * w, r() * hgt, 2, 2); }
}

/* ---------- campioni al microscopio ---------- */
function drawMicro(x, key, w, hgt) {
  const r = rnd(hash(key));
  const cx = w / 2, cy = hgt / 2, R = Math.min(w, hgt) / 2 - 4;
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.clip();
  const bg = { rind: '#e8d9a8', sawdust: '#d8c8a0', clay: '#c9b07a', ink: '#f2efe8', paper: '#f2efe8', paint: '#cfd3d6', fibre: '#ece8de', glass: '#dfe8ec', soot: '#b9b2a8', petrol: '#e9e3d2', mix: '#e9e3d2' };
  const base = key.split('-')[0];
  x.fillStyle = bg[base] || '#e6e0d0'; x.fillRect(0, 0, w, hgt);
  if (base === 'rind') {
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${150 + r() * 40},${110 + r() * 30},40,.55)`; x.beginPath(); x.ellipse(r() * w, r() * hgt, 3 + r() * 9, 2 + r() * 6, r() * 3, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = 'rgba(90,60,30,.7)';
    for (let gx = 20; gx < w; gx += 22) for (let gy = 20; gy < hgt; gy += 22) { x.beginPath(); x.arc(gx, gy, 3.2, 0, Math.PI * 2); x.fill(); }
  } else if (base === 'sawdust' || base === 'fibre') {
    const col = key.includes('blue') ? '#3a5a8a' : key.includes('red') ? '#9a2f2a' : '#8a6a3a';
    x.strokeStyle = col; x.lineCap = 'round';
    for (let i = 0; i < 60; i++) { x.lineWidth = 1 + r() * 3; x.beginPath(); const a = r() * 6, l = 10 + r() * 40, px = r() * w, py = r() * hgt; x.moveTo(px, py); x.quadraticCurveTo(px + 10 * r(), py + 10 * r(), px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    x.fillStyle = 'rgba(60,40,20,.5)'; for (let i = 0; i < 40; i++) x.fillRect(r() * w, r() * hgt, 3, 3);
  } else if (base === 'clay') {
    for (let i = 0; i < 220; i++) { x.fillStyle = `rgba(${170 + r() * 50},${130 + r() * 40},${50 + r() * 30},.8)`; x.beginPath(); x.arc(r() * w, r() * hgt, 1 + r() * 4, 0, Math.PI * 2); x.fill(); }
  } else if (base === 'paint') {
    // sezione trasversale: strati di vernice
    const layers = key.split('-').slice(1);
    const cols = { orange: '#d9692a', grey: '#8d9296', red: '#9a2f2a', white: '#efeee9', primer: '#b9a77a', black: '#2a2a2c', blue: '#33507a', green: '#4a6a4a' };
    let y = hgt * 0.2;
    for (const L of layers) { const th = hgt * 0.6 / layers.length; x.fillStyle = cols[L] || '#888'; x.fillRect(0, y, w, th); y += th; }
    for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.08})`; x.fillRect(r() * w, r() * hgt, 2, 2); }
  } else if (base === 'ink' || base === 'paper') {
    x.strokeStyle = key.includes('green') ? '#2f6a45' : key.includes('blue') ? '#2a3f8a' : '#222';
    x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(w * 0.15, hgt * 0.6); x.bezierCurveTo(w * 0.3, hgt * 0.2, w * 0.6, hgt * 0.9, w * 0.85, hgt * 0.4); x.stroke();
    x.strokeStyle = 'rgba(160,150,130,.4)'; x.lineWidth = 1;
    for (let i = 0; i < 30; i++) { x.beginPath(); x.moveTo(r() * w, r() * hgt); x.lineTo(r() * w, r() * hgt); x.stroke(); }
    if (key.includes('wet')) {
      // carta fradicia: aloni d'acqua e muffa
      for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(120,100,60,${0.12 + r() * 0.15})`; x.beginPath(); x.arc(r() * w, r() * hgt, 12 + r() * 26, 0, Math.PI * 2); x.fill(); }
      for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(60,90,50,.55)'; x.beginPath(); x.arc(r() * w, r() * hgt, 1 + r() * 2.5, 0, Math.PI * 2); x.fill(); }
    }
  } else if (base === 'glass') {
    x.strokeStyle = 'rgba(60,90,110,.7)'; x.lineWidth = 2;
    for (let i = 0; i < 12; i++) { x.beginPath(); const px = r() * w, py = r() * hgt; x.moveTo(px, py); x.lineTo(px + 30 * r(), py + 30 * r()); x.lineTo(px - 20 * r(), py + 25 * r()); x.closePath(); x.stroke(); }
  } else {
    for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(60,50,40,${r() * 0.5})`; x.beginPath(); x.arc(r() * w, r() * hgt, 1 + r() * 3, 0, Math.PI * 2); x.fill(); }
  }
  x.restore();
  x.strokeStyle = INK; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
}

/* ---------- tracciati cromatografici ---------- */
export function drawTrace(x, key, w, hgt, col = INK) {
  x.fillStyle = PAPER; x.fillRect(0, 0, w, hgt);
  x.strokeStyle = 'rgba(43,38,34,.15)'; x.lineWidth = 1;
  for (let gx = 0; gx < w; gx += 20) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, hgt); x.stroke(); }
  const r = rnd(hash(key.split('@')[0]));
  const peaks = [];
  const n = 5 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) peaks.push([0.08 + r() * 0.84, 0.2 + r() * 0.75, 0.006 + r() * 0.014]);
  if (key.includes('+oil')) for (let i = 0; i < 5; i++) peaks.push([0.7 + i * 0.05, 0.25 + r() * 0.2, 0.02]);
  x.strokeStyle = col; x.lineWidth = 2; x.beginPath();
  for (let px = 0; px <= w; px += 2) {
    const t = px / w;
    let v = 0.03 + Math.sin(t * 40) * 0.004;
    for (const [c, a, s] of peaks) v += a * Math.exp(-((t - c) ** 2) / (2 * s * s));
    const y = hgt - 8 - Math.min(1, v) * (hgt - 16);
    px ? x.lineTo(px, y) : x.moveTo(px, y);
  }
  x.stroke();
}

/* ---------- interfaccia comune ---------- */
function shell(root, title, help) {
  root.innerHTML = '';
  const box = h('div', { class: 'lab-game' }, [h('h3', {}, title), h('p', { class: 'lab-help' }, help)]);
  root.append(box);
  return box;
}

/**
 * Avvia l'attività. ctx = { t, L, onMistake } . Restituisce una Promise che si
 * risolve quando il giocatore arriva al risultato.
 */
export function runLab(root, test, ctx) {
  const { t, L } = ctx;
  const p = test.params || {};
  return new Promise((resolve) => {
    let mistakes = 0;
    const wrong = (msgEl) => {
      mistakes++;
      ctx.onMistake?.();
      msgEl.textContent = `${t('labRetry')} ${t('labPenalty', { c: ctx.fmtCost(15) })}`;
      msgEl.classList.add('shake');
      setTimeout(() => msgEl.classList.remove('shake'), 500);
    };
    const done = () => resolve({ mistakes });

    if (test.kind === 'cast') {
      const box = shell(root, t('lab.castTitle'), t('lab.castHelp'));
      const [c, x] = canvas(150, 220, 'lab-canvas tread');
      drawTread(x, p.sample, 150, 220, true);
      const msg = h('p', { class: 'lab-msg', role: 'status' });
      const refs = h('div', { class: 'lab-refs' });
      for (const ref0 of p.refs) {
        const ref = ref0.id || ref0;
        const [rc, rx] = canvas(110, 160, 'lab-canvas tread');
        drawTread(rx, ref, 110, 160, false);
        const b = h('button', { class: 'lab-ref', type: 'button' }, [rc, h('span', {}, ref0.label ? L(ref0.label) : t('refs.' + ref))]);
        b.onclick = () => { if (ref === p.answer) { b.classList.add('ok'); setTimeout(done, 450); } else { b.classList.add('no'); wrong(msg); } };
        refs.append(b);
      }
      box.append(h('div', { class: 'lab-row' }, [h('figure', { class: 'lab-sample' }, [c, h('figcaption', {}, t('lab.sampleLabel'))]), refs]), msg);
    } else if (test.kind === 'micro') {
      const box = shell(root, t('lab.microTitle'), t('lab.microHelp'));
      const [lc, lx] = canvas(160, 160, 'lab-canvas scope');
      const [rc, rx] = canvas(160, 160, 'lab-canvas scope');
      drawMicro(lx, p.left, 160, 160); drawMicro(rx, p.right, 160, 160);
      const target = 0.62;
      const slider = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: '0.1', 'aria-label': t('lab.focus') });
      const msg = h('p', { class: 'lab-msg', role: 'status' });
      const btns = h('div', { class: 'lab-answers' });
      const blur = () => {
        const d = Math.abs(+slider.value - target);
        const px = (d * 14).toFixed(1);
        lc.style.filter = rc.style.filter = `blur(${px}px)`;
        btns.querySelectorAll('button').forEach((b) => { b.disabled = d > 0.12; });
      };
      slider.oninput = blur;
      for (const opt of p.options || ['same', 'different']) {
        const b = h('button', { class: 'btn', type: 'button' }, t('lab.' + opt));
        b.onclick = () => { if (opt === p.answer) { b.classList.add('ok'); setTimeout(done, 400); } else wrong(msg); };
        btns.append(b);
      }
      box.append(h('div', { class: 'lab-row scopes' }, [lc, rc]), h('label', { class: 'lab-slider' }, [h('span', {}, t('lab.focus')), slider]), btns, msg);
      blur();
    } else if (test.kind === 'chroma') {
      const box = shell(root, t('lab.chromaTitle'), t('lab.chromaHelp'));
      const [sc, sx] = canvas(300, 110, 'lab-canvas trace');
      drawTrace(sx, p.sample, 300, 110, '#8a2a2a');
      const msg = h('p', { class: 'lab-msg', role: 'status' });
      const refs = h('div', { class: 'lab-refs traces' });
      for (const ref of p.refs) {
        const [rc, rx] = canvas(300, 80, 'lab-canvas trace');
        drawTrace(rx, ref.id, 300, 80);
        const b = h('button', { class: 'lab-ref wide', type: 'button' }, [rc, h('span', {}, L(ref.label))]);
        b.onclick = () => { if (ref.id === p.answer) { b.classList.add('ok'); setTimeout(done, 450); } else { b.classList.add('no'); wrong(msg); } };
        refs.append(b);
      }
      box.append(h('figure', { class: 'lab-sample wide' }, [sc, h('figcaption', {}, L(p.sampleLabel) || t('lab.sampleLabel'))]), refs, msg);
    } else if (test.kind === 'light') {
      const box = shell(root, t('lab.lightTitle'), t('lab.lightHelp'));
      const [c, x] = canvas(300, 200, 'lab-canvas sheet');
      const slider = h('input', { type: 'range', min: '0', max: '80', step: '1', value: '70', 'aria-label': t('lab.lamp') });
      const read = h('button', { class: 'btn primary', type: 'button', disabled: true }, t('lab.read'));
      const draw = () => {
        const ang = +slider.value;
        const vis = Math.max(0, 1 - ang / 18);
        x.fillStyle = PAPER; x.fillRect(0, 0, 300, 200);
        // scritta del bigliettino
        x.fillStyle = INK; x.font = '600 20px "Courier New", monospace';
        x.fillText(L(p.text) || '', 22, 60);
        // solchi: ombra e luce che compaiono con la luce radente
        let fs = 30;
        do { x.font = `700 ${fs}px Georgia, serif`; fs -= 1; } while (fs > 12 && x.measureText(p.reveal).width > 300 - 44);
        x.fillStyle = `rgba(80,70,60,${0.05 + vis * 0.55})`; x.fillText(p.reveal, 34, 148);
        x.fillStyle = `rgba(255,255,255,${vis * 0.7})`; x.fillText(p.reveal, 33, 146);
        const g = x.createLinearGradient(0, 0, 300, 0);
        g.addColorStop(0, `rgba(255,240,200,${0.4 - ang / 300})`); g.addColorStop(1, 'rgba(0,0,0,.15)');
        x.fillStyle = g; x.fillRect(0, 0, 300, 200);
        read.disabled = vis < 0.55;
      };
      slider.oninput = draw;
      read.onclick = done;
      box.append(c, h('label', { class: 'lab-slider' }, [h('span', {}, t('lab.lamp')), slider]), read);
      draw();
    } else {
      done();
    }
  });
}
