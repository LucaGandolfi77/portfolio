export type LocationRuleId =
  | 'peak_of_olympus'
  | 'bifrost_rainbow'
  | 'scales_of_maat'
  | 'peach_orchard'
  | 'labyrinth_crete'
  | 'well_of_mimir'
  | 'river_styx'
  | 'forge_hephaestus'
  | 'hall_of_valhalla'
  | 'mirage_sahara'
  | 'jade_palace'
  | 'whirlpool_charybdis'
  | 'library_alexandria'
  | 'ragnarok_twilight'
  | 'lotus_pond'
  | 'sunken_atlantis'
  | 'oracle_delphi'
  | 'pillars_creation';

export interface LocationDef {
  id: LocationRuleId;
  name: { en: string; it: string };
  description: { en: string; it: string };
  flavor: { en: string; it: string };
  accentHex: string;
}

export const LOCATIONS: LocationDef[] = [
  {
    id: 'peak_of_olympus',
    name: { en: 'Peak of Olympus', it: 'Vetta dell’Olimpo' },
    description: { en: 'Cards with Cost 5 or 6 gain +3 Power here.', it: 'Le carte da Costo 5 o 6 ottengono +3 Forza qui.' },
    flavor: { en: 'The air tastes of ozone and olive leaves.', it: 'L’aria sa di ozono e foglie d’olivo.' },
    accentHex: '#fbbf24',
  },
  {
    id: 'bifrost_rainbow',
    name: { en: 'Bifrost Rainbow', it: 'Arcobaleno del Bifrost' },
    description: { en: 'After Turn 4, move all cards here one lane right.', it: 'Dopo il Turno 4, sposta tutte le carte qui a destra.' },
    flavor: { en: 'A bridge of refracted dawn, humming underfoot.', it: 'Un ponte d’alba rifratta, che vibra sotto le zampe.' },
    accentHex: '#38bdf8',
  },
  {
    id: 'scales_of_maat',
    name: { en: 'Scales of Ma’at', it: 'Bilancia di Maat' },
    description: { en: 'Player with fewer cards here gains +4 total Power.', it: 'Chi ha meno carte qui ottiene +4 Forza totale.' },
    flavor: { en: 'A feather waits beside a heart; the hall holds its breath.', it: 'Una piuma attende accanto a un cuore; la sala trattiene il respiro.' },
    accentHex: '#f59e0b',
  },
  {
    id: 'peach_orchard',
    name: { en: 'Peach Orchard', it: 'Pescheto Immortale' },
    description: { en: 'First card you play here each turn gains +2 Power.', it: 'La prima carta giocata qui ogni turno ottiene +2 Forza.' },
    flavor: { en: 'Peaches ripen in a hush of petals and bees.', it: 'Le pesche maturano in un sussurro di petali e api.' },
    accentHex: '#f43f5e',
  },
  {
    id: 'labyrinth_crete',
    name: { en: 'Labyrinth of Crete', it: 'Labirinto di Creta' },
    description: { en: 'Only 1 card can be played here per turn per player.', it: 'Solo 1 carta per turno può essere giocata qui.' },
    flavor: { en: 'Hedges keep their secret; every turn looks the same.', it: 'Le siepi custodiscono il segreto; ogni svolta sembra uguale.' },
    accentHex: '#94a3b8',
  },
  {
    id: 'well_of_mimir',
    name: { en: 'Well of Mimir', it: 'Fonte di Mimir' },
    description: { en: 'On Reveal abilities trigger twice here.', it: 'Le abilità Rivela si attivano due volte qui.' },
    flavor: { en: 'Cold water remembers every word whispered over it.', it: 'L’acqua fredda ricorda ogni parola sussurrata sopra di sé.' },
    accentHex: '#22d3ee',
  },
  {
    id: 'river_styx',
    name: { en: 'River Styx', it: 'Fiume Stige' },
    description: { en: 'Playing here sacrifices weakest ally here for +3 Power.', it: 'Giocare qui sacrifica l’alleato più debole per +3 Forza.' },
    flavor: { en: 'A lantern drifts where the living do not.', it: 'Una lanterna scivola dove i vivi non vanno.' },
    accentHex: '#8b5cf6',
  },
  {
    id: 'forge_hephaestus',
    name: { en: 'Forge of Hephaestus', it: 'Fucina di Efesto' },
    description: { en: 'On Turn 3, both players gain +1 Ambrosia Energy.', it: 'Al Turno 3, entrambi ottengono +1 Energia Ambrosia.' },
    flavor: { en: 'Hammerfall, ember breath, and the smell of hot bronze.', it: 'Colpi di martello, respiro di brace e odore di bronzo caldo.' },
    accentHex: '#ea580c',
  },
  {
    id: 'hall_of_valhalla',
    name: { en: 'Hall of Valhalla', it: 'Sala del Valhalla' },
    description: { en: 'End of Turn 5: strongest card here gains +4 Power.', it: 'Fine Turno 5: la carta più forte qui ottiene +4 Forza.' },
    flavor: { en: 'Shields hang like moons; mead warms the rafters.', it: 'Gli scudi pendono come lune; l’idromele scalda le travi.' },
    accentHex: '#eab308',
  },
  {
    id: 'mirage_sahara',
    name: { en: 'Mirage of Sahara', it: 'Miraggio del Sahara' },
    description: { en: 'On Turn 4, copies another location’s rule.', it: 'Al Turno 4, copia la regola di un altro luogo.' },
    flavor: { en: 'The dunes wear another horizon every hour.', it: 'Le dune indossano un altro orizzonte ogni ora.' },
    accentHex: '#d97706',
  },
  {
    id: 'jade_palace',
    name: { en: 'Jade Palace', it: 'Palazzo di Giada' },
    description: { en: 'Cards cannot be sacrificed or have Power reduced here.', it: 'Le carte non possono subire riduzioni o sacrifici qui.' },
    flavor: { en: 'Green stone and quiet bells; nothing here may be broken.', it: 'Pietra verde e campane quiete; qui nulla può essere spezzato.' },
    accentHex: '#10b981',
  },
  {
    id: 'whirlpool_charybdis',
    name: { en: 'Charybdis Vortex', it: 'Vortice di Cariddi' },
    description: { en: 'After Turn 4, pulls 1 card from an adjacent lane.', it: 'Dopo il Turno 4, attira 1 carta da un luogo vicino.' },
    flavor: { en: 'The sea turns its pockets inside out, looking for a ship.', it: 'Il mare rovescia le tasche, cercando una nave.' },
    accentHex: '#0284c7',
  },
  {
    id: 'library_alexandria',
    name: { en: 'Library of Alexandria', it: 'Biblioteca di Alessandria' },
    description: { en: 'When revealed, both players draw 1 card.', it: 'Quando rivelato, entrambi i giocatori pescano 1 carta.' },
    flavor: { en: 'Scrolls breathe dust and wait for one more reader.', it: 'I rotoli respirano polvere e attendono un altro lettore.' },
    accentHex: '#fde047',
  },
  {
    id: 'ragnarok_twilight',
    name: { en: 'Ragnarok Twilight', it: 'Crepuscolo Ragnarok' },
    description: { en: 'Power here is doubled on Turn 6 if Surge >= 4 Seals.', it: 'Forza raddoppiata al Turno 6 se Surge >= 4 Sigilli.' },
    flavor: { en: 'The sky is a wound of gold; the last bridge smoulders.', it: 'Il cielo è una ferita d’oro; l’ultimo ponte cova.' },
    accentHex: '#ef4444',
  },
  {
    id: 'lotus_pond',
    name: { en: 'Lotus Pond', it: 'Stagno del Loto' },
    description: { en: 'Cost-1 cards have +3 Power here.', it: 'Le carte da Costo 1 hanno +3 Forza qui.' },
    flavor: { en: 'Frogs, moon, and lilies: a small world that keeps its own time.', it: 'Rane, luna e ninfee: un piccolo mondo che ha il suo tempo.' },
    accentHex: '#34d399',
  },
  {
    id: 'sunken_atlantis',
    name: { en: 'Sunken Atlantis', it: 'Atlantide Sommersa' },
    description: { en: 'Locks after Turn 4 (no direct plays; moves allowed).', it: 'Si sigilla dopo il Turno 4 (solo spostamenti ammessi).' },
    flavor: { en: 'Columns dream beneath green water, still holding up a roof of light.', it: 'Le colonne sognano sotto l’acqua verde, reggendo ancora un tetto di luce.' },
    accentHex: '#3b82f6',
  },
  {
    id: 'oracle_delphi',
    name: { en: 'Oracle of Delphi', it: 'Oracolo di Delfi' },
    description: { en: 'Winner here gains +1 Power to all allies on Turn 5.', it: 'Chi vince qui ottiene +1 Forza agli alleati al Turno 5.' },
    flavor: { en: 'Smoke curls upward, carrying questions it will not answer.', it: 'Il fumo sale, portando domande a cui non risponderà.' },
    accentHex: '#a855f7',
  },
  {
    id: 'pillars_creation',
    name: { en: 'Pillars of Dawn', it: 'Pilastri dell’Alba' },
    description: { en: 'First card played here gains +1 Power.', it: 'La prima carta giocata qui ottiene +1 Forza.' },
    flavor: { en: 'First light touches the columns; the morning clears its throat.', it: 'La prima luce tocca le colonne; il mattino si schiarisce la voce.' },
    accentHex: '#cbd5e1',
  },
];

export const LOCATION_MAP: Record<LocationRuleId, LocationDef> = Object.fromEntries(
  LOCATIONS.map((l) => [l.id, l])
) as Record<LocationRuleId, LocationDef>;
