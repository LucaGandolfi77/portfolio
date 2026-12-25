let lang = 'it';
export const setLang = (l) => { lang = l === 'en' ? 'en' : 'it'; document.documentElement.lang = lang; };
export const getLang = () => lang;
/** [it, en] → current language */
export const L = (p) => (Array.isArray(p) ? p[lang === 'en' ? 1 : 0] : p ?? '');
const S = {
  scalpel: ['Bisturi', 'Scalpel'], retractor: ['Gancio', 'Hook'], forceps: ['Pinza', 'Forceps'], clamp: ['Morsa', 'Clamp'], needle: ['Ago', 'Needle'], suction: ['Aspira', 'Suction'], cautery: ['Cauterio', 'Cautery'], syringe: ['Siringa', 'Syringe'], gauze: ['Garza', 'Gauze'], probe: ['Sonda', 'Probe'], fingers: ['Mano', 'Hand'],
  hold: ['Fermo', 'Hold'], breathe: ['Respira', 'Breathe'], pause: ['Pausa', 'Pause'], o2: ['Ossigeno', 'Oxygen'], pulse: ['Battito', 'Pulse'],
  goBed: ['Passa a', 'Go to'], bedDone: ['Questo letto è a posto. Resta l’altro.', 'This bed is done. The other one remains.'],
  crisis: ['Il cuore si è fermato. Tocca quando il cerchio si chiude: otto volte.', 'The heart has stopped. Tap when the ring closes: eight times.'], crisisLast: ['Ultima possibilità. Tocca quando il cerchio si chiude.', 'Last chance. Tap when the ring closes.'], back: ['È tornato. Respira.', 'Back with us. Breathe.'],
  'n.onBeat': ['Aspetta fra un battito e l’altro.', 'Wait between one beat and the next.'], 'n.wrongTool': ['Non è lo strumento giusto, qui.', 'Not the right instrument here.'], 'n.wet': ['Troppo bagnato: prima aspira.', 'Too wet: suction first.'], 'n.tooBig': ['Vaso troppo grande: serve un morsetto o un nodo.', 'Too big a vessel: it needs a clamp or a knot.'], 'n.stillBleeding': ['Perde ancora: non puoi chiudere.', 'Still bleeding: you can’t close yet.'], 'n.noGauze': ['Le garze sono finite. Togline una.', 'Out of gauze. Take one back.'], 'n.soaked': ['Una garza è zuppa: non tiene più.', 'A gauze is soaked: it no longer holds.'], 'n.underGauze': ['Togli la garza, prima.', 'Take the gauze off first.'], 'n.notHere': ['Non è qui.', 'Not here.'],
  'h.graze': ['Fuori dal segno', 'Off the mark'], 'h.deep': ['Troppo a fondo', 'Too deep'], 'h.tear': ['Strappo: hai aperto di scatto', 'Tear: opened too fast'], 'h.scrape': ['Hai toccato il bordo', 'You touched the edge'], 'h.yank': ['Tirato troppo forte', 'Pulled too hard'], 'h.crush': ['Stretto troppo', 'Closed too tight'], 'h.snap': ['Filo spezzato', 'Thread snapped'], 'h.nick': ['Taglio dove non serviva', 'Cut in the wrong place'], 'h.prick': ['Punto fuori posto', 'Stray stitch'], 'h.sting': ['Troppo in fretta', 'Too fast'], 'h.nerve': ['Il nervo!', 'The nerve!'], 'h.burn': ['Bruciato', 'Burned'], 'h.gasp': ['Non ce la fa più: respira', 'Out of air: breathing'],
};
export const t = (k) => L(S[k]) || k;
export const addStrings = (o) => Object.assign(S, o);
