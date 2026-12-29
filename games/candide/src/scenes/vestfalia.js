/* I. The lesson. Any cause may be tied to any end: the tutor is never short of a reason. */
import { V } from '../app/director.js';
const CAUSE = ['nasi', 'gambe', 'pietre', 'porco'], END = ['occhiali', 'calze', 'castello', 'prosciutto'];
const RIGHT = { nasi: 'lunettes', gambe: 'jambes', pietre: 'pierres' };
/* When the pupil ties the wrong end, the tutor needs no more than a breath. Ours, not Voltaire's. */
const WRONG = {
  'nasi-calze': ['I nasi e le calze! Certo: chi ha freddo ai piedi starnutisce. La natura ha fatto il naso per avvisare la calza.', 'Noses and stockings! Naturally: whoever has cold feet sneezes. Nature made the nose to warn the stocking.'],
  'nasi-castello': ['Il naso sporge dal viso come la torre dal castello. Dunque i castelli sono stati costruiti per fare compagnia ai nasi.', 'The nose stands out from the face as the tower from the castle. Hence castles were built to keep noses company.'],
  'nasi-prosciutto': ['Senza naso, chi troverebbe il prosciutto? Senza prosciutto, chi userebbe il naso? Dimostrato due volte.', 'With no nose, who would find the ham? With no ham, who would use the nose? Proved twice over.'],
  'gambe-occhiali': ['Le gambe portano gli occhiali da una stanza all’altra. Gli occhiali, da soli, non ci sono mai riusciti.', 'Legs carry spectacles from room to room. Spectacles, alone, have never managed it.'],
  'gambe-castello': ['Un castello ha scale. Le scale vogliono gambe. Vedi che le gambe sono venute dopo, e per educazione.', 'A castle has stairs. Stairs want legs. You see that legs came after, and out of politeness.'],
  'gambe-prosciutto': ['Il prosciutto è una gamba che ha trovato il suo scopo. Le nostre lo stanno ancora cercando.', 'A ham is a leg that has found its purpose. Ours are still looking.'],
  'pietre-occhiali': ['Il vetro è sabbia, la sabbia è pietra che ha studiato. Benissimo, Candido.', 'Glass is sand, and sand is stone that has been to school. Very good, Candide.'],
  'pietre-calze': ['Un sasso nella calza insegna a guardare dove si cammina. Tutto educa, in questo mondo.', 'A pebble in the stocking teaches one to look where one walks. In this world everything instructs.'],
  'pietre-prosciutto': ['Il prosciutto stagiona in cantina, la cantina è di pietra. Le montagne esistono per la merenda.', 'Ham cures in a cellar, a cellar is made of stone. Mountains exist for the sake of lunch.'],
  'porco-occhiali': ['Un maiale con gli occhiali vedrebbe il prosciutto arrivare. La natura, pietosa, glieli ha negati.', 'A pig with spectacles would see the ham coming. Nature, in her mercy, denied it them.'],
  'porco-calze': ['Il porco ha quattro gambe e niente calze: ne avanzano dunque quattro per noi. Mirabile economia.', 'The pig has four legs and no stockings: that leaves four for us. Admirable economy.'],
  'porco-castello': ['Il barone ha un castello perché il porco non ne ha voluto uno. La modestia degli uni fa la grandezza degli altri.', 'The Baron has a castle because the pig did not want one. The modesty of some makes the greatness of others.'],
  'porco-prosciutto': ['Il porco e il prosciutto. Qui, figliolo, la natura ha parlato chiaro, e a tavola.', 'The pig and the ham. Here, my boy, Nature has spoken plainly, and at table.']
};
export async function play(d) {
  await d.build('vestfalia', ['gelo', 'x_fazzoletto']); const N = d.N, C = await d.actor('cast', 'candide', -1.45, .25, .6), P = await d.actor('cast', 'pangloss', .1, .15, 0, 'lecture', 'proud'); await d.actor('vestfalia', 'cune', 1.25, .1, -.5, 'stand', 'happy', 'cunegonde'); C.look(P); d.shot(0, 2, 0, true);
  await d.begin(); await d.page('ame'); await d.page('porte'); d.shot(-.1, 1.05, 3.6); await d.page('oracle', 'pangloss');
  await d.page('fin', 'pangloss');
  const links = []; let used = [];
  for (let k = 0; k < 3; k++) {
    const [a, b] = await d.task('Tira un filo da una causa (a sinistra) a uno scopo (a destra). Qualunque.', 'Draw a thread from a cause (on the left) to an end (on the right). Any end.', (done) => {
      const from = CAUSE.filter((c) => !used.includes(c)), to = END.filter((e) => !used.includes(e)); let line = null, tip = V(0, 0, 0);
      for (const c of from) d.handle(N['x_' + c], { wall: -.75 * -1, up: .14, start: () => { line = d.thread(N['x_' + c], tip.copy(d.world(N['x_' + c]))); }, move: (p, x, y) => { tip.set(p.x, Math.max(.4, p.y - .1), .8); const n = d.near(x, y, to.map((e) => N['x_' + e]), 64); d.rethread(line, null, n >= 0 ? N['x_' + to[n]] : tip); }, end: (p, x, y) => { const n = d.near(x, y, to.map((e) => N['x_' + e]), 70); d.remove(line); if (n >= 0) done([c, to[n]]); } });
      return () => done([from[0], to[k === 1 ? 0 : Math.min(1, to.length - 1)]]);
    });
    used.push(a, b); links.push(d.thread(N['x_' + a], N['x_' + b])); d.sound('chime', k); d.pop(N['x_' + b]); d.pop(N['x_' + a]); P.hop();
    if (RIGHT[a] && END[CAUSE.indexOf(a)] === b) await d.page(RIGHT[a], 'pangloss'); else await d.say('pangloss', ...WRONG[a + '-' + b]);
  }
  await d.page('mieux', 'pangloss');
  await d.look({ pangloss: [[N.castello.position.clone().set(-1.3, 1.9, -1.4), 'Il castello sta dritto perché il barone ci abita. Se cadesse, cadrebbe per un’ottima ragione.', 'The castle stands because the Baron lives in it. Should it fall, it would fall for an excellent reason.'], [N.paravento.position.clone().set(1.8, 1.3, -.4), 'Un paravento, due giovani, un fazzoletto. Tre cose così vicine non possono essere lì per caso.', 'A screen, two young people, a handkerchief. Three things so near each other cannot be there by chance.']], martin: [[N.x_porco.position.clone().set(.24, .85, .75), 'Al maiale nessuno ha chiesto a che cosa serve.', 'No one asked the pig what it is for.'], [V(-1.35, .7, -1.3), 'La porta e le finestre le ha fatte qualcuno. Dorme nelle stalle. Il precettore non ne parla.', 'Someone made the door and the windows. He sleeps in the stables. The tutor does not mention him.']] }, { threads: [[N.x_nasi, N.castello.position.clone().set(-1.4, 1.4, -1.3)], [N.x_porco, N.paravento.position.clone().set(1.8, 1, -.4)]] });

  // behind the screen
  links.forEach((l) => d.remove(l)); d.show(CAUSE.concat(END).map((x) => 'x_' + x), false); d.show('leggio', false); d.exit('pangloss'); d.shot(.9, 1.0, 3.0); d.A.cunegonde.at(1.0, .5, -.65); C.at(-.2, .5, .75); C.look(d.A.cunegonde); d.show('x_fazzoletto'); const h = N.x_fazzoletto; h.position.set(.5, .04, 1.0);
  await d.tell('Dopo pranzo, dietro un paravento. Cunegonda ha lasciato cadere qualcosa.', 'After dinner, behind a screen. Cunégonde has let something fall.');
  await d.task('Raccogli il fazzoletto e portaglielo.', 'Pick up the handkerchief and take it to her.', (done) => { const give = async () => { d.handles = []; C.pose('kneel'); await d.move(h, V(.72, .82, .62), 500, .3); C.pose('hold', 'happy'); d.A.cunegonde.pose('hold', 'happy'); done(); }; d.handle(h, { wall: .9, move: (p) => h.position.set(p.x, Math.max(.05, p.y), .9), end: (p, x, y) => { if (d.near(x, y, [d.A.cunegonde], 90) >= 0 || h.position.distanceTo(V(1, .8, .9)) < .8) give(); } }); return give; });
  d.sound('heart'); await d.page('mouchoir');
  const B = await d.actor('vestfalia', 'barone', 2.35, -.1, -1.2, 'proud', 'angry'); B.look(C); B.walk(1.75, .45); C.mood('surprise'); d.A.cunegonde.mood('surprise'); d.sound('thump'); await d.page('paravent');
  d.shot(0, 1.6, 0); C.walk(-2.2, .7, null, 3.4); await d.wait(900);
  const g = await d.choose([{ k: 'fazzoletto', t: ['Il fazzoletto', 'The handkerchief'] }, { k: 'pane', t: ['Un pezzo di pane della colazione', 'A piece of bread from breakfast'] }, { k: 'niente', t: ['Niente. Correva.', 'Nothing. You were running.'] }], ['Questo il libro non lo dice: che cosa avevi in mano quando ti sei ritrovato fuori?', 'The book does not say: what was in your hand when you found yourself outside?']);
  await d.dark(async () => { d.exit('barone'); d.exit('cunegonde'); d.show(['paravento', 'x_fazzoletto', 'castello'], false); d.show('gelo'); d.light('grigio'); C.at(0, .8, .3).pose('slump', 'sad'); C.look(null); d.shot(0, 1.0, 3.4, true); if (g === 'fazzoletto') { h.visible = true; h.position.set(.32, .3, 1.15); } if (g === 'pane') d.thing('bread', .45, .08, 1.15, .6); d.snow(); });
  await d.page('neige'); return { gesture: g };
}
