/** Materials, what they are worth, and what Colombe can make while standing in the street. */
export const ITEMS = {
  ottone: { v: 2 }, ferro: { v: 1 }, vetro: { v: 3 }, gomma: { v: 2 }, carbone: { v: 1 }, setole: { v: 4 }, salvia: { v: 2 }, carta: { v: 2 }, seta: { v: 5 }, legno: { v: 2 },
  lente: { v: 14, rare: 1 }, bombola: { v: 12, rare: 1 }, valvola: { v: 9, rare: 1 }, canna: { v: 10, rare: 1 },
};
export const CRAFT = {
  spilli: { n: 8, max: 40, cost: { ferro: 1, ottone: 1 } },
  gelo: { n: 12, max: 48, cost: { vetro: 1, salvia: 1 }, essence: true },
  olio: { n: 12, max: 48, cost: { gomma: 1 }, essence: true },
  brace: { n: 12, max: 48, cost: { carbone: 1 }, essence: true },
  scintilla: { n: 12, max: 48, cost: { ottone: 2 }, essence: true },
  fili: { n: 2, max: 8, cost: { ferro: 2 } },
  carillon: { n: 1, max: 4, cost: { ottone: 2, vetro: 1 } },
  tisana: { n: 1, max: 5, cost: { salvia: 2 } },
};
