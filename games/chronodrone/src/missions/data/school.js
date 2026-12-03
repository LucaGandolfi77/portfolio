/* Flight School: twenty short lessons in Hangar 2089, from hover to a full lap in acro. */
const p = (x, y, z) => ({ x, y, z });
const reach = (at, radius = 1.2, hold = 0) => ({ type: 'reach', at, radius, ...(hold ? { hold } : {}) });
const land = (at = p(0, 0, 12), radius = 1.1) => ({ type: 'land', at, radius });
const gates = (...list) => ({ type: 'gates', list });
const collect = (...items) => ({ type: 'collect', items });
const trick = (kind, count) => ({ type: 'trick', kind, count });

const rows = [
  ['assist', 'First hover', 'Primo hovering', 'Arm, rise to the ring and stay there for 3 seconds.', 'Arma, sali fino all’anello e restaci 3 secondi.', [reach(p(0, 2.5, 12), 1, 3)], 15],
  ['assist', 'Touch down', 'Atterraggio', 'Climb to the ring, then land gently on the pad.', 'Sali all’anello, poi atterra piano sulla piazzola.', [reach(p(0, 2.5, 12), 1), land()], 20],
  ['assist', 'Straight line', 'In linea retta', 'Fly forward to the ring.', 'Vola in avanti fino all’anello.', [reach(p(0, 2.5, 2))], 15],
  ['assist', 'Left and right', 'Sinistra e destra', 'Visit the ring on the left, then the one on the right.', 'Raggiungi l’anello a sinistra, poi quello a destra.', [reach(p(-5, 2.5, 5)), reach(p(5, 2.5, 2))], 30],
  ['assist', 'First gate', 'Primo cancello', 'Fly through the glowing gate.', 'Attraversa il cancello luminoso.', [gates(0)], 30],
  ['angle', 'Your own throttle', 'Il gas è tuo', 'Angle mode: now you hold the height yourself. Hover in the ring.', 'Modalità angle: ora la quota la tieni tu. Resta nell’anello.', [reach(p(0, 3, 12), 1.3, 4)], 20],
  ['angle', 'Precision landing', 'Atterraggio di precisione', 'Reach the ring and come back to the pad.', 'Raggiungi l’anello e torna sulla piazzola.', [reach(p(0, 3, 6)), land(p(0, 0, 12), 0.95)], 30],
  ['angle', 'Two gates', 'Due cancelli', 'Right side: pass both gates.', 'Lato destro: passa entrambi i cancelli.', [gates(3, 2)], 35],
  ['angle', 'The full lap', 'Giro completo', 'All four gates, in order.', 'Tutti e quattro i cancelli, in ordine.', [gates(0, 1, 2, 3)], 55],
  ['angle', 'Chrono sparks', 'Scintille del tempo', 'Gather the five sparks.', 'Raccogli le cinque scintille.', [collect(p(0, 2, 7), p(-6, 3, 2), p(0, 4, -4), p(6, 3, 2), p(0, 2, 6))], 40],
  ['horizon', 'Horizon', 'Horizon', 'Level in the middle, free at the edges. Hover first.', 'Livellato al centro, libero agli estremi. Prima resta fermo.', [reach(p(0, 4, 8), 1.4, 3)], 20],
  ['horizon', 'First roll', 'Primo rollio', 'Climb high, punch the throttle and push the right stick fully sideways.', 'Sali in alto, dai gas e spingi la levetta destra tutta di lato.', [reach(p(0, 7, 6), 2), trick('roll', 1)], 25],
  ['horizon', 'First flip', 'Primo flip', 'Climb high and push the right stick fully forward.', 'Sali in alto e spingi la levetta destra tutta in avanti.', [reach(p(0, 7, 6), 2), trick('flip', 1)], 25],
  ['acro', 'Acro hover', 'Hovering in acro', 'Nothing levels itself now. Hover in the big ring.', 'Ora niente si raddrizza da solo. Resta nel grande anello.', [reach(p(0, 3.5, 10), 1.8, 3)], 30],
  ['acro', 'There and back', 'Andata e ritorno', 'Acro: reach the ring and land on the pad.', 'Acro: raggiungi l’anello e atterra sulla piazzola.', [reach(p(0, 3.5, 4), 1.6), land(p(0, 0, 12), 1.4)], 40],
  ['acro', 'Acro gate', 'Cancello in acro', 'Thread the gate in acro.', 'Infila il cancello in acro.', [gates(0)], 30],
  ['acro', 'Acro roll', 'Rollio in acro', 'Roll, then catch the craft yourself.', 'Fai un rollio, poi riprendi il drone da te.', [reach(p(0, 8, 6), 2), trick('roll', 1)], 30],
  ['acro', 'Acro flip', 'Flip in acro', 'Flip, then catch it.', 'Fai un flip, poi riprendilo.', [reach(p(0, 8, 6), 2), trick('flip', 1)], 30],
  ['acro', 'Double', 'Doppio', 'A roll and then a flip.', 'Un rollio e poi un flip.', [reach(p(0, 8, 6), 2), trick('roll', 1), reach(p(0, 8, 6), 2), trick('flip', 1)], 45],
  ['acro', 'Licence test', 'Esame finale', 'The full lap in acro, then land on the pad.', 'Il giro completo in acro, poi atterra sulla piazzola.', [gates(0, 1, 2, 3), land(p(0, 0, 12), 1.4)], 70]
];

export default rows.map(([mode, en, it, briefEn, briefIt, objectives, par], i) => ({
  id: `school-${String(i + 1).padStart(2, '0')}`,
  world: 'hangar', title: { en, it }, brief: { en: briefEn, it: briefIt },
  mode, objectives, par, timeLimit: par * 4, fp: 60 + i * 10,
  requires: i ? [`school-${String(i).padStart(2, '0')}`] : []
}));
