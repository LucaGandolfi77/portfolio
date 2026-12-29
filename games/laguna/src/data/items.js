/** Materials gathered in the lagoon. `where`/`levels` describe the rule the player has to discover. */
export const MATERIALS = {
  canna: { it: 'Canna', en: 'Reed', spots: 14, tip: { it: 'Canneto, con acqua bassa o mezza.', en: 'Reed bed, at low or half water.' } },
  legno: { it: 'Legno di mare', en: 'Driftwood', spots: 18, tip: { it: "Sul fondale, con l'acqua bassa. Lo riporta l'acqua alta o mezza.", en: 'On the lagoon floor, at low water. Higher water brings more.' } },
  creta: { it: 'Creta', en: 'Clay', spots: 9, tip: { it: "Sulle sponde dei canali, con l'acqua bassa.", en: 'On the channel banks, at low water.' } },
  vetro: { it: 'Vetro di mare', en: 'Sea glass', spots: 15, tip: { it: "Sul fondale, con l'acqua bassa. Luccica.", en: 'On the lagoon floor, at low water. It glints.' } },
  sale: { it: 'Sale', en: 'Salt', spots: 12, tip: { it: "Nelle saline asciutte. Prima l'acqua deve coprirle, poi scendere.", en: 'In the dry salt pans. Water has to cover them first, then leave.' } },
  erba: { it: 'Salicornia', en: 'Samphire', spots: 11, tip: { it: 'Sulla barena, con acqua bassa o mezza.', en: 'On the salt marsh, at low or half water.' } },
  fiore: { it: 'Limonio', en: 'Sea lavender', spots: 9, tip: { it: "Sulla barena. Più abbondante d'estate e d'autunno.", en: 'On the salt marsh. Most plentiful in summer and autumn.' } },
  rete: { it: 'Rete vecchia', en: 'Old net', spots: 9, tip: { it: "Appesa ai pali. Ci si arriva solo in barca, con l'acqua alta.", en: 'Hanging from the mooring posts. Only a boat at high water reaches it.' } },
  conchiglia: { it: 'Conchiglia', en: 'Shell', spots: 16, tip: { it: "Sul Lido, oltre la diga a nord. Con l'acqua alta non si vede.", en: 'On Shell Beach, beyond the northern dam. High water hides it.' } },
  miele: { it: 'Miele', en: 'Honey', spots: 7, tip: { it: "Dalle arnie di Tosca, sull'isola a ovest. Un vasetto al giorno per arnia.", en: "From Tosca's hives, on the island to the west. One jar a day from each hive." } },
  piuma: { it: 'Piuma', en: 'Feather', spots: 13, tip: { it: "Nel Bosco Allagato, con acqua bassa o mezza, e sullo Scoglio delle Nuvole. Le lasciano, non si strappano.", en: 'In the Flooded Wood, at low or half water, and on Cloud Rock. Birds leave them behind; nobody plucks.' } }
};
/**
 * Things to build. cost: materials; knots: price of the pattern (0 = known from the start);
 * by: who teaches it; r: footprint radius; glow / seat / perch / chime: what it does.
 */
export const OBJECTS = {
  sedia: { it: 'Sedia di canna', en: 'Reed chair', cost: { canna: 2, legno: 1 }, knots: 0, r: 0.45, seat: 0.46 },
  tavolino: { it: 'Tavolino', en: 'Small table', cost: { legno: 3 }, knots: 0, r: 0.55 },
  stuoia: { it: 'Stuoia', en: 'Reed mat', cost: { canna: 4 }, knots: 0, r: 0.9, flat: true },
  cassetta: { it: 'Cassetta di salicornia', en: 'Samphire box', cost: { legno: 2, erba: 1 }, knots: 0, r: 0.5 },
  staccionata: { it: 'Paletti e corda', en: 'Rope fence', cost: { legno: 1, rete: 1 }, knots: 1, by: 'bruna', r: 0.5 },
  lampadasale: { it: 'Lampada di sale', en: 'Salt lamp', cost: { sale: 3, legno: 1 }, knots: 2, by: 'bruna', r: 0.35, glow: '#ff9a5c' },
  sale: { it: 'Piramide di sale', en: 'Salt pyramid', cost: { sale: 4 }, knots: 2, by: 'bruna', r: 0.6 },
  scaffale: { it: 'Scaffale della posta', en: 'Mail shelf', cost: { legno: 3, canna: 1 }, knots: 2, by: 'ettore', r: 0.5 },
  panca: { it: 'Panca del molo', en: 'Pier bench', cost: { legno: 3, creta: 1 }, knots: 3, by: 'ettore', r: 0.7, seat: 0.46 },
  boa: { it: 'Boa dipinta', en: 'Painted buoy', cost: { legno: 2, rete: 1 }, knots: 2, by: 'ettore', r: 0.45, floats: true },
  posatoio: { it: 'Posatoio', en: 'Bird perch', cost: { legno: 2, canna: 1 }, knots: 2, by: 'olmo', r: 0.35, perch: true },
  banderuola: { it: 'Banderuola a pesce', en: 'Fish weathervane', cost: { legno: 2, vetro: 1 }, knots: 3, by: 'olmo', r: 0.35, spins: true },
  amaca: { it: 'Amaca', en: 'Hammock', cost: { rete: 2, legno: 2 }, knots: 3, by: 'ide', r: 1.05, seat: 0.5 },
  stendino: { it: 'Stendino delle reti', en: 'Net rack', cost: { legno: 2, rete: 1 }, knots: 2, by: 'ide', r: 0.75 },
  paravento: { it: 'Paravento di canne', en: 'Reed screen', cost: { canna: 4, legno: 1 }, knots: 2, by: 'ide', r: 0.7 },
  vaso: { it: 'Vaso di limonio', en: 'Sea lavender pot', cost: { creta: 2, fiore: 2 }, knots: 2, by: 'mirta', r: 0.35 },
  orcio: { it: 'Orcio', en: 'Oil jar', cost: { creta: 3 }, knots: 2, by: 'mirta', r: 0.45 },
  teiera: { it: 'Sgabello con teiera', en: 'Tea stool', cost: { creta: 1, legno: 1, erba: 1 }, knots: 2, by: 'mirta', r: 0.38 },
  stufa: { it: 'Stufa di creta', en: 'Clay stove', cost: { creta: 4, legno: 1 }, knots: 4, by: 'mirta', r: 0.6, glow: '#ff7a3c' },
  lanterna: { it: 'Lanterna di vetro', en: 'Glass lantern', cost: { legno: 2, vetro: 1 }, knots: 2, by: 'vasco', r: 0.3, glow: '#ffd58a' },
  acchiappavento: { it: 'Acchiappavento', en: 'Wind chime', cost: { vetro: 3, rete: 1 }, knots: 3, by: 'vasco', r: 0.35, chime: true },
  vetrata: { it: 'Vetrata', en: 'Coloured glass panel', cost: { vetro: 4, legno: 2 }, knots: 4, by: 'vasco', r: 0.7 },
  altalena: { it: 'Altalena di barca', en: 'Boat-seat swing', cost: { legno: 4, rete: 1 }, knots: 3, by: 'dora', r: 0.95, seat: 0.5 },
  fioriera: { it: 'Barchetta fiorita', en: 'Flower boat', cost: { legno: 3, fiore: 2 }, knots: 3, by: 'dora', r: 0.85 },
  fanale: { it: 'Fanale da molo', en: 'Harbour light', cost: { legno: 1, vetro: 2, conchiglia: 1 }, knots: 3, by: 'zeno', r: 0.32, glow: '#ffe2a0' },
  conchigliera: { it: 'Mosaico di conchiglie', en: 'Shell mosaic', cost: { conchiglia: 4, creta: 1 }, knots: 3, by: 'zeno', r: 0.9, flat: true },
  arnia: { it: 'Arnia dipinta', en: 'Painted hive', cost: { legno: 3, miele: 1 }, knots: 3, by: 'tosca', r: 0.45 },
  arco: { it: 'Arco di fiori', en: 'Flower arch', cost: { legno: 3, fiore: 3 }, knots: 4, by: 'tosca', r: 0.9, flat: true },
  cannocchiale: { it: 'Cannocchiale di Nives', en: "Nives's spyglass", cost: null, knots: 0, by: 'nives', r: 0.45 },
  nastri: { it: 'Palo dei nastri', en: 'Ribbon pole', cost: null, knots: 0, r: 0.35 },
  lampioncino: { it: 'Lampioncino storto', en: 'Crooked lantern', cost: null, knots: 0, r: 0.32, glow: '#ffb45e' },
  cestasale: { it: 'Cesta della sagra', en: 'Salt fair basket', cost: null, knots: 0, r: 0.4 },
  teatrino: { it: 'Teatrino', en: 'Puppet booth', cost: null, knots: 0, r: 0.6 },
  sacchetti: { it: 'Sacchi di farina', en: 'Flour sacks', cost: null, knots: 0, r: 0.5 },
  casetta: { it: 'Casetta per uccelli', en: 'Bird house', cost: null, knots: 0, r: 0.35, perch: true },
  manica: { it: 'Manica a vento', en: 'Windsock', cost: null, knots: 0, r: 0.35 },
  tinozza: { it: 'Tinozza fumante', en: 'Steaming tub', cost: null, knots: 0, r: 0.7 },
  braciere: { it: 'Braciere del falò', en: 'Bonfire brazier', cost: null, knots: 0, r: 0.45, glow: '#ff7a3c' }
};
export const KNOWN = Object.keys(OBJECTS).filter((k) => OBJECTS[k].cost && !OBJECTS[k].knots);
