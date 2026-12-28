/**
 * The notebook: 18 animals and 6 plants. levels 0 low, 1 half, 2 high; phases 0 dawn, 1 noon, 2 vespers, 3 night;
 * seasons 0 spring, 1 summer, 2 autumn, 3 winter. shy: how fast it takes fright. home: where it stands.
 */
export const SPECIES = {
  airone: { it: 'Airone cenerino', en: 'Grey heron', rig: 'wader', home: 'basso', levels: [0, 1], phases: [0, 1, 2], shy: 1.2, r: 8,
    note: { it: 'Sta fermo più a lungo di te. È una gara, e lui lo sa.', en: 'It can stand still longer than you. It is a contest, and it knows.' } },
  avocetta: { it: 'Avocetta', en: 'Avocet', rig: 'wader', home: 'basso', levels: [0, 1], phases: [0, 1, 2], seasons: [0, 1], shy: 0.8, r: 7,
    note: { it: "Il becco all'insù falcia l'acqua come se cercasse una cosa persa.", en: 'Its upturned bill sweeps the water as if it had lost something there.' } },
  cavaliere: { it: "Cavaliere d'Italia", en: 'Black-winged stilt', rig: 'wader', home: 'barena', levels: [1], phases: [0, 1, 2], seasons: [0, 1, 2], shy: 0.9, r: 7,
    note: { it: 'Zampe rosa lunghissime. Cammina come chi porta scarpe nuove.', en: 'Endless pink legs. Walks like someone in new shoes.' } },
  fenicottero: { it: 'Fenicottero', en: 'Flamingo', rig: 'wader', home: 'saline', levels: [1], phases: [0, 2], shy: 1, r: 9,
    note: { it: 'Mangia a testa in giù, nelle saline appena coperte.', en: 'Eats upside down, in the salt pans just under water.' } },
  martino: { it: 'Martin pescatore', en: 'Kingfisher', rig: 'bird', home: 'palo', levels: [1, 2], phases: [0, 1], shy: 1.3, r: 7,
    note: { it: 'Un lampo blu. Se lo vedi due volte, sono due.', en: 'A blue flash. If you see it twice, there are two.' } },
  cormorano: { it: 'Cormorano', en: 'Cormorant', rig: 'bird', home: 'palo', levels: [2, 1], phases: [1, 2], shy: 0.6, r: 9,
    note: { it: 'Asciuga le ali aperte, come un cappotto sullo stendino.', en: 'Dries its wings wide open, like a coat on a rack.' } },
  granchio: { it: 'Granchio di laguna', en: 'Shore crab', rig: 'crab', home: 'secca', levels: [0], phases: [0, 1, 2, 3], shy: 0.5, r: 5,
    note: { it: 'Va di lato per non dover dare spiegazioni a chi ha davanti.', en: 'Walks sideways, to owe no explanation to whoever is in front.' } },
  cefalo: { it: 'Cefalo', en: 'Grey mullet', rig: 'fish', home: 'acqua', levels: [1, 2], phases: [0, 2], shy: 0.3, r: 9,
    note: { it: 'Salta fuori al vespro. Nessuno sa perché, lui compreso.', en: 'Leaps out at vespers. Nobody knows why, itself included.' } },
  anguilla: { it: 'Anguilla', en: 'Eel', rig: 'eel', home: 'acqua', levels: [0, 1], phases: [3], shy: 0.5, r: 7,
    note: { it: "Nata dall'altra parte dell'oceano. Qui è solo di passaggio, da vent'anni.", en: 'Born across the ocean. Only passing through, for twenty years now.' } },
  cavalluccio: { it: 'Cavalluccio marino', en: 'Seahorse', rig: 'eel', home: 'acqua', levels: [0], phases: [1, 2], seasons: [0, 1, 2], shy: 0.3, r: 6,
    note: { it: 'Con la bassa resta nei canali, attaccato alla zostera con la coda.', en: 'At low water it stays in the channels, tail hooked round the eelgrass.' } },
  medusa: { it: 'Medusa barile', en: 'Barrel jellyfish', rig: 'jelly', home: 'acqua', levels: [2], phases: [1, 2, 3], seasons: [1, 2, 3], shy: 0, r: 8,
    note: { it: 'Un lampadario che ha deciso di andarsene di casa.', en: 'A chandelier that decided to leave home.' } },
  testuggine: { it: 'Testuggine palustre', en: 'Pond terrapin', rig: 'turtle', home: 'barena', levels: [0, 1], phases: [1], shy: 0.5, r: 6,
    note: { it: 'Prende il sole a collo teso, con grande serietà.', en: 'Sunbathes with its neck out, very seriously.' } },
  libellula: { it: 'Libellula', en: 'Dragonfly', rig: 'fly', home: 'canneto', levels: [0, 1], phases: [0, 1], seasons: [0, 1, 2], shy: 0.6, r: 6,
    note: { it: 'Quattro ali, e ognuna ha la sua opinione.', en: 'Four wings, each with its own opinion.' } },
  lontra: { it: 'Lontra', en: 'Otter', rig: 'otter', home: 'canneto', levels: [1, 2], phases: [0, 3], shy: 1, r: 9,
    note: { it: "Era sparita dalla laguna. È tornata quando l'acqua ha ricominciato a muoversi.", en: 'It had vanished from the lagoon. It came back when the water started to move again.' } },
  delfino: { it: 'Tursiope', en: 'Bottlenose dolphin', rig: 'dolphin', home: 'mare', levels: [0, 1, 2], phases: [0, 1, 2], shy: 0.1, r: 12,
    note: { it: 'Segue la barca per curiosità. Poi racconta agli altri che la barca seguiva lui.', en: 'Follows the boat out of curiosity. Then tells the others the boat was following it.' } },
  stella: { it: 'Stella marina', en: 'Starfish', rig: 'star', home: 'lido', levels: [0, 1], phases: [0, 1, 2, 3], shy: 0, r: 4,
    note: { it: 'Cinque braccia e nessuna fretta.', en: 'Five arms and no hurry.' } },
  cigno: { it: 'Cigno reale', en: 'Mute swan', rig: 'swan', home: 'acqua', levels: [1, 2], phases: [0, 1, 2], shy: 0.4, r: 9,
    note: { it: 'Sopra è una cerimonia. Sotto pedala come tutti.', en: 'A ceremony above. Pedalling below, like everybody.' } },
  gufo: { it: 'Gufo di palude', en: 'Short-eared owl', rig: 'bird', home: 'bosco', levels: [0, 1, 2], phases: [2, 3], shy: 0.7, r: 8,
    note: { it: "Ti guarda finché non ti ricordi cosa dovevi fare.", en: 'It looks at you until you remember what you were supposed to be doing.' } }
};
export const PLANTS = {
  canna: { it: 'Canna di palude', en: 'Common reed', levels: [0, 1, 2], note: { it: 'Con il vento parla. Con la nebbia sussurra.', en: 'It talks in the wind and whispers in the fog.' } },
  salicornia: { it: 'Salicornia', en: 'Samphire', levels: [0, 1], note: { it: "Beve acqua salata e non si lamenta. In autunno diventa rossa.", en: 'Drinks salt water without complaint. Turns red in autumn.' } },
  limonio: { it: 'Limonio', en: 'Sea lavender', levels: [0, 1], note: { it: 'Resta viola anche da secco. Mirta dice: per testardaggine.', en: 'Stays purple even when dry. Out of stubbornness, says Mirta.' } },
  tamerice: { it: 'Tamerice', en: 'Tamarisk', levels: [0, 1, 2], note: { it: "Il vento l'ha pettinata tutta da una parte.", en: 'The wind has combed it all to one side.' } },
  zostera: { it: 'Zostera', en: 'Eelgrass', levels: [0], note: { it: 'Un prato sommerso. Si vede solo quando il mare si toglie il cappello.', en: 'A drowned meadow. You see it only when the sea takes its hat off.' } },
  astro: { it: 'Astro marino', en: 'Sea aster', levels: [0, 1], note: { it: "L'ultima a fiorire. Le api la aspettano.", en: 'The last to flower. The bees wait for it.' } }
};
export const ALL = [...Object.keys(SPECIES), ...Object.keys(PLANTS)];
export const entry = (id) => SPECIES[id] || PLANTS[id];
