/* The wardrobe: colours, fabrics and garments. Pure data, shared by logic and rendering.
 * Garment `shape` objects drive the procedural meshes in render/garments.js; a .glb listed in
 * assets/manifest.json under the same id replaces the procedural piece. */

export const SLOTS = ['base', 'outerwear', 'bottoms', 'footwear', 'accessory'];
export const SLOT_LABEL = { base: 'Base layer', outerwear: 'Outerwear', bottoms: 'Bottoms', footwear: 'Footwear', accessory: 'Accessory' };
export const SLOT_ANCHOR = { base: 'anchor_torso', outerwear: 'anchor_outerwear', bottoms: 'anchor_legs', footwear: 'anchor_footwear', accessory: 'anchor_torso' };

/* mood: dark | earthy | vivid | bleached | neutral | metal | bridal */
export const COLOURS = [
  { id: 'black', name: 'Black', hex: '#0d0d0e', moods: ['dark', 'neutral'] },
  { id: 'ink', name: 'Ink Navy', hex: '#1b2233', moods: ['dark'] },
  { id: 'charcoal', name: 'Charcoal', hex: '#3b3b3e', moods: ['dark', 'neutral'] },
  { id: 'olive', name: 'Bunker Olive', hex: '#4b4f31', moods: ['dark', 'earthy'] },
  { id: 'oxblood', name: 'Oxblood', hex: '#5c1420', moods: ['dark', 'earthy'] },
  { id: 'petrol', name: 'Petrol', hex: '#1f4a52', moods: ['dark'] },
  { id: 'camel', name: 'Camel', hex: '#b08a5a', moods: ['earthy'] },
  { id: 'dust', name: 'Dust', hex: '#b7a996', moods: ['earthy', 'neutral'] },
  { id: 'bone', name: 'Bone', hex: '#e4dccb', moods: ['neutral', 'bleached'] },
  { id: 'ivory', name: 'Ivory', hex: '#f4efe3', moods: ['bridal', 'bleached', 'neutral'] },
  { id: 'sage', name: 'Sun-faded Sage', hex: '#a3ad92', moods: ['bleached', 'earthy'] },
  { id: 'blush', name: 'Blush', hex: '#e7bcb2', moods: ['bleached'] },
  { id: 'lemon', name: 'Bleached Lemon', hex: '#efe3a0', moods: ['bleached', 'vivid'] },
  { id: 'red', name: 'Signal Red', hex: '#c8102e', moods: ['vivid'] },
  { id: 'cobalt', name: 'Cobalt', hex: '#1e45b5', moods: ['vivid'] },
  { id: 'lime', name: 'Acid Lime', hex: '#c4df2a', moods: ['vivid'] },
  { id: 'silver', name: 'Mercury', hex: '#c6c8cc', moods: ['metal'] },
  { id: 'gold', name: 'Brass Gold', hex: '#c49b45', moods: ['metal'] }
];

/* weight 1 (sheer, summer) … 5 (shearling, winter). pbr feeds render/materials.js. */
export const FABRICS = [
  { id: 'organza', name: 'Silk Organza', weight: 1, sheer: true, avant: 1, craft: 2, cost: 90, family: 'silk',
    pbr: { roughness: 0.35, sheen: 1, sheenRoughness: 0.3, opacity: 0.48, normal: 'weave', normalScale: 0.15 } },
  { id: 'linen', name: 'Raw Linen', weight: 1, sheer: true, avant: 0, craft: 0, cost: 40, family: 'linen',
    pbr: { roughness: 0.96, normal: 'weave', normalScale: 0.6 } },
  { id: 'charmeuse', name: 'Silk Charmeuse', weight: 1, avant: 0, craft: 2, cost: 110, family: 'silk',
    pbr: { roughness: 0.22, sheen: 1, sheenRoughness: 0.2, anisotropy: 0.6, normal: null } },
  { id: 'jersey', name: 'Draped Jersey', weight: 2, avant: 0, craft: 0, cost: 28, family: 'knit',
    pbr: { roughness: 0.9, normal: 'knit', normalScale: 0.35 } },
  { id: 'nylon', name: 'Technical Nylon', weight: 2, avant: 1, craft: 0, cost: 30, family: 'synthetic',
    pbr: { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, normal: 'ripstop', normalScale: 0.25 } },
  { id: 'latex', name: 'Liquid Latex', weight: 2, avant: 3, craft: 1, cost: 95, family: 'synthetic',
    pbr: { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, normal: null } },
  { id: 'beaded', name: 'Hand-Beaded Tulle', weight: 2, sheer: true, avant: 1, craft: 3, cost: 420, family: 'silk', couture: true,
    pbr: { roughness: 0.3, metalness: 0.45, opacity: 0.85, normal: 'bead', normalScale: 0.9 } },
  { id: 'denim', name: 'Raw Selvedge Denim', weight: 3, avant: 0, craft: 0, cost: 35, family: 'cotton',
    pbr: { roughness: 0.86, normal: 'twill', normalScale: 0.4 } },
  { id: 'boucle', name: 'Bouclé Tweed', weight: 3, avant: 0, craft: 2, cost: 120, family: 'tweed',
    pbr: { roughness: 1, sheen: 0.4, sheenRoughness: 0.9, normal: 'boucle', normalScale: 1.2 } },
  { id: 'duchess', name: 'Duchess Satin', weight: 3, avant: 0, craft: 3, cost: 180, family: 'silk', couture: true,
    pbr: { roughness: 0.28, sheen: 0.8, sheenRoughness: 0.25, normal: null } },
  { id: 'deadstock', name: 'Deadstock Wool', weight: 4, avant: 0, craft: 0, cost: 18, family: 'wool',
    pbr: { roughness: 0.95, normal: 'twill', normalScale: 0.14 } },
  { id: 'leather', name: 'Distressed Leather', weight: 4, avant: 1, craft: 1, cost: 85, family: 'leather',
    pbr: { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.6, normal: 'grain', normalScale: 0.8 } },
  { id: 'wovenleather', name: 'Woven Leather', weight: 4, avant: 0, craft: 2, cost: 150, family: 'leather',
    pbr: { roughness: 0.5, clearcoat: 0.15, normal: 'basket', normalScale: 1 } },
  { id: 'melton', name: 'Cashmere Melton', weight: 5, avant: 0, craft: 1, cost: 160, family: 'wool',
    pbr: { roughness: 0.93, sheen: 0.3, sheenRoughness: 0.8, normal: 'felt', normalScale: 0.25 } },
  { id: 'shearling', name: 'Shearling', weight: 5, avant: 0, craft: 1, cost: 140, family: 'fur',
    pbr: { roughness: 1, sheen: 0.7, sheenRoughness: 1, normal: 'boucle', normalScale: 1.5 } }
];

export const FITS = [
  { id: 'fitted', name: 'Fitted', scale: [0.93, 1, 0.93], statement: 0, avant: 0 },
  { id: 'tailored', name: 'Tailored', scale: [1, 1, 1], statement: 0, avant: 0, commercial: 1 },
  { id: 'oversized', name: 'Oversized', scale: [1.24, 1.05, 1.22], statement: 1, avant: 1 },
  { id: 'sculptural', name: 'Sculptural', scale: [1.38, 1.02, 1.34], statement: 2, avant: 2, craft: 1 }
];

export const TWEAKS = [
  { id: 'none', name: 'Clean', avant: 0 },
  { id: 'tucked', name: 'Tucked', avant: 0, commercial: 1 },
  { id: 'draped', name: 'Draped', avant: 0, craft: 1 },
  { id: 'decon', name: 'Deconstructed', avant: 2 }
];

/* Garment fields: st = statement, com = commercial, av = avant-garde, cr = craft (0–3),
 * w = weight added to the look, tags = silhouette language, labour = € per piece. */
const G = (slot, id, name, f, shape) => ({ slot, id, name, st: 0, com: 1, av: 0, cr: 0, w: 0, tags: [], labour: 400, ...f, shape });

export const GARMENTS = [
  // base layer (anchor_torso)
  G('base', 'tank', 'Rib Tank', { com: 3, labour: 120, tags: ['minimal'] }, { kind: 'top', length: -0.62, sleeve: 'none', collar: 'none', fitBias: 0.92 }),
  G('base', 'shirt', 'Poplin Shirt', { com: 3, labour: 220, tags: ['tailoring'] }, { kind: 'top', length: -0.72, sleeve: 'long', collar: 'stand' }),
  G('base', 'rollneck', 'Rollneck Knit', { com: 3, w: 1, labour: 260, tags: ['minimal', 'quiet'] }, { kind: 'top', length: -0.66, sleeve: 'long', collar: 'roll' }),
  G('base', 'blouse', 'Sheer Blouse', { st: 1, com: 2, labour: 320, tags: ['nocturnal'], sheer: true }, { kind: 'top', length: -0.66, sleeve: 'long', collar: 'bow' }),
  G('base', 'corset', 'Sculpted Corset', { st: 2, com: 1, av: 1, cr: 2, labour: 900, tags: ['sculptural', 'couture'] }, { kind: 'corset', length: -0.62 }),
  G('base', 'splice', 'Spliced Shirt', { st: 1, com: 1, av: 2, labour: 380, tags: ['deconstructed'] }, { kind: 'top', length: -0.8, sleeve: 'long', collar: 'stand', asym: true }),
  G('base', 'bodysuit', 'Second-Skin Bodysuit', { st: 1, com: 1, av: 1, labour: 300, tags: ['minimal', 'gothic'] }, { kind: 'top', length: -0.5, sleeve: 'long', collar: 'funnel', fitBias: 0.9 }),

  // outerwear (anchor_outerwear)
  G('outerwear', 'no_outer', 'No outerwear', { com: 0, labour: 0 }, null),
  G('outerwear', 'blazer', 'Tailored Blazer', { st: 1, com: 3, labour: 700, tags: ['tailoring'] }, { kind: 'top', length: -0.78, sleeve: 'long', collar: 'lapel', open: true, shoulder: 1.08 }),
  G('outerwear', 'tux', 'Razor Tuxedo Jacket', { st: 2, com: 2, cr: 1, labour: 1100, tags: ['tailoring', 'nocturnal'] }, { kind: 'top', length: -0.82, sleeve: 'long', collar: 'lapel', open: true, shoulder: 1.14, waist: 0.86 }),
  G('outerwear', 'opera', 'Opera Coat', { st: 3, com: 1, cr: 2, w: 1, coat: true, labour: 1900, tags: ['couture', 'sculptural'] }, { kind: 'top', length: -1.42, sleeve: 'long', collar: 'funnel', flare: 1.55, shoulder: 1.12 }),
  G('outerwear', 'cocoon', 'Cocoon Coat', { st: 2, com: 2, w: 1, coat: true, labour: 1300, tags: ['quiet', 'oversized'] }, { kind: 'top', length: -1.18, sleeve: 'long', collar: 'roll', flare: 1.1, belly: 1.32, shoulder: 1.15 }),
  G('outerwear', 'parka', 'Monolith Parka', { st: 3, com: 1, av: 2, w: 1, coat: true, labour: 1200, tags: ['streetwear', 'oversized', 'dystopian'] }, { kind: 'top', length: -1.05, sleeve: 'long', collar: 'hood', flare: 1.25, shoulder: 1.35 }),
  G('outerwear', 'trench', 'Belted Trench', { st: 1, com: 3, w: 1, coat: true, labour: 1000, tags: ['tailoring', 'quiet'] }, { kind: 'top', length: -1.2, sleeve: 'long', collar: 'lapel', open: true, flare: 1.3, belt: true }),
  G('outerwear', 'braided', 'Cropped Braided Jacket', { st: 1, com: 2, cr: 1, labour: 1400, tags: ['tweed', 'heritage'] }, { kind: 'top', length: -0.56, sleeve: 'long', collar: 'none', open: true, trim: true, shoulder: 1.04 }),
  G('outerwear', 'cape', 'Column Cape', { st: 2, com: 1, av: 1, cr: 1, labour: 1100, tags: ['sculptural', 'gothic'] }, { kind: 'top', length: -1.3, sleeve: 'none', collar: 'stand', flare: 1.7, shoulder: 1.3 }),
  G('outerwear', 'bomber', 'Padded Bomber', { st: 1, com: 3, labour: 600, tags: ['streetwear'] }, { kind: 'top', length: -0.64, sleeve: 'long', collar: 'stand', belly: 1.18, shoulder: 1.1, cuffed: true }),

  // bottoms (anchor_legs)
  G('bottoms', 'wide', 'Wide Trousers', { com: 3, labour: 380, tags: ['tailoring', 'quiet'] }, { kind: 'trousers', width: 1.5, length: -0.94 }),
  G('bottoms', 'cigarette', 'Cigarette Trousers', { com: 3, labour: 340, tags: ['tailoring', 'nocturnal'] }, { kind: 'trousers', width: 0.85, length: -0.9 }),
  G('bottoms', 'cargo', 'Utility Cargo', { com: 2, av: 1, labour: 360, tags: ['streetwear', 'dystopian'] }, { kind: 'trousers', width: 1.3, length: -0.94, pockets: true }),
  G('bottoms', 'shorts', 'Tailored Shorts', { com: 2, w: -1, labour: 260, tags: ['resort'] }, { kind: 'trousers', width: 1.3, length: -0.42 }),
  G('bottoms', 'pencil', 'Pencil Skirt', { com: 3, labour: 300, tags: ['tailoring', 'heritage'] }, { kind: 'skirt', length: -0.6, flare: 0.92 }),
  G('bottoms', 'maxi', 'Column Maxi', { st: 1, com: 2, labour: 420, tags: ['minimal', 'gothic'] }, { kind: 'skirt', length: -0.95, flare: 1.02 }),
  G('bottoms', 'bias', 'Bias-Draped Skirt', { st: 1, com: 2, cr: 1, labour: 520, tags: ['resort', 'draped'] }, { kind: 'skirt', length: -0.82, flare: 1.35, asym: true }),
  G('bottoms', 'dome', 'Dome Skirt', { st: 3, com: 0, av: 1, cr: 2, labour: 1600, tags: ['sculptural', 'couture'] }, { kind: 'skirt', length: -0.85, flare: 2.5, dome: true }),
  G('bottoms', 'train', 'Cathedral Train', { st: 3, com: 0, cr: 3, labour: 2800, tags: ['couture', 'bridal'], bridal: true }, { kind: 'skirt', length: -0.97, flare: 1.9, train: 2.4 }),

  // footwear (anchor_footwear, shoes follow the legs)
  G('footwear', 'platform', 'Platform Boot', { st: 1, com: 2, av: 1, labour: 420, tags: ['gothic', 'dystopian'] }, { kind: 'shoe', shaft: 0.3, sole: 0.08, toe: 'round', colour: 'black' }),
  G('footwear', 'pump', 'Pointed Pump', { com: 3, labour: 300, tags: ['tailoring', 'nocturnal'] }, { kind: 'shoe', shaft: 0, sole: 0.02, heel: 0.09, toe: 'point', colour: 'black' }),
  G('footwear', 'runner', 'Runner', { com: 3, labour: 220, tags: ['streetwear'] }, { kind: 'shoe', shaft: 0.04, sole: 0.045, toe: 'round', colour: 'bone' }),
  G('footwear', 'sandal', 'Flat Sandal', { com: 2, w: -1, labour: 160, tags: ['resort'] }, { kind: 'shoe', shaft: 0, sole: 0.015, toe: 'open', colour: 'camel' }),
  G('footwear', 'kneeboot', 'Knee Boot', { com: 2, w: 1, labour: 460, tags: ['tailoring', 'heritage'] }, { kind: 'shoe', shaft: 0.42, sole: 0.02, heel: 0.06, toe: 'point', colour: 'black' }),
  G('footwear', 'loafer', 'Lug Loafer', { com: 3, labour: 280, tags: ['quiet', 'heritage'] }, { kind: 'shoe', shaft: 0, sole: 0.04, toe: 'round', colour: 'black' }),
  G('footwear', 'splittoe', 'Split-Toe Boot', { st: 2, com: 1, av: 3, labour: 520, tags: ['deconstructed', 'avant'], secret: 'splittoe' }, { kind: 'shoe', shaft: 0.28, sole: 0.02, heel: 0.05, toe: 'split', colour: 'bone' }),

  // accessories
  G('accessory', 'no_acc', 'No accessory', { com: 0, labour: 0 }, null),
  G('accessory', 'pearls', 'Pearl-Chain Layers', { st: 1, com: 2, cr: 1, labour: 380, tags: ['heritage', 'tweed'] }, { kind: 'pearls', strands: 3 }),
  G('accessory', 'chainbelt', 'Chain Belt', { com: 2, labour: 200, tags: ['heritage', 'nocturnal'] }, { kind: 'chainbelt' }),
  G('accessory', 'hat', 'Wide-Brim Hat', { st: 1, com: 2, labour: 300, tags: ['resort', 'gothic'], anchor: 'anchor_head' }, { kind: 'hat', brim: 0.34 }),
  G('accessory', 'collar', 'Anatomical Brass Collar', { st: 2, com: 0, av: 2, cr: 2, labour: 900, tags: ['surreal', 'couture'] }, { kind: 'collar' }),
  G('accessory', 'veil', 'Tulle Veil', { st: 1, com: 1, cr: 1, labour: 340, tags: ['bridal', 'couture'], bridal: true, anchor: 'anchor_head' }, { kind: 'veil' }),
  G('accessory', 'tote', 'Woven Tote', { com: 3, labour: 420, tags: ['quiet', 'resort'] }, { kind: 'bag' }),
  G('accessory', 'harness', 'Strap Harness', { st: 1, com: 1, av: 1, labour: 260, tags: ['dystopian', 'gothic'] }, { kind: 'harness' })
];

/* Archive pieces: one pair per rival house, locked until the player out-scores that house. */
export const ARCHIVE_PIECES = [
  G('outerwear', 'ash_bunker', 'Bunker-Shoulder Parka', { st: 3, com: 1, av: 3, w: 2, coat: true, labour: 1500, house: 'ashfall', tags: ['streetwear', 'oversized', 'dystopian'] }, { kind: 'top', length: -1.2, sleeve: 'long', collar: 'hood', flare: 1.35, shoulder: 1.6, distress: true }),
  G('bottoms', 'ash_cargo', 'Silt Cargo', { st: 1, com: 2, av: 2, labour: 420, house: 'ashfall', tags: ['streetwear', 'dystopian'] }, { kind: 'trousers', width: 1.7, length: -0.96, pockets: true, distress: true }),
  G('outerwear', 'env_inside', 'Inside-Out Blazer', { st: 2, com: 1, av: 3, labour: 1100, house: 'envers', tags: ['deconstructed', 'tailoring'], collarSecret: true }, { kind: 'top', length: -0.8, sleeve: 'long', collar: 'lapel', open: true, shoulder: 1.1, asym: true, inside: true }),
  G('base', 'env_trompe', 'Trompe-l’Œil Shirt', { st: 2, com: 1, av: 2, labour: 480, house: 'envers', tags: ['deconstructed'] }, { kind: 'top', length: -0.74, sleeve: 'long', collar: 'stand', trompe: true }),
  G('outerwear', 'cal_box', 'Nylon Box Coat', { st: 2, com: 2, av: 2, coat: true, labour: 900, house: 'calibro', tags: ['geometric', 'ugly-chic'] }, { kind: 'top', length: -1.0, sleeve: 'long', collar: 'stand', flare: 1.15, belly: 1.25, boxy: true }),
  G('bottoms', 'cal_pleat', 'Geometric Pleat Skirt', { st: 1, com: 2, av: 1, labour: 520, house: 'calibro', tags: ['geometric', 'ugly-chic'] }, { kind: 'skirt', length: -0.66, flare: 1.4, pleats: 12 }),
  G('base', 'oss_shroud', 'Shroud Jersey Column', { st: 2, com: 1, av: 2, labour: 600, house: 'ossea', tags: ['gothic', 'minimal', 'draped'] }, { kind: 'top', length: -1.32, sleeve: 'long', collar: 'hood', flare: 1.15, fitBias: 0.96 }),
  G('footwear', 'oss_mono', 'Monolith Platform', { st: 2, com: 1, av: 2, labour: 560, house: 'ossea', tags: ['gothic'] }, { kind: 'shoe', shaft: 0.36, sole: 0.16, toe: 'round', colour: 'black' }),
  G('base', 'som_keyhole', 'Keyhole Corset', { st: 3, com: 0, av: 2, cr: 3, labour: 2200, house: 'somnia', tags: ['surreal', 'sculptural', 'couture'] }, { kind: 'corset', length: -0.66, keyhole: true }),
  G('accessory', 'som_rib', 'Gilded Rib Cage', { st: 3, com: 0, av: 3, cr: 3, labour: 1800, house: 'somnia', tags: ['surreal', 'couture'] }, { kind: 'collar', ribs: true }),
  G('outerwear', 'noc_blade', 'Blade Tuxedo', { st: 2, com: 2, cr: 1, labour: 1300, house: 'noctambule', tags: ['tailoring', 'nocturnal'] }, { kind: 'top', length: -0.86, sleeve: 'long', collar: 'lapel', open: true, shoulder: 1.22, waist: 0.8 }),
  G('base', 'noc_sheer', 'Midnight Sheer Blouse', { st: 2, com: 2, labour: 520, house: 'noctambule', tags: ['nocturnal'], sheer: true }, { kind: 'top', length: -0.68, sleeve: 'long', collar: 'bow' }),
  G('outerwear', 'tac_wrap', 'Silent Wrap Coat', { st: 2, com: 3, w: 1, coat: true, labour: 1700, house: 'tacet', tags: ['quiet', 'minimal'] }, { kind: 'top', length: -1.3, sleeve: 'long', collar: 'roll', flare: 1.25, belt: true, shoulder: 1.08 }),
  G('accessory', 'tac_tote', 'Woven Leather Carryall', { st: 1, com: 3, cr: 2, labour: 900, house: 'tacet', tags: ['quiet'] }, { kind: 'bag', big: true }),
  G('outerwear', 'tre_suit', 'Braided Bouclé Jacket', { st: 2, com: 3, cr: 2, labour: 1600, house: 'treccia', tags: ['tweed', 'heritage'] }, { kind: 'top', length: -0.6, sleeve: 'long', collar: 'none', open: true, trim: true, shoulder: 1.06 }),
  G('accessory', 'tre_cascade', 'Pearl Cascade', { st: 2, com: 2, cr: 2, labour: 700, house: 'treccia', tags: ['heritage', 'tweed'] }, { kind: 'pearls', strands: 6 })
];

export const ALL_GARMENTS = [...GARMENTS, ...ARCHIVE_PIECES];
export const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
export const GARMENT = byId(ALL_GARMENTS);
export const FABRIC = byId(FABRICS);
export const COLOUR = byId(COLOURS);
export const FIT = byId(FITS);
export const TWEAK = byId(TWEAKS);

/* A blank look: the defaults chosen to be neutral, commercial and FW-appropriate. */
export function blankLook(i = 0) {
  return {
    base: 'rollneck', outerwear: i === 0 ? 'cocoon' : 'no_outer', bottoms: 'wide', footwear: 'loafer', accessory: 'no_acc',
    fabric: 'deadstock', fabric2: 'jersey', colour: 'black', colour2: 'bone', fit: 'tailored', tweak: 'none'
  };
}

/* Stats of one look, from its pieces. */
export function lookStats(look) {
  const pieces = ['base', 'outerwear', 'bottoms', 'footwear', 'accessory'].map(s => GARMENT[look[s]]).filter(Boolean);
  const fit = FIT[look.fit] || FIT.tailored;
  const tweak = TWEAK[look.tweak] || TWEAK.none;
  const f1 = FABRIC[look.fabric] || FABRICS[0];
  const f2 = FABRIC[look.fabric2] || FABRICS[0];
  const sum = k => pieces.reduce((n, p) => n + (p[k] || 0), 0);
  const top = GARMENT[look.outerwear]?.shape ? 'outerwear' : 'base';
  const weight = (f1.weight * 0.6 + f2.weight * 0.4) + sum('w') * 0.5 + (top === 'outerwear' ? 0.6 : 0);
  const statement = Math.min(5, Math.max(...pieces.map(p => p.st)) + fit.statement * 0.75 + (sum('st') > 5 ? 1 : 0));
  const avant = sum('av') + fit.avant + tweak.avant + f1.avant + (f2.avant > 1 ? 1 : 0);
  const craft = sum('cr') + (fit.craft || 0) + (tweak.craft || 0) + f1.craft + f2.craft * 0.5;
  const commercial = sum('com') / 2 + (fit.commercial || 0) + (tweak.commercial || 0) - avant * 0.35;
  const labour = pieces.reduce((n, p) => n + p.labour, 0);
  const metres = (top === 'outerwear' ? 3.2 : 1.6) + (GARMENT[look.bottoms]?.shape?.train ? 6 : 1.6) * (fit.id === 'sculptural' ? 1.5 : fit.id === 'oversized' ? 1.25 : 1);
  const cost = Math.round(labour + metres * 0.7 * f1.cost + metres * 0.3 * f2.cost);
  const tags = new Set(pieces.flatMap(p => p.tags));
  if (fit.id === 'oversized' || fit.id === 'sculptural') tags.add(fit.id);
  if (look.tweak === 'decon') tags.add('deconstructed');
  if (look.tweak === 'draped') tags.add('draped');
  const sheer = f1.sheer || pieces.some(p => p.sheer && !GARMENT[look.outerwear]?.coat);
  return {
    weight: Math.round(weight * 10) / 10, statement: Math.round(statement * 10) / 10, avant, craft: Math.round(craft * 10) / 10,
    commercial: Math.round(Math.max(0, commercial) * 10) / 10, cost, metres: Math.round(metres * 10) / 10,
    tags: [...tags], coat: !!GARMENT[look.outerwear]?.coat, bridal: pieces.some(p => p.bridal) && ['ivory', 'bone'].includes(look.colour),
    sheer, lightest: Math.min(f1.weight, f2.weight), heaviest: Math.max(f1.weight, f2.weight), avantGarde: avant >= 4,
    colours: [...new Set([look.colour, look.colour2])]
  };
}
