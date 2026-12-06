/* Lookbook exporter: a high-resolution studio shot composited into a KERF cover or a zine card. */
import { GARMENT, FABRIC, COLOUR, FIT, TWEAK, lookStats } from '../logic/data.js';
import { MAGAZINE, MAGAZINE_TAGLINE } from '../logic/critic.js';
import { SEASONS } from '../logic/calendar.js';
import { esc, bind, pressed, pad2, lookCode } from './dom.js';

const W = 1080, H = 1350;
const SERIF = '"Didot", "Bodoni 72", "Bodoni MT", "Playfair Display", "Times New Roman", Georgia, serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const INK = '#0A0A0A', PAPER = '#F5F5F0', RED = '#C8102E';

function wrap(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}

function specs(look) {
  const top = GARMENT[look.outerwear]?.shape ? GARMENT[look.outerwear] : GARMENT[look.base];
  const f1 = FABRIC[look.fabric], f2 = FABRIC[look.fabric2];
  return { top, f1, f2, st: lookStats(look) };
}

export function composeCover(shot, { look, index, event, house, quote, score }) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.drawImage(shot, 0, 0, W, H);
  const { top, f1 } = specs(look);
  // masthead
  ctx.fillStyle = INK;
  ctx.font = `700 250px ${SERIF}`;
  ctx.textBaseline = 'top';
  ctx.fillText(MAGAZINE, 36, 26);
  ctx.font = `500 22px ${MONO}`;
  ctx.fillText(`${MAGAZINE_TAGLINE.toUpperCase()} // ISSUE ${pad2((event.n % 99) + 1)} // ${event.monthName.toUpperCase()} ${event.year}`, 42, 286);
  ctx.fillStyle = RED;
  ctx.fillRect(42, 322, W - 84, 4);
  // cover lines
  ctx.fillStyle = INK;
  ctx.font = `italic 400 46px ${SERIF}`;
  ctx.fillText(house, 42, 360);
  ctx.font = `400 64px ${SERIF}`;
  ctx.fillText(top.name, 42, 412);
  ctx.font = `500 22px ${MONO}`;
  ctx.fillText(`${f1.name.toUpperCase()} // ${COLOUR[look.colour].name.toUpperCase()}`, 42, 490);
  if (quote) {
    ctx.font = `italic 400 34px ${SERIF}`;
    const y = wrap(ctx, `“${quote}”`, 42, H - 330, 520, 42);
    ctx.font = `500 20px ${MONO}`;
    ctx.fillStyle = RED;
    ctx.fillText(score != null ? `— ${MAGAZINE} CRITIC, ${score}/10` : `— ${MAGAZINE}`, 42, y + 6);
  }
  // footer strip
  ctx.fillStyle = INK;
  ctx.fillRect(0, H - 92, W, 92);
  ctx.fillStyle = PAPER;
  ctx.font = `600 22px ${MONO}`;
  ctx.fillText(lookCode(index, event.code), 36, H - 66);
  ctx.font = `400 18px ${MONO}`;
  ctx.fillText(`${FIT[look.fit].name.toUpperCase()} // ${TWEAK[look.tweak].name.toUpperCase()} // ${SEASONS[event.season].name.toUpperCase()}`, 36, H - 36);
  // a generic scan code (decorative bars, not a real barcode)
  for (let i = 0; i < 38; i++) {
    const w = 1 + ((i * 7919) % 4);
    ctx.fillRect(W - 250 + i * 6, H - 74, w, 52);
  }
  return c;
}

export function composeZine(shot, { look, index, event, house, quote, score }) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const iw = 640;
  // crop the centre of the shot into the left column
  const sw = shot.height * iw / H, sx = (shot.width - sw) / 2;
  ctx.drawImage(shot, sx, 0, sw, shot.height, 0, 0, iw, H);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(iw, 0); ctx.lineTo(iw, H);
  ctx.stroke();
  const x = iw + 32, mw = W - iw - 64;
  const { top, f1, f2, st } = specs(look);
  ctx.fillStyle = INK;
  ctx.textBaseline = 'top';
  ctx.font = `600 22px ${MONO}`;
  ctx.fillText(lookCode(index, event.code), x, 40);
  ctx.font = `400 58px ${SERIF}`;
  let y = wrap(ctx, top.name, x, 84, mw, 62);
  ctx.font = `italic 400 30px ${SERIF}`;
  ctx.fillText(house, x, y + 4);
  y += 64;
  const line = () => { ctx.fillRect(x, y, mw, 2); y += 18; };
  line();
  const row = (k, v) => {
    ctx.font = `500 16px ${MONO}`;
    ctx.fillStyle = '#7d7d77';
    ctx.fillText(k.toUpperCase(), x, y);
    ctx.fillStyle = INK;
    ctx.font = `400 26px ${SERIF}`;
    y = wrap(ctx, v, x, y + 22, mw, 30) + 8;
  };
  row('Fabric', `${f1.name}, weight ${f1.weight}/5`);
  row('Second fabric', `${f2.name}, weight ${f2.weight}/5`);
  row('Pieces', ['base', 'outerwear', 'bottoms', 'footwear', 'accessory'].map(s => GARMENT[look[s]]).filter(g => g.shape).map(g => g.name).join(', '));
  row('Fit // styling', `${FIT[look.fit].name} // ${TWEAK[look.tweak].name}`);
  row('Look weight // statement', `${st.weight} // ${st.statement}`);
  // swatches
  for (const [i, id] of [look.colour, look.colour2].entries()) {
    ctx.fillStyle = COLOUR[id].hex;
    ctx.fillRect(x + i * 150, y, 130, 70);
    ctx.strokeRect(x + i * 150, y, 130, 70);
    ctx.fillStyle = INK;
    ctx.font = `500 15px ${MONO}`;
    ctx.fillText(COLOUR[id].name.toUpperCase(), x + i * 150, y + 80);
  }
  y += 124;
  line();
  if (quote) {
    ctx.font = `italic 400 28px ${SERIF}`;
    y = wrap(ctx, `“${quote}”`, x, y, mw, 36);
    ctx.font = `500 16px ${MONO}`;
    ctx.fillStyle = RED;
    ctx.fillText(score != null ? `— ${MAGAZINE}, ${score}/10` : `— ${MAGAZINE}`, x, y + 4);
  }
  ctx.fillStyle = INK;
  ctx.font = `700 64px ${SERIF}`;
  ctx.fillText(MAGAZINE, x, H - 100);
  ctx.font = `500 14px ${MONO}`;
  ctx.fillText(`ZINE CARD // ${event.code} // ${event.monthName.toUpperCase()} ${event.year}`, x, H - 28);
  return c;
}

export function lookbook(app, params = {}) {
  const { state } = app;
  const last = state.history.at(-1);
  const ctx = {
    looks: params.looks || last?.looks || [],
    event: params.event || (last ? { n: last.n, code: last.code, season: last.season, year: last.year, month: last.month, monthName: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][last.month] } : null),
    quote: params.quote ?? last?.headline,
    score: params.score ?? last?.critic
  };
  if (!ctx.looks.length) return app.go('studio');
  app.ui.lbLook = Math.min(app.ui.lbLook ?? 0, ctx.looks.length - 1);
  app.ui.lbFormat = app.ui.lbFormat || 'cover';
  let url = null;

  function render(preview = '') {
    app.panel.innerHTML = `
      <div class="block tight ink split"><span class="mono">LOOKBOOK // ${esc(ctx.event.code)}</span><span class="mono">${esc(MAGAZINE)}</span></div>
      <div class="looks">${ctx.looks.map((l, i) => `<button class="looktab" data-act="look" data-i="${i}" ${pressed(i === app.ui.lbLook)}>LOOK ${pad2(i + 1)}<i style="background:${COLOUR[l.colour].hex}"></i></button>`).join('')}</div>
      <div class="block"><div class="seg"><button data-act="format" data-id="cover" ${pressed(app.ui.lbFormat === 'cover')}>Magazine cover</button><button data-act="format" data-id="zine" ${pressed(app.ui.lbFormat === 'zine')}>Zine card</button></div>
      <p class="meta" style="margin-top:8px">Turn the model on the stage to choose the angle, then shoot.</p></div>
      <div class="block">${preview || '<p class="meta">No shot yet.</p>'}</div>
      <div class="cta"><button class="btn" data-act="back">← Back</button><button class="btn primary" data-act="shoot">Shoot 1080×1350</button></div>`;
  }
  bind(app.panel, {
    look: el => { app.ui.lbLook = +el.dataset.i; app.stage?.showStudio(ctx.looks[app.ui.lbLook]); render(); },
    format: el => { app.ui.lbFormat = el.dataset.id; render(); },
    back: () => app.go(params.looks ? 'review' : 'studio'),
    shoot: () => {
      if (!app.stage) return app.toast('The lookbook needs 3D.');
      const look = ctx.looks[app.ui.lbLook];
      const shot = app.stage.capture(look);
      const data = { look, index: app.ui.lbLook, event: ctx.event, house: state.house.name, quote: ctx.quote, score: ctx.score };
      const out = app.ui.lbFormat === 'cover' ? composeCover(shot, data) : composeZine(shot, data);
      app.sfx('shutter');
      out.toBlob(blob => {
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        const name = `maison-zero-${ctx.event.code.replace(/\s+/g, '').toLowerCase()}-look${pad2(app.ui.lbLook + 1)}-${app.ui.lbFormat}.png`;
        render(`<img class="lb-preview" alt="${esc(lookCode(app.ui.lbLook, ctx.event.code))} ${app.ui.lbFormat}" src="${url}">
          <div class="row" style="margin-top:10px"><a class="btn primary" href="${url}" download="${name}" style="text-decoration:none">Download PNG</a>
          ${navigator.canShare ? '<button class="btn" data-act="share">Share</button>' : ''}</div>`);
        app.ui.lbBlob = { blob, name };
      }, 'image/png');
    },
    share: async () => {
      const b = app.ui.lbBlob;
      if (!b) return;
      const file = new File([b.blob], b.name, { type: 'image/png' });
      try { if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: MAGAZINE }); } catch { /* cancelled */ }
    }
  });
  app.overlay('');
  app.stage?.showStudio(ctx.looks[app.ui.lbLook]);
  app.stage?.focus('full');
  render();
}
