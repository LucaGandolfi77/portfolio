/* Everything outside the operating field. Each function returns a DOM screen. */
import { LESSONS, FAILED } from './lessons.js';
import { lessons } from '../sim/debrief.js';
import { h, scarSVG, seaMark } from './dom.js';
import { L, t, addStrings } from './i18n.js';
import { ART, CREW } from '../data/crew.js';
import { FACES } from '../data/story.js';
import { WINDS } from '../watch.js';

addStrings({
  sub: ['Il respiro', 'Breath'], start: ['Sali a bordo', 'Come aboard'], cont: ['Continua', 'Continue'], log: ['Registro', 'Log'], opts: ['Opzioni', 'Options'], help: ['Come si opera', 'How to operate'], watch: ['Guardia di notte', 'Night watch'],
  fiction: ['Storia di fantasia. Non insegna medicina e non descrive procedure reali.', 'A work of fiction. It teaches no medicine and describes no real procedure.'],
  first: ['Prima di salpare', 'Before we sail'], begin: ['Si parte', 'Cast off'], hand: ['Mano', 'Hand'], right: ['Destra', 'Right'], leftH: ['Sinistra', 'Left'], blood: ['Sangue', 'Blood'], red: ['Rosso', 'Red'], blue: ['Ridotto, blu', 'Reduced, blue'], language: ['Lingua', 'Language'],
  level: ['Mare', 'Sea'], calmo: ['Calmo', 'Calm'], mosso: ['Mosso', 'Choppy'], burrasca: ['Burrasca', 'Gale'],
  'd.calmo': ['Tolleranza larga, perdite lente, più aiuti.', 'Wide margins, slow bleeding, more help.'], 'd.mosso': ['Come è stato pensato.', 'As intended.'], 'd.burrasca': ['La nave rolla, nessun segno di aiuto, una sola rianimazione.', 'The ship rolls, no guide marks, one rescue only.'],
  offset: ['Punta sopra il dito', 'Tip above finger'], none: ['Sotto', 'Under'], near: ['Vicina', 'Near'], normal: ['Media', 'Medium'], far: ['Lontana', 'Far'], calmfx: ['Lampi e oscillazioni', 'Flashes and sway'], full: ['Pieni', 'Full'], less: ['Ridotti', 'Reduced'], haptics: ['Vibrazione', 'Vibration'], on: ['Sì', 'On'], off: ['No', 'Off'], sfx: ['Suoni', 'Sounds'], music: ['Musica', 'Music'],
  close: ['Chiudi', 'Close'], back2: ['Indietro', 'Back'], toLog: ['Registro', 'Log'], operate: ['In sala', 'Operate'], best: ['Migliore', 'Best'], retry: ['Rifai', 'Again'], next: ['Avanti', 'Next'], skip: ['Salta', 'Skip'], resume: ['Riprendi', 'Resume'], restart: ['Ricomincia', 'Start over'], leave: ['Lascia la sala', 'Leave theatre'], paused: ['In attesa', 'Paused'], years: ['anni', 'years old'],
  r3: ['Bonaccia', 'Dead calm'], r2: ['Mare calmo', 'Calm sea'], r1: ['Mare mosso', 'Choppy sea'], r0: ['Burrasca superata', 'Gale survived'],
  precision: ['Mano', 'Hand'], calm: ['Calma', 'Calm'], order: ['Ordine', 'Order'], pace: ['Passo', 'Pace'], life: ['Paziente', 'Patient'],
  bestDone: ['Il gesto migliore', 'Your best gesture'], worst: ['Da rivedere', 'Worth another look'], whyT: ['Cosa è successo', 'What happened'], newBest: ['Il tuo miglior risultato', 'Your best result'], borrowed: ['secondi di respiro presi in prestito', 'seconds of breath borrowed'],
  failT: ['Lo riportano in reparto', 'Taken back to the ward'], failB: ['Nives ha ripreso il battito per un filo. Il paziente è vivo, l’operazione no. Si può ricominciare da dove le cose hanno cominciato ad andare storte.', 'Nives brought the beat back by a thread. The patient lives; the operation doesn’t. You can pick it up from where things started going wrong.'], failBN: ['Teo ha ripreso il battito per un filo. È viva. Si può ricominciare da dove le cose hanno cominciato ad andare storte.', 'Teo brought the beat back by a thread. She’s alive. You can pick it up from where things started going wrong.'], fromHere: ['Riprendi da lì', 'Pick it up there'],
  locked: ['Non ancora', 'Not yet'], watchL: ['Si apre dopo la terza operazione.', 'Opens after the third operation.'], watchB: ['Tre pazienti, tre venti contrari, uguali per tutti fino a mezzanotte. Nessuna storia, solo le mani.', 'Three patients, three foul winds, the same for everyone until midnight. No story, just hands.'], tonight: ['Stanotte', 'Tonight'], bestTonight: ['Il tuo meglio stanotte', 'Your best tonight'], takeWatch: ['Monta di guardia', 'Take the watch'], watchEnd: ['Fine della guardia', 'End of watch'], winter: ['Un inverno sulla Bonaccia', 'A winter on the Bonaccia'], legacy: ['Il salvataggio del vecchio Scalpel 2 è stato messo da parte, intatto. Le operazioni sono tutte nuove, quindi si riparte dalla prima.', 'Your save from the old Scalpel 2 has been set aside, untouched. The operations are all new, so you start from the first.'],
  scars: ['Le cicatrici sono quelle che hai fatto tu.', 'The scars are the ones you made.'], credits: ['Fine', 'The end'], again: ['Torna al registro', 'Back to the log'], loading: ['Preparo la sala…', 'Preparing the theatre…'], lost: ['La grafica si è interrotta: sto riprendendo.', 'Graphics were interrupted: recovering.'], update: ['Nuova versione pronta', 'New version ready'], reload: ['Aggiorna', 'Update'], home: ['Titolo', 'Title'], noGL: ['Questo dispositivo non riesce ad avviare la grafica 3D (WebGL 2).', 'This device cannot start 3D graphics (WebGL 2).'], fail: ['Non riesco a caricare la sala. Controlla la rete e riprova.', 'Could not load the theatre. Check your connection and try again.'],
});
const face = (id) => `${ART}face_${id}.webp`;
const btn = (label, fn, cls = '') => h(`button.b${cls}`, { type: 'button', onclick: fn }, label);
const bg = (name) => h('img.bg', { src: `${ART}bg_${name}.webp`, alt: '', draggable: 'false' });
/** Segmented choice. */
export function seg(label, opts, value, set) {
  const row = h('div.seg', { role: 'group', 'aria-label': label }), all = opts.map(([v, text]) => { const b = h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => { all.forEach((q) => q.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); set(v); } }, text); return b; }); row.append(...all); return h('div.field', null, h('span', null, label), row);
}
const slider = (label, v, set) => h('label.field', null, h('span', null, label), h('input', { type: 'range', min: 0, max: 1, step: .05, value: v, oninput: (e) => set(+e.target.value) }));

export function title(a) {
  const s = a.save, going = Object.keys(s.done).length || s.scene.prologue;
  return h('div.scr.title', null, bg(s.ended ? 'sea_dawn' : 'sea_dusk'), h('div.shade'),
    h('header', null, h('h1', null, 'Scalpel 2'), h('p.sub', null, t('sub'))),
    h('nav', null, btn(t(going ? 'cont' : 'start'), () => a.go(going ? 'log' : 'first'), '.main'), h('div.row', null, btn(t('opts'), () => a.go('options', 'title')), btn(t('help'), () => a.go('help', 'title'))), h('small', null, t('fiction'))));
}
export function first(a) {
  const s = a.save.set, redraw = () => a.go('first');
  return h('div.scr.paper', null, h('div.page', null, h('h2', null, t('first')), h('p', null, t('fiction')), a.save.legacy && h('p.note', null, t('legacy')),
    seg(t('language'), [['it', 'Italiano'], ['en', 'English']], s.lang, (v) => { a.set('lang', v); redraw(); }), seg(t('hand'), [[false, t('right')], [true, t('leftH')]], s.left, (v) => a.set('left', v)), seg(t('blood'), [[false, t('red')], [true, t('blue')]], s.pale, (v) => a.set('pale', v)), levels(a)),
    h('footer', null, btn(t('begin'), () => a.begin(), '.main')));
}
function levels(a) { const d = h('small.hint', null, t(`d.${a.save.set.level}`)); return h('div', null, seg(t('level'), ['calmo', 'mosso', 'burrasca'].map((k) => [k, t(k)]), a.save.set.level, (v) => { a.set('level', v); d.textContent = t(`d.${v}`); }), d); }
export function options(a, back) {
  const s = a.save.set, B = (k, l, x, y) => seg(t(l), [[false, t(x)], [true, t(y)]], s[k], (v) => a.set(k, v));
  return h('div.scr.paper', null, h('div.page', null, h('h2', null, t('opts')),
    levels(a), seg(t('offset'), ['none', 'near', 'normal', 'far'].map((k) => [k, t(k)]), s.offset, (v) => a.set('offset', v)), B('left', 'hand', 'right', 'leftH'), B('pale', 'blood', 'red', 'blue'), B('calmfx', 'calmfx', 'full', 'less'), 'vibrate' in navigator && B('haptics', 'haptics', 'off', 'on'),
    slider(t('sfx'), s.sfx, (v) => a.set('sfx', v)), slider(t('music'), s.music, (v) => a.set('music', v)), seg(t('language'), [['it', 'Italiano'], ['en', 'English']], s.lang, (v) => { a.set('lang', v); a.go('options', back); }), h('p.small', null, t('fiction'))),
    h('footer', null, btn(t('close'), () => a.go(back), '.main')));
}
const HELP = [
  ['scalpel', ['Scorri lungo il segno. Lento incide, veloce graffia, troppo lento va a fondo.', 'Slide along the mark. Slow cuts, fast only scratches, too slow goes deep.']], ['retractor', ['Tira e il tessuto segue in ritardo. Lascia quando è aperto.', 'Pull; the tissue follows late. Let go when it is open.']], ['forceps', ['Afferra e segui la freccia. Dentro la corsia non tocchi niente.', 'Grip and follow the arrow. Inside the lane you touch nothing.']], ['clamp', ['Appoggia e scendi: conta tre scatti.', 'Set it and slide down: count three clicks.']],
  ['needle', ['Da un punto all’altro. Per un nodo: un giro intorno, poi tira.', 'From dot to dot. For a knot: once around, then pull.']], ['suction', ['Muovila. Se resta ferma, si attacca.', 'Keep it moving. Held still, it sticks.']], ['cautery', ['Tieni sul vaso finché l’arco è verde. Su un campo bagnato non scalda.', 'Hold on the vessel until the arc turns green. It won’t heat in a wet field.']], ['syringe', ['Tocca il punto e scendi piano fino alla tacca.', 'Touch the spot and slide down slowly to the mark.']], ['gauze', ['Tampona, quando non sai da dove cominciare. Poi ricordati di toglierla.', 'Buys time when you don’t know where to begin. Then remember to take it out.']], ['probe', ['Vede sotto la pelle, solo dove passa.', 'Sees under the skin, only where it passes.']], ['fingers', ['Per toccare, premere, e riportare un battito.', 'To touch, to press, and to bring back a beat.']],
];
export function help(a, back) {
  return h('div.scr.paper', null, h('div.page', null, h('h2', null, t('help')),
    h('div.breath', null, h('i'), h('p', null, L(['Tutto si muove con il respiro. Quando il petto riposa, il cerchio diventa verde: è il tuo momento. Con Fermo la quiete dura di più, ma l’ossigeno scende.', 'Everything moves with the breath. When the chest rests the circle turns green: that is your moment. Hold makes the stillness last, but oxygen falls.']))),
    h('p', null, L(['La punta dello strumento sta sopra il dito, così vedi dove lavori.', 'The tip of the instrument sits above your finger, so you can see where you work.'])), h('ul.tools', null, HELP.map(([k, d]) => h('li', null, h('img', { src: `${ART}tool_${k}.webp`, alt: '' }), h('p', null, h('b', null, t(k)), L(d)))))),
    h('footer', null, btn(t('close'), () => a.go(back), '.main')));
}
export function log(a) {
  const s = a.save, all = a.ops.length;
  const list = h('ol.ops', null, a.ops.map((o, i) => { const r = s.done[o.id], open = i < s.open; const P = o.patient;
    return h(`li${r ? '.done' : ''}${open ? '' : '.locked'}`, null, h('button', { type: 'button', disabled: !open, onclick: () => a.go('brief', o.id) }, h('span.ph', null, open && h('img', { src: face(P.face), alt: '' })), h('span.tx', null, h('b', null, open ? L(o.title) : t('locked')), h('small', null, open ? P.name : `${i + 1} / ${all}`), r && h('small.rk', null, t(`r${r.rank}`), ' · ', String(r.total))), r && scarSVG(r.scar))); }));
  const cur = list.children[Math.min(s.open, all) - 1]; setTimeout(() => cur?.scrollIntoView({ block: 'center' }), 30);
  return h('div.scr.paper.logbook', null, h('div.page', null, h('h2', null, t('winter')), list, Object.keys(s.done).length > 0 && h('p.small', null, t('scars'))),
    h('footer', null, h('div.row', null, btn(t('watch'), () => a.go('watch'), s.open > 3 || s.done.gatta ? '' : '.dim'), s.ended && btn(t('credits'), () => a.finale()), btn(t('opts'), () => a.go('options', 'log')), btn(t('home'), () => a.go('title')))));
}
export function brief(a, id) {
  const o = a.ops.find((q) => q.id === id), st = a.story[id], r = a.save.done[id], P = o.patient, two = o.duo?.[1].patient;
  return h('div.scr.paper', null, h('div.page.chart', null, h('div.clip'), h('div.head', null, h('img', { src: face(P.face), alt: '' }), two && h('img.two', { src: face(two.face), alt: '' }), h('div', null, h('h2', null, L(o.title)), h('p', null, two ? `${P.name}, ${two.name}` : `${P.name}, ${P.age} ${t('years')}`), !two && h('small', null, L(P.job)))),
    h('p.lead', null, L(st.chart)), h('p.idea', null, L(st.idea)), levels(a), r && h('p.small', null, `${t('best')}: ${t(`r${r.rank}`)}, ${r.total}`)),
    h('footer', null, btn(t('operate'), () => a.play(id), '.main'), h('div.row', null, btn(t('back2'), () => a.go('log')))));
}
/** Story: one line at a time, tap anywhere. */
export function scene(a, sc, done) {
  let i = -1, typing = 0; const pic = h('img.who', { alt: '' }), name = h('b'), text = h('p', { 'aria-live': 'polite' }), box = h('div.say', null, name, text);
  const show = () => { const l = sc.lines[i]; clearInterval(typing); const who = l[0], c = CREW[who]; pic.hidden = !who; if (who) { pic.src = face(c?.face || who); pic.classList.remove('in'); void pic.offsetWidth; pic.classList.add('in'); } name.textContent = who ? L(c?.short || FACES[who]) : ''; box.classList.toggle('nar', !who); const full = L([l[1], l[2]]); let n = 0; text.textContent = ''; text.dataset.full = full; const ghost = document.createElement('span'); ghost.style.visibility = 'hidden'; const vis = document.createElement('span'); text.append(vis, ghost); ghost.textContent = full;
    if (a.save.set.calmfx || matchMedia('(prefers-reduced-motion:reduce)').matches) { vis.textContent = full; ghost.textContent = ''; return; } typing = setInterval(() => { n += 2; vis.textContent = full.slice(0, n); ghost.textContent = full.slice(n); if (n >= full.length) { clearInterval(typing); typing = 0; } }, 26); };
  const finish = () => { clearInterval(typing); done(); };
  const step = () => { if (typing) { clearInterval(typing); typing = 0; text.textContent = text.dataset.full; return; } if (++i >= sc.lines.length) finish(); else { a.snd('ui'); show(); } };
  const el = h('div.scr.scene', { onclick: step }, bg(sc.bg), h('div.shade'), pic, box, h('footer', null, btn(t('skip'), (e) => { e.stopPropagation(); finish(); }, '.thin'), h('button.b.go', { type: 'button', 'aria-label': t('next'), onclick: (e) => { e.stopPropagation(); step(); } }, '›')));
  i = 0; show(); return el;
}
const bars = (r) => h('div.bars', null, ['precision', 'calm', 'order', 'pace', 'life'].map((k) => h('div', null, h('span', null, t(k)), h('i', null, h('u', { style: `transform:scaleX(${r[k] / 100})` })), h('b', null, String(r[k])))));
export function result(a, o, r, improved, onNext) {
  const find = (id) => { for (const d of o.duo || [o]) { const p = d.phases.find((q) => q.id === id); if (p) return L(p.goal || p.ask); } return ''; }, q = r.qs.filter((x) => !['count', 'drain'].includes(o.phases.find((p) => p.id === x.id)?.type)).sort((x, y) => y.q - x.q), hi = q[0], less = lessons(r.costs);
  return h('div.scr.paper', null, h('div.page.res', null, h('div.rank', null, seaMark(r.rank), h('h2', null, t(`r${r.rank}`)), h('b.tot', null, String(r.total))), improved && h('p.new', null, t('newBest')), scarSVG(r.scar, '.big'), ...less.map((c) => h('p.gest.lo', null, h('small', null, c.id ? `${t('worst')}: ${find(c.id)}` : t('worst')), L(LESSONS[c.code]))), bars(r), h('p.small', null, `${r.held} ${t('borrowed')}`),
    hi && h('p.gest', null, h('small', null, t('bestDone')), find(hi.id))),
    h('footer', null, btn(t('next'), onNext, '.main'), h('div.row', null, btn(t('retry'), () => a.play(o.id)), btn(t('toLog'), () => a.go('log')))));
}
export function failed(a, o, snap, why) {
  return h('div.scr.paper.failed', null, h('div.page', null, h('img.solo', { src: face(o.id === 'nives' ? 'teo' : 'nives'), alt: '' }), h('h2', null, t('failT')), h('p.lead', null, t(o.id === 'nives' ? 'failBN' : 'failB')), FAILED[why] && h('p.gest.lo', null, h('small', null, t('whyT')), L(FAILED[why]))),
    h('footer', null, snap && btn(t('fromHere'), () => a.resumeFrom(), '.main'), h('div.row', null, btn(t('restart'), () => a.restart()), btn(t('toLog'), () => a.leave()))));
}
export function pause(a) { return h('div.scr.veil', { role: 'dialog', 'aria-label': t('paused') }, h('div.card', null, h('h2', null, t('paused')), btn(t('resume'), () => a.unpause(), '.main'), btn(t('restart'), () => a.restart()), btn(t('opts'), () => a.go('options', 'pause')), btn(t('help'), () => a.go('help', 'pause')), btn(t('leave'), () => a.leave()))); }
export function watch(a, sh) {
  const w = a.save.watch, open = a.save.open > 3 || !!a.save.done.gatta;
  return h('div.scr.night', null, bg('sea_storm'), h('div.shade'), h('div.page', null, h('h2', null, t('watch')), h('p', null, open ? t('watchB') : t('watchL')), open && h('ol.winds', null, sh.map((q) => { const o = a.ops.find((x) => x.id === q.id), wd = WINDS[q.wind]; return h('li', null, h('img', { src: face(o.patient.face), alt: '' }), h('p', null, h('b', null, L(o.title)), h('span', null, L(wd.name), ': ', L(wd.text)))); })), open && w.day === a.day && w.best > 0 && h('p.small', null, `${t('bestTonight')}: ${w.best} / 300`)),
    h('footer', null, open && btn(t('takeWatch'), () => a.startWatch(), '.main'), h('div.row', null, btn(t('back2'), () => a.go('log')))));
}
export function watchEnd(a, res, sum, best) {
  return h('div.scr.night', null, bg('sea_dawn'), h('div.shade'), h('div.page', null, h('h2', null, t('watchEnd')), h('p.sum', null, h('b', null, String(sum)), ' / 300'), h('ol.winds', null, res.map((r) => h('li', null, h('img', { src: face(r.face), alt: '' }), h('p', null, h('b', null, L(r.title)), h('span', null, r.ok ? `${t(`r${r.rank}`)}, ${r.total}` : t('failT'))), r.scar && scarSVG(r.scar)))), h('p.small', null, `${t('bestTonight')}: ${best}`)),
    h('footer', null, btn(t('toLog'), () => a.go('log'), '.main')));
}
/** The last page: every patient of the winter with the scar you gave them. */
export function album(a) {
  return h('div.scr.paper.album', null, h('div.page', null, h('h2', null, t('winter')), h('div.grid', null, a.ops.map((o) => { const r = a.save.done[o.id]; return h('figure', null, h('img', { src: face(o.patient.face), alt: '' }), scarSVG(r?.scar), h('figcaption', null, o.patient.name.split(' ')[0])); })), h('p.lead', null, L(['Nessuna è perfetta. Tengono tutte.', 'None of them is perfect. All of them hold.']))), h('footer', null, btn(t('again'), () => a.go('log'), '.main')));
}
