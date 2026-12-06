/* The eight rival houses. All names are invented; each is an archetype of design DNA,
 * not a portrait of any real house. A rival's look is used for its runway cameo and for the
 * Rivals archive viewer. */

export const HOUSES = [
  {
    id: 'ashfall', name: 'ASHFALL', founded: 2011, city: 'a port city of container cranes',
    dna: ['oversized', 'streetwear', 'dystopian'], fabrics: ['nylon', 'leather', 'denim'], palette: ['black', 'olive', 'charcoal'],
    motto: 'Clothes for after the weather ends.',
    blurb: 'Hyper-oversized sculptural outerwear, architectural shoulders, distressed technical streetwear and dystopian moods.',
    strength: 64, archive: ['ash_bunker', 'ash_cargo'],
    look: { base: 'bodysuit', outerwear: 'parka', bottoms: 'cargo', footwear: 'platform', accessory: 'harness', fabric: 'nylon', fabric2: 'denim', colour: 'olive', colour2: 'black', fit: 'sculptural', tweak: 'decon' }
  },
  {
    id: 'envers', name: 'ENVERS', founded: 1994, city: 'a whitewashed former schoolhouse',
    dna: ['deconstructed', 'tailoring', 'anonymity'], fabrics: ['deadstock', 'linen', 'jersey'], palette: ['bone', 'ivory', 'dust'],
    motto: 'The inside is the outside, and nobody signs it.',
    blurb: 'Deconstruction, raw hems, inside-out tailoring, trompe-l’œil and a refusal to be photographed.',
    strength: 66, archive: ['env_inside', 'env_trompe'],
    look: { base: 'env_trompe', outerwear: 'env_inside', bottoms: 'wide', footwear: 'pump', accessory: 'no_acc', fabric: 'deadstock', fabric2: 'linen', colour: 'bone', colour2: 'ivory', fit: 'oversized', tweak: 'decon' }
  },
  {
    id: 'calibro', name: 'CALIBRO', founded: 1987, city: 'an industrial suburb with a famous library',
    dna: ['ugly-chic', 'geometric', 'tailoring'], fabrics: ['nylon', 'deadstock', 'boucle'], palette: ['sage', 'dust', 'petrol'],
    motto: 'Good taste is a lazy habit.',
    blurb: 'Intellectual “ugly-chic”: technical nylon with 1950s tailoring, geometric silhouettes, muted industrial palettes.',
    strength: 67, archive: ['cal_box', 'cal_pleat'],
    look: { base: 'shirt', outerwear: 'cal_box', bottoms: 'cal_pleat', footwear: 'loafer', accessory: 'tote', fabric: 'nylon', fabric2: 'deadstock', colour: 'sage', colour2: 'petrol', fit: 'tailored', tweak: 'tucked' }
  },
  {
    id: 'ossea', name: 'OSSEA', founded: 2003, city: 'a converted foundry',
    dna: ['gothic', 'minimal', 'draped'], fabrics: ['jersey', 'leather', 'melton'], palette: ['black', 'dust', 'bone'],
    motto: 'Dust, black, bone. Repeat until holy.',
    blurb: 'Brutalist gothic minimalism, elongated draped jersey, platform boots, palettes of dust, black and bone.',
    strength: 63, archive: ['oss_shroud', 'oss_mono'],
    look: { base: 'oss_shroud', outerwear: 'cape', bottoms: 'maxi', footwear: 'oss_mono', accessory: 'no_acc', fabric: 'jersey', fabric2: 'jersey', colour: 'black', colour2: 'dust', fit: 'fitted', tweak: 'draped' }
  },
  {
    id: 'somnia', name: 'SOMNIA', founded: 1938, city: 'a gilded salon above a theatre',
    dna: ['surreal', 'couture', 'sculptural'], fabrics: ['duchess', 'beaded', 'charmeuse'], palette: ['black', 'gold', 'red'],
    motto: 'Wear the dream before it wakes.',
    blurb: 'Surrealist haute couture: anatomical gold-brass hardware, eye and keyhole motifs, sculptural corsetry.',
    strength: 70, archive: ['som_keyhole', 'som_rib'],
    look: { base: 'som_keyhole', outerwear: 'no_outer', bottoms: 'dome', footwear: 'pump', accessory: 'som_rib', fabric: 'duchess', fabric2: 'duchess', colour: 'black', colour2: 'gold', fit: 'sculptural', tweak: 'none' }
  },
  {
    id: 'noctambule', name: 'NOCTAMBULE', founded: 2001, city: 'a basement club turned atelier',
    dna: ['tailoring', 'nocturnal', 'slim'], fabrics: ['charmeuse', 'organza', 'leather'], palette: ['black', 'ink', 'silver'],
    motto: 'Dressed for the hour the city forgets.',
    blurb: 'Razor-sharp tuxedo tailoring, sheer silk blouses, thin silhouettes and nocturnal rock glamour.',
    strength: 65, archive: ['noc_blade', 'noc_sheer'],
    look: { base: 'noc_sheer', outerwear: 'noc_blade', bottoms: 'cigarette', footwear: 'kneeboot', accessory: 'chainbelt', fabric: 'deadstock', fabric2: 'organza', colour: 'black', colour2: 'silver', fit: 'fitted', tweak: 'tucked' }
  },
  {
    id: 'tacet', name: 'TACET', founded: 1979, city: 'a hill town of tanneries',
    dna: ['quiet', 'minimal', 'heritage'], fabrics: ['melton', 'wovenleather', 'charmeuse'], palette: ['camel', 'bone', 'charcoal'],
    motto: 'If you have to say it, it is not quiet.',
    blurb: 'Quiet luxury with no logos at all: woven leather textures, heavy fluid wool coats.',
    strength: 68, archive: ['tac_wrap', 'tac_tote'],
    look: { base: 'rollneck', outerwear: 'tac_wrap', bottoms: 'wide', footwear: 'loafer', accessory: 'tac_tote', fabric: 'melton', fabric2: 'charmeuse', colour: 'camel', colour2: 'bone', fit: 'tailored', tweak: 'none' }
  },
  {
    id: 'treccia', name: 'TRECCIA', founded: 1926, city: 'a mirrored staircase on a quiet street',
    dna: ['tweed', 'heritage', 'tailoring'], fabrics: ['boucle', 'charmeuse', 'duchess'], palette: ['ivory', 'black', 'blush'],
    motto: 'Proportion is a promise kept for a century.',
    blurb: 'Structured bouclé tweed suits, braided trims, pearl-chain layering and timeless proportions.',
    strength: 69, archive: ['tre_suit', 'tre_cascade'],
    look: { base: 'blouse', outerwear: 'tre_suit', bottoms: 'pencil', footwear: 'pump', accessory: 'tre_cascade', fabric: 'boucle', fabric2: 'charmeuse', colour: 'ivory', colour2: 'black', fit: 'tailored', tweak: 'none' }
  }
];

export const HOUSE = Object.fromEntries(HOUSES.map(h => [h.id, h]));

/* How strongly a collection echoes a house's DNA (0..1): shared tags and fabrics. */
export function dnaAffinity(house, looks, stats) {
  if (!looks.length) return 0;
  let hits = 0;
  looks.forEach((look, i) => {
    const s = stats[i];
    hits += house.dna.filter(t => s.tags.includes(t)).length / house.dna.length * 0.6;
    hits += (house.fabrics.includes(look.fabric) ? 0.25 : 0) + (house.palette.includes(look.colour) ? 0.15 : 0);
  });
  return Math.min(1, hits / looks.length);
}
