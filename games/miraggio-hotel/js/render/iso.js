/* Miraggio Hotel — proiezione isometrica e ordine di disegno. Puro: niente DOM, testato in Node.
   Unità "asset" (immagini 2x): casella 112 x 56. In CSS px tutto è metà. */
export const TW = 112;
export const TH = 56;

/* punto di griglia (c, r) -> px asset rispetto all'origine della griglia */
export function toScreen(c, r) { return [(c - r) * TW / 2, (c + r) * TH / 2]; }
/* px asset (rispetto all'origine) -> punto di griglia continuo */
export function toGrid(x, y) {
  const a = x / (TW / 2), b = y / (TH / 2);
  return [(a + b) / 2, (b - a) / 2];
}
export function tileAt(x, y) { const [c, r] = toGrid(x, y); return [Math.floor(c), Math.floor(r)]; }

/* Rettangolo occupato in coordinate continue: [x0, x1) lungo c, [y0, y1) lungo r. */
export function rectOfProp(p, foot) {
  const [fc, fr] = p.dir === 1 ? [foot[1], foot[0]] : foot;
  return { x0: p.c, x1: p.c + fc, y0: p.r, y1: p.r + fr };
}
export function rectOfPoint(c, r) { return { x0: c, x1: c, y0: r, y1: r }; }

/* A sta dietro B se finisce prima lungo c o lungo r (le impronte non si sovrappongono su quell'asse). */
export function behind(a, b) { return a.x1 <= b.x0 || a.y1 <= b.y0; }

/* Ordina per disegno (dal fondo al davanti). items: { rect, layer? } — layer 0 a terra (tappeti), 1 normale.
   Ordinamento topologico O(n²): basta per le ~40 cose di una stanza. */
export function depthSort(items) {
  const n = items.length;
  const order = [];
  const ground = items.filter((it) => it.layer === 0).sort((a, b) => (a.rect.x0 + a.rect.y0) - (b.rect.x0 + b.rect.y0));
  const rest = items.filter((it) => it.layer !== 0);
  const m = rest.length;
  const indeg = new Array(m).fill(0);
  const out = Array.from({ length: m }, () => []);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < m; j++) {
      if (i === j) continue;
      const a = rest[i].rect, b = rest[j].rect;
      const ab = behind(a, b), ba = behind(b, a);
      if (!ab && !ba) {
        // sovrapposti: chi sta dentro l'impronta di un oggetto (seduto, sdraiato) va sopra
        const pa = a.x0 === a.x1, pb = b.x0 === b.x1;
        if (pb && !pa) { out[i].push(j); indeg[j]++; }
        continue;
      }
      if (ab && !ba) { out[i].push(j); indeg[j]++; }
      else if (ab && ba && i < j) {
        // separati su entrambi gli assi in direzioni opposte: decide la somma dei centri
        const ca = a.x0 + a.x1 + a.y0 + a.y1, cb = b.x0 + b.x1 + b.y0 + b.y1;
        if (ca <= cb) { out[i].push(j); indeg[j]++; } else { out[j].push(i); indeg[i]++; }
      }
    }
  }
  const key = (i) => { const r = rest[i].rect; return (r.x0 + r.x1 + r.y0 + r.y1) + (rest[i].tie || 0) * 1e-3; };
  const ready = [];
  for (let i = 0; i < m; i++) if (!indeg[i]) ready.push(i);
  const done = new Array(m).fill(false);
  while (order.length < m) {
    if (!ready.length) {
      // ciclo (sovrapposizioni): sblocca il più arretrato
      let best = -1;
      for (let i = 0; i < m; i++) if (!done[i] && (best < 0 || key(i) < key(best))) best = i;
      ready.push(best);
      indeg[best] = 0;
    }
    ready.sort((a, b) => key(a) - key(b));
    const i = ready.shift();
    if (done[i]) continue;
    done[i] = true;
    order.push(i);
    for (const j of out[i]) if (!done[j] && --indeg[j] === 0) ready.push(j);
  }
  void n;
  return [...ground, ...order.map((i) => rest[i])];
}
