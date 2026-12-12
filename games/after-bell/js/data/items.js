/* Items. kind: heal (hp/sp), cure, gift (link points), prop (weapon), gear (accessory), key.
   Names live in strings.js under item.<id>; here only numbers. */
export const ITEMS = {
  oranges:    { kind: 'heal', hp: 35, price: 8, icon: '🍊' },
  sub:        { kind: 'heal', hp: 90, price: 22, icon: '🥪' },
  sportdrink: { kind: 'heal', sp: 20, price: 14, icon: '🧃' },
  cocoa:      { kind: 'heal', sp: 45, price: 30, icon: '☕' },
  firstaid:   { kind: 'heal', hp: 999, sp: 0, price: 48, icon: '🩹', revive: true },
  bandaid:    { kind: 'cure', price: 6, icon: '🩹' },
  mixtape:    { kind: 'gift', price: 15, icon: '📼', likes: ['raven', 'tank', 'abe'] },
  bracelet:   { kind: 'gift', price: 12, icon: '📿', likes: ['bea', 'amara', 'ortega'] },
  sticker:    { kind: 'gift', price: 8, icon: '⭐', likes: ['priya', 'amara'] },
  pie:        { kind: 'gift', price: 18, icon: '🥧', likes: ['tank', 'abe', 'ortega'] },
  passcard:   { kind: 'key', icon: '🔑' },
  // props (weapons): atk is added to the user's Power
  deck1:   { kind: 'prop', who: 'you',   atk: 6,  price: 0 },    deck2:   { kind: 'prop', who: 'you',   atk: 14, price: 180 }, deck3: { kind: 'prop', who: 'you', atk: 24, price: 520 },
  helmet1: { kind: 'prop', who: 'tank',  atk: 7,  price: 0 },    helmet2: { kind: 'prop', who: 'tank',  atk: 15, price: 190 }, helmet3: { kind: 'prop', who: 'tank', atk: 26, price: 540 },
  pointer1:{ kind: 'prop', who: 'priya', atk: 5,  price: 0 },    pointer2:{ kind: 'prop', who: 'priya', atk: 12, price: 170 }, pointer3:{ kind: 'prop', who: 'priya', atk: 22, price: 500 },
  spray1:  { kind: 'prop', who: 'raven', atk: 6,  price: 0 },    spray2:  { kind: 'prop', who: 'raven', atk: 13, price: 175 }, spray3: { kind: 'prop', who: 'raven', atk: 23, price: 510 },
  ball1:   { kind: 'prop', who: 'amara', atk: 6,  price: 0 },    ball2:   { kind: 'prop', who: 'amara', atk: 14, price: 180 }, ball3: { kind: 'prop', who: 'amara', atk: 24, price: 520 },
  // gear: accessories (one slot each)
  letterman: { kind: 'gear', def: 6, price: 120, icon: '🧥' },
  headphones:{ kind: 'gear', spd: 4, price: 130, icon: '🎧' },
  glasses:   { kind: 'gear', sp: 12, price: 140, icon: '👓' },
  highTops:  { kind: 'gear', spd: 6, def: 2, price: 260, icon: '👟' },
  pin:       { kind: 'gear', hp: 25, price: 160, icon: '📌' },
  charm:     { kind: 'gear', luck: 6, price: 220, icon: '🍀' },
};
export const SHOPS = {
  store: ['oranges', 'sub', 'sportdrink', 'bandaid', 'sticker', 'pie'],        // corner store: free action
  mall:  ['cocoa', 'firstaid', 'mixtape', 'bracelet', 'deck2', 'helmet2', 'pointer2', 'spray2', 'ball2', 'letterman', 'headphones', 'glasses', 'pin'],
  late:  ['deck3', 'helmet3', 'pointer3', 'spray3', 'ball3', 'highTops', 'charm'],   // opens after midterms
};
export const startItems = () => ({ oranges: 3, sportdrink: 1, deck1: 1, helmet1: 1, pointer1: 1, spray1: 1, ball1: 1 });
