/* Hours I and II: names, inscriptions, souls, enemies. */
import { L } from './core.mjs';
const T = 'thrust', no = false;
void T; void no;
export default {
  zones: {
    shore: { name: L('The Western Shore', 'La Riva d’Occidente'), card: L('THE WESTERN SHORE', 'LA RIVA D’OCCIDENTE'), lore: L('Every evening the sun goes under here, and whoever died that day goes with it. The river is molten gold for a few minutes. Then it is only a river, and the night begins.', 'Ogni sera il sole va sotto in questo punto, e chi è morto quel giorno lo segue. Per qualche minuto il fiume è oro fuso. Poi è solo un fiume, e comincia la notte.') },
    isfet: { name: L('The Colonnade of Isfet', 'Il Colonnato di Isfet'), card: L('THE COLONNADE OF ISFET', 'IL COLONNATO DI ISFET') },
  },
  names: {
    name_1: { name: L('A name: Nefer-Beatet', 'Un nome: Nefer-Beatet'), text: L('Behind the wreck, a stone tag from a dead woman’s wrist. Somebody took a chisel to her name and stopped halfway, as if ashamed. You read it aloud: Nefer-Beatet. Far off, something that had been sitting down stands up.', 'Dietro il relitto, un cartellino di pietra dal polso di una donna morta. Qualcuno ha preso lo scalpello per cancellarne il nome e si è fermato a metà, come per vergogna. Lo leggi ad alta voce: Nefer-Beatet. Lontano, qualcuno che era seduto si alza in piedi.') },
    name_2: { name: L('A name: Khi-Akko', 'Un nome: Khi-Akko'), text: L('A label torn from a jar: Khi-Akko, who ate well and was remembered for nothing else. He would like to be remembered for something else. You say his name, and for once nobody laughs.', 'Un’etichetta strappata da una giara: Khi-Akko, che mangiava bene e non fu ricordato per altro. Vorrebbe essere ricordato per altro. Dici il suo nome e, per una volta, nessuno ride.') },
  },
  bossDown: { ammit_herald: L('THE HERALD FALLS SILENT', 'L’ARALDO TACE') },
  enemies: {
    jackal_sentinel: { model: 'jackal' },
    jackal_archer: {
      name: L('Jackal Archer', 'Arciere Sciacallo'), model: 'jackal_archer', hp: 80, poise: 18, radius: 0.5, speed: 3.6, turn: 6, aggro: 19, leash: 28, cooldown: 1.7, ka: 90, keep: 9, kite: true, feint: 0, delay: 0.25,
      attacks: [
        { name: 'shot', kind: 'volley', windup: 0.95, active: 0.1, recover: 0.6, dmg: 17, range: 18, minRange: 3, count: 1, spread: 0, speed: 19, projectile: 'arrow', track: 6 },
        { name: 'kick', windup: 0.5, active: 0.12, recover: 0.7, dmg: 12, range: 1.6, arc: 1.4 },
      ],
      text: L('They let the wind carry the arrow. In a gust, they shoot worse than you do.', 'Lasciano che sia il vento a portare la freccia. Durante una raffica tirano peggio di te.'),
    },
    mummy: {
      name: L('Bound Dead', 'Morto Fasciato'), model: 'mummy', hp: 150, poise: 34, radius: 0.5, speed: 2.1, turn: 3, aggro: 9, leash: 22, cooldown: 1.2, ka: 95, feint: 0, delay: 0.35,
      attacks: [
        { name: 'grab', windup: 0.9, active: 0.18, recover: 0.8, dmg: 26, range: 1.8, arc: 1.1, lunge: 1.8 },
        { name: 'slap', windup: 0.6, active: 0.14, recover: 0.6, dmg: 18, range: 1.7, arc: 2, combo: 0.45 },
      ],
      text: L('Wrapped by someone in a hurry, and still holding a grudge about it.', 'Fasciato da qualcuno che aveva fretta, e ancora offeso per questo.'),
    },
    ammit_herald: {
      model: 'herald', phases: [0.66, 0.33], crash: 2.8, keep: 1.4, hp: 1050,
      summon: { type: 'jackal_sentinel', n: 2, phase: 2 },
      attacks: [
        { name: 'bite', windup: 0.8, active: 0.2, recover: 0.8, dmg: 32, range: 2.4, arc: 1, lunge: 3, track: 2 },
        { name: 'tail', kind: 'slam', windup: 1, active: 0.25, recover: 0.9, dmg: 28, range: 3.2, unparryable: true },
        { name: 'charge', kind: 'charge', windup: 1.15, active: 1.5, recover: 0.9, dmg: 32, range: 24, minRange: 5, speed: 14, track: 4, weight: 1.7 },
        { name: 'snap', windup: 0.55, active: 0.15, recover: 0.5, dmg: 22, range: 2.2, arc: 1.4, combo: 0.6, phase: 2 },
        { name: 'quake', kind: 'pulse', windup: 1.2, active: 0.2, recover: 1, dmg: 30, range: 5.5, phase: 2, weight: 0.8 },
        { name: 'pounce', windup: 0.9, active: 0.35, recover: 1, dmg: 34, range: 9, minRange: 4.5, arc: 1.2, lunge: 8, hitAt: 0.3, track: 3, phase: 3, weight: 1.4 },
      ],
    },
  },
  npcs: {
    kharon: { nodes: {
      paid: { text: L('Fair. Step into the boat and say when. Do not trail your fingers in the gold; you will want them later for pointing at things.', 'Giusto. Sali in barca e di’ tu quando. Non trascinare le dita nell’oro: più avanti ti serviranno per indicare le cose.') },
      yield: { text: L('Enough. Enough! You have made your point, and several holes in my oar. Get in. I take payment in respect as well, though the exchange rate is poor.', 'Basta. Basta! Ti sei spiegato, e hai fatto parecchi buchi nel mio remo. Sali. Accetto anche il rispetto come pagamento, benché il cambio sia pessimo.') },
      after: { text: L('Both banks look the same from the middle. That is my whole philosophy. Say when.', 'Dal centro del fiume le due rive sono uguali. È tutta la mia filosofia. Di’ tu quando.') },
    }, entry: [{ if: { flag: 'fare_paid' }, node: 'after' }, { if: { flag: 'kharon_yielded' }, node: 'yield' }, { if: { flag: 'met_kharon' }, node: 'ask' }, { node: 'meet' }] },
  },
  inscriptions: {
    riverbank: L('Here the Ba wakes. Here the sun begins its road through the twelve hours. Walk with it.', 'Qui il Ba si sveglia. Qui il sole comincia la sua strada attraverso le dodici ore. Cammina con lui.'),
    colonnade: L('Isfet does not rage. It glitters. When the wind speaks, let a column answer for you.', 'Isfet non infuria. Luccica. Quando il vento parla, lascia che una colonna risponda per te.'),
  },
};
