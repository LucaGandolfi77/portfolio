/* The second time is never the same patient twice. From the second play on, each operation draws one
   of three cases: the one you know, or one of two complications announced in the theatre by a line. */
const ph = (d, id) => d.phases.find((p) => p.id === id);
const after = (d, id, p) => { d.phases.splice(d.phases.findIndex((q) => q.id === id) + 1, 0, p); };
const fx = (p, e) => { p.fx = p.fx ? [].concat(p.fx, e) : e; };
const say = (d, id, who, it, en) => { ph(d, id).say = [who, it, en]; };
const seal = (id, bleed, goal, o = {}) => ({ id, type: 'seal', on: 'floor', tool: 'cautery', par: 4 + bleed.length * 3, fx: { bleed }, goal, ...o });

export const VARIANTS = {
  vetro: [
    { id: 'altra', make(d) {
      d.objects.push({ id: 'g4', kind: 'glass', model: 'glass_a', surface: true, x: .44, y: .36, z: .03, ang: .8, rot: .8, len: .30, gx: .09, gy: .09, rise: .2, tol: .11 });
      Object.assign(ph(d, 'second'), { ids: ['g2', 'g4'], par: 15, goal: ['Altre due. Se si muovono troppo, premi Fermo', 'Two more. If they move too much, press Hold'] }); say(d, 'second', 'teo', 'Ne ha una anche dall’altra parte. Ma quante finestre ha un faro?', 'There’s one on the other side too. How many windows does a lighthouse have?'); } },
    { id: 'pipa', make(d) { d.breath.clumsy = .8; say(d, 'first', 'nives', 'Quarant’anni di pipa. Oggi il respiro va a strappi: non fidarti del ritmo, guardalo.', 'Forty years of pipe smoke. His breath is ragged today: don’t trust the rhythm, watch it.'); } },
  ],
  nodo: [
    { id: 'colla', make(d) { after(d, 'loop', seal('glue', [{ x: -.22, y: .10, rate: .6 }, { x: .28, y: .08, rate: .6 }], ['Si è scollata e perde: due tocchi', 'It came unstuck and leaks: two touches'], { zoom: 1.12, say: ['teo', 'Era tutto appiccicato. Adesso è scollato, e non so se è meglio.', 'It was all stuck together. Now it isn’t, and I’m not sure that’s better.'] })); } },
    { id: 'onda', make(d) { fx(ph(d, 'skinseal'), { sway: 1.8 }); say(d, 'skinseal', 'oria', 'Qui ponte. L’onda lunga è arrivata prima. Scusatemi.', 'Bridge here. The long swell came early. I’m sorry.'); } },
  ],
  gatta: [
    { id: 'sveglia', make(d) { const T = d.breath.period; after(d, 'count', { id: 'dose2', type: 'inject', x: 0, y: .30, want: .3, on: 'skin', tool: 'syringe', par: 6, fy0: .1, fx: { breath: { period: T * .8 }, sound: 'meow' }, end: { breath: { period: T } }, goal: ['Si sta svegliando: ancora un goccio, non di più', 'She is waking up: one more drop, no more'], say: ['nives', 'Ha mosso i baffi. Un goccio. Se esageri, dorme fino a primavera.', 'Her whiskers moved. One drop. Too much and she sleeps till spring.'] }); } },
    { id: 'mare', make(d) {
      d.objects.push({ id: 'sea', kind: 'glass', model: 'glass_a', scale: .62, x: -.12, y: -.05, z: -.31, ang: 2.6, rot: 2.6, len: .24, gx: -.06, gy: .04, rise: .2, tol: .07, give: .2 });
      after(d, 'ring', { id: 'sea', type: 'extract', ids: ['sea'], on: 'floor', tool: 'forceps', par: 7, zoom: 1.5, goal: ['Anche un vetrino di mare: piano', 'A bit of sea glass too: gently'], say: ['teo', 'Anello, filo, vetro. Questa gatta è una spiaggia.', 'Ring, line, glass. This cat is a beach.'] }); } },
  ],
  buio: [
    { id: 'quattro', make(d) { d.spots = { ...d.spots, m4: [[.13, .28], [.17, .24]] }; const p = ph(d, 'memory'); p.ids = [...p.ids, 'm4']; p.par += 5; fx(p, { bleed: { id: 'm4', at: 'm4', rate: .36 } }); say(d, 'memory', 'teo', 'Quattro. Ne ho visti quattro prima che si spegnesse. O erano le mie dita.', 'Four. I saw four before it went out. Or they were my fingers.'); } },
    { id: 'tosse', make(d) { fx(ph(d, 'memory'), { flicker: .72 }); say(d, 'memory', 'oria', 'Qui ponte. Il generatore vi dà solo un lampo alla volta. Fateveli bastare.', 'Bridge here. The generator will give you one quick flash at a time. Make them count.'); } },
  ],
  ago: [
    { id: 'risale', make(d) { Object.assign(d.objects[0], { x: -.10, y: -.42, ang: 1.2, rot: 1.2, gx: .06, gy: .153, drift: { x: .014, y: .040, r: .015 }, edge: { ...d.objects[0].edge, x: .28, y: .67 } }); say(d, 'scan', 'teo', 'Stavolta sale dritto. La lastra diceva fianco. Io la lastra la butto.', 'This time it’s going straight up. The X-ray said hip. I’m throwing the X-ray away.'); } },
    { id: 'corre', make(d) { d.objects[0].drift = { x: .046, y: .034, r: -.035 }; say(d, 'scan', 'nives', 'Oggi corre: a ogni respiro fa quasi il doppio. Decidi in fretta.', 'It’s running today: nearly twice as far with each breath. Decide quickly.'); } },
  ],
  bolle: [
    { id: 'terza', make(d) {
      d.spots = { ...d.spots, leak3: [[.02, .24], [.0, -.24]] }; ph(d, 'glue').end = null;
      after(d, 'find2', { ...ph(d, 'find2'), id: 'find3', at: 'leak3', goal: ['E una terza. Guarda un respiro intero', 'And a third. Watch one whole breath'], say: ['teo', '…Altre bolle. Ma lui con che cosa la suonava, la tromba?', '…More bubbles. What was he playing that trumpet with?'] });
      after(d, 'glue', { ...ph(d, 'glue'), id: 'glue3', at: 'leak3', end: { flag: 'sealed' }, goal: ['Chiudi anche la terza', 'Shut the third one too'] }); } },
    { id: 'corto', make(d) { d.breath.period = 3.3; say(d, 'skin', 'nives', 'Oggi respira corto: le pause sono briciole. Prendile lo stesso.', 'He’s breathing short today: the rests are crumbs. Take them anyway.'); } },
  ],
  letti: [
    { id: 'capitana', bed: 1, make(d) { fx(ph(d, 'find'), { bleed: { x: -.10, y: -.22, rate: .5 } }); const p = ph(d, 'find'); p.par += 3; p.goal = ['Quattro punti che perdono: chiudili tutti', 'Four leaks: close them all']; } },
    { id: 'fianco', bed: 0, make(d) {
      d.objects.push({ id: 'wood2', kind: 'wood', model: 'splinter', scale: .62, x: -.20, y: .10, z: -.09, ang: 2.4, rot: 2.4, len: .32, gx: -.09, gy: .08, rise: .22, tol: .08, give: .24 });
      after(d, 'tie', { id: 'wood2', type: 'extract', ids: ['wood2'], on: 'floor', tool: 'forceps', par: 8, zoom: 1.3, goal: ['Ce n’è un pezzo più piccolo', 'There is a smaller piece'], say: ['frisia', 'Il boccaporto non era a norma. Lo metta… a verbale.', 'That hatch was not up to code. Put it… on record.'] }); } },
  ],
  cantante: [
    { id: 'allegra', make(d) { d.breath.period = 5.5; d.song = [69, 67, 65, 64, 62, 64, 65, 69, 74, 72, 69, 65]; say(d, 'skin', 'amalia', 'Oggi una più allegra. Le frasi sono corte: tenga il passo.', 'A livelier one today. The phrases are short: do keep up.'); } },
    { id: 'goccia', make(d) { after(d, 'tie', seal('drop', [{ x: -.10, y: .16, rate: .5 }, { x: -.04, y: -.24, rate: .5 }], ['Due gocce prima di cominciare', 'Two drops before we begin'], { zoom: 1.35, say: ['nives', 'Asciuga adesso. Dopo, vicino al nervo, non potrai.', 'Dry it now. Later, by the nerve, you won’t be able to.'] })); } },
  ],
  nives: [
    { id: 'stanco', make(d) { d.breath.clumsy = 1.05; say(d, 'skin', 'teo', 'Mi tremano le mani. Il respiro esce storto. Tu guardala, non contare su di me.', 'My hands are shaking. The breaths come out crooked. Watch her, don’t count on me.'); } },
    { id: 'due', make(d) {
      d.objects.push({ id: 'relic2', kind: 'wood', model: 'relic', scale: .55, x: -.14, y: .10, z: -.34, ang: 2.5, rot: 2.5, len: .28, gx: -.08, gy: .06, rise: .24, tol: .08, give: .24, pulse: true });
      after(d, 'relic', { id: 'relic2', type: 'extract', ids: ['relic2'], on: 'heart', tool: 'forceps', par: 8, zoom: 1.5, goal: ['Si era spezzata: ecco l’altra metà', 'It had snapped: here is the other half'], say: ['teo', 'Due. Erano due. E lei che mi sgridava per una scheggia nel pollice.', 'Two. There were two. And she used to scold me over a splinter in my thumb.'] }); } },
  ],
};
/** Incisions that may be drawn at a slightly different angle without meeting anything. */
const TURN = { nodo: .22, gatta: .2, buio: .12, ago: .25, cantante: .12 };

const copy = (d) => ({ ...d, breath: { ...d.breath }, objects: (d.objects || []).map((o) => ({ ...o })), phases: d.phases.map((p) => ({ ...p })), sheets: d.sheets.map((s) => ({ ...s, slit: s.slit && { ...s.slit } })) });
/** Case k of an operation: 0 is the first one, 1 and 2 are the complications. `turn` goes from -1 to 1. */
export function caseOf(def, k = 0, turn = 0) {
  const v = VARIANTS[def.id]?.[k - 1];
  if (def.duo) { const beds = def.duo.map(copy); v?.make(beds[v.bed]); return { ...def, ...beds[0], n: def.n, duo: beds, vid: v?.id }; }
  const d = copy(def); v?.make(d); d.vid = v?.id; const s = d.sheets[0].slit; if (s && !s.cut) s.rot += turn * (TURN[def.id] || 0); return d;
}
/** Draws a case different from the last one played. */
export function nextCase(def, last = 0, rnd = Math.random) {
  const n = (VARIANTS[def.id]?.length || 0) + 1, k = n > 1 ? ((Number(last) || 0) + 1 + Math.floor(rnd() * (n - 1))) % n : 0;
  return { k, def: caseOf(def, k, rnd() * 2 - 1) };
}
