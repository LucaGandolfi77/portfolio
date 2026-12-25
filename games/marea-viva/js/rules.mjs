// Rules text. Every number comes from the engine, so the page cannot drift from the code.
import * as E from './engine.mjs';
import { RTP } from './rtp.mjs';

export function rulesHtml(lang, t, bet) {
  const n = (x, d = 0) => x.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  const weightSum = Object.values(E.WEIGHTS).reduce((a, b) => a + b, 0);
  const bands = E.BANDS.map((from, i) => {
    const to = E.BANDS[i + 1] - 1;
    return Number.isNaN(to) ? `${from}+` : to === from ? `${from}` : `${from}–${to}`;
  });
  const rows = E.CREATURES.map((k) => `<tr><td><img src="assets/${k}.webp" alt=""> ${t.names[k]}</td>${
    E.PAYTABLE[k].map((v) => `<td>${n(v * bet / 100)}</td>`).join('')}</tr>`).join('');
  const odds = Object.keys(E.WEIGHTS).map((k) => `${t.names[k]} ${n(E.WEIGHTS[k] / weightSum * 100, 1)}%`).join(' · ');
  const L = lang === 'it' ? {
    h: 'Regole', pay: `Pagamenti con puntata ${n(bet)} (dimensione totale del grappolo)`, creature: 'Creatura',
    items: [
      `La griglia è di ${E.SIZE}×${E.SIZE}. Ogni giro la riempie da capo.`,
      `Un grappolo è fatto di almeno 2 creature uguali che si toccano di lato (non in diagonale) e la cui dimensione totale è almeno ${E.MIN_TOTAL}.`,
      `<b>Crescita:</b> in ogni grappolo vincente sopravvive la creatura più grande (a parità, la più in basso, poi la più a sinistra) e cresce di 1. Conta ×2 o ×3 nei grappoli successivi. Se era già ×${E.MAX_GROWTH}, esplode con le altre.`,
      'Le altre esplodono, ciò che sta sopra scende e dall’alto entrano nuove creature. Si continua finché ci sono grappoli.',
      '<b>Perle:</b> non formano grappoli. Una perla che tocca di lato un grappolo vincente viene raccolta e alza il moltiplicatore di 1, già per quella onda. Il moltiplicatore vale per tutte le vincite del giro.',
      `<b>Alta marea:</b> raccogli ${E.FREE_TRIGGER} perle in un giro pagato per ${E.FREE_SPINS} giri gratis. Il moltiplicatore parte da ×${E.FREE_START_MULT}, ogni perla vale +${E.FREE_PEARL_STEP} e non si azzera tra un giro e l’altro. Altre ${E.FREE_TRIGGER} perle in un giro gratis: +${E.RETRIGGER} giri (al massimo ${E.FREE_LIMIT}).`,
      `Vincita massima di un giro pagato, giri gratis compresi: ${n(E.MAX_WIN_X)} volte la puntata.`,
    ],
    oddsH: 'Probabilità di ogni casella nuova',
    rtpH: 'Ritorno al giocatore (simulato)',
    rtp: `RTP circa <b>${n(RTP.rtp * 100, 1)}%</b>, stimato con ${n(RTP.rounds)} giri simulati. Un grappolo o più nel ${n(RTP.hitRate * 100)}% dei giri; alta marea in media ogni ${n(RTP.freeEvery)} giri. È una media statistica su moltissimi giri: una partita può andare molto diversamente.`,
    fair: 'I risultati sono casuali e indipendenti: non dipendono dai crediti, dalla puntata o dai giri precedenti.',
  } : {
    h: 'Rules', pay: `Pays at bet ${n(bet)} (total size of the cluster)`, creature: 'Creature',
    items: [
      `The grid is ${E.SIZE}×${E.SIZE}. Each spin fills it from scratch.`,
      `A cluster is at least 2 matching creatures touching side by side (not diagonally) whose total size is ${E.MIN_TOTAL} or more.`,
      `<b>Growth:</b> in every winning cluster the biggest creature survives (on a tie the lowest, then the leftmost) and grows by 1. It counts ×2 or ×3 in later clusters. If it was already ×${E.MAX_GROWTH}, it bursts with the rest.`,
      'The others burst, whatever is above falls and new creatures drop in. This repeats while there are clusters.',
      '<b>Pearls:</b> they never form clusters. A pearl touching the side of a winning cluster is collected and raises the multiplier by 1, already for that wave. The multiplier applies to every win of the spin.',
      `<b>High tide:</b> collect ${E.FREE_TRIGGER} pearls in a paid spin for ${E.FREE_SPINS} free spins. The multiplier starts at ×${E.FREE_START_MULT}, each pearl is worth +${E.FREE_PEARL_STEP} and it carries over between free spins. ${E.FREE_TRIGGER} more pearls in a free spin: +${E.RETRIGGER} spins (${E.FREE_LIMIT} at most).`,
      `Maximum win of one paid spin, free spins included: ${n(E.MAX_WIN_X)} times the bet.`,
    ],
    oddsH: 'Chance for each new square',
    rtpH: 'Return to player (simulated)',
    rtp: `RTP about <b>${n(RTP.rtp * 100, 1)}%</b>, estimated over ${n(RTP.rounds)} simulated spins. At least one cluster in ${n(RTP.hitRate * 100)}% of spins; high tide on average every ${n(RTP.freeEvery)} spins. It is a long-run average: a single session can go very differently.`,
    fair: 'Results are random and independent: they do not depend on your credits, your bet or earlier spins.',
  };
  return `<h2>${L.h}</h2><p class="strong">${t.notice}</p><ul>${L.items.map((i) => `<li>${i}</li>`).join('')}</ul>
<h3>${L.pay}</h3><table><tr><th>${L.creature}</th>${bands.map((b) => `<th>${b}</th>`).join('')}</tr>${rows}</table>
<h3>${L.oddsH}</h3><p>${odds}</p><h3>${L.rtpH}</h3><p>${L.rtp}</p><p>${L.fair}</p>`;
}
