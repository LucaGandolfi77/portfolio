import { L, type ChapterDef, type ChapterId } from './types';

/** I cinque rulli della notte parigina, da Montreuil-sur-Mer all'alba. */
export const CHAPTERS: ChapterDef[] = [
  {
    id: 'montreuil',
    number: 1,
    title: L('La fabbrica delle ombre', 'The Factory of Shadows'),
    subtitle: L('Montreuil-sur-Mer, 1821', 'Montreuil-sur-Mer, 1821'),
    place: L('La fabbrica di vetri', 'The glassworks'),
    objective: L(
      'Difendi le operaie dai demoni dell’avidità e salva chi è rimasto intrappolato.',
      'Defend the workers from the demons of greed and rescue those trapped inside.',
    ),
    completeText: L(
      'Le vetrate tornano a brillare. Fantine stringe la mano di Valjean: per la prima volta qualcuno ha visto anche lei.',
      'The glass panes shine again. Fantine takes Valjean’s hand: for the first time, someone has seen her too.',
    ),
    theme: 'montreuil',
    palette: {
      sky: 0x1a1628,
      fog: 0x161221,
      ground: 0x3a3038,
      wall: 0x2a2028,
      accent: 0xd9a441,
      light: 0xffc070,
      ember: 0xff9a4a,
    },
    mood: 'dark',
    waves: [
      { spawns: [{ variant: 'ombre', count: 3 }] },
      { spawns: [{ variant: 'ombre', count: 3 }, { variant: 'spectre', count: 2 }] },
      { spawns: [{ variant: 'argousin', count: 1 }, { variant: 'ombre', count: 3 }, { variant: 'spectre', count: 1 }] },
    ],
    boss: 'avare',
    letters: ['lettre_myriel', 'lettre_fantine'],
    civilians: [
      { id: 'montreuil_c1', name: L('Suzanne, vetraia', 'Suzanne, glassworker'), role: L('Operaia', 'Worker') },
      { id: 'montreuil_c2', name: L('Padre Babet', 'Father Babet'), role: L('Vecchio operaio', 'Old worker') },
      { id: 'montreuil_c3', name: L('Fantine', 'Fantine'), role: L('Madre', 'Mother') },
    ],
    introCutscene: 'intro_montreuil',
    bossCutscene: 'boss_montreuil',
    outroCutscene: 'outro_montreuil',
    reward: { eclats: 110, aube: 20 },
  },
  {
    id: 'montfermeil',
    number: 2,
    title: L('La foresta dei lupi d’ombra', 'The Forest of Shadow Wolves'),
    subtitle: L('Montfermeil, 1823', 'Montfermeil, 1823'),
    place: L('La locanda Thénardier', 'The Thénardier inn'),
    objective: L(
      'Attraversa la foresta e la locanda, salva Cosette e i bambini smarriti.',
      'Cross the forest and the inn, rescue Cosette and the lost children.',
    ),
    completeText: L(
      'Cosette dorme al riparo sotto il mantello di Valjean. Il bosco tace: stanotte qualcuno ha scelto di non avere paura.',
      'Cosette sleeps safe under Valjean’s cloak. The woods fall silent: tonight someone chose not to be afraid.',
    ),
    theme: 'montfermeil',
    palette: {
      sky: 0x101a1c,
      fog: 0x0e1518,
      ground: 0x2a3328,
      wall: 0x1c241e,
      accent: 0x7fae7a,
      light: 0xffd08a,
      ember: 0xffb35a,
    },
    mood: 'forest',
    waves: [
      { spawns: [{ variant: 'corbeau', count: 3 }, { variant: 'ombre', count: 2 }] },
      { spawns: [{ variant: 'sangsue', count: 3 }, { variant: 'spectre', count: 2 }] },
      { spawns: [{ variant: 'argousin', count: 2 }, { variant: 'corbeau', count: 2 }, { variant: 'ombre', count: 2 }] },
    ],
    boss: 'ogres',
    letters: ['lettre_thenardier', 'lettre_foret'],
    civilians: [
      { id: 'montfermeil_c1', name: L('Cosette', 'Cosette'), role: L('La bambina', 'The child') },
      { id: 'montfermeil_c2', name: L('Pierrot', 'Pierrot'), role: L('Bambino smarrito', 'Lost boy') },
      { id: 'montfermeil_c3', name: L('Mère Colombe', 'Mother Colombe'), role: L('Pellegrina', 'Pilgrim') },
    ],
    introCutscene: 'intro_montfermeil',
    bossCutscene: 'boss_montfermeil',
    outroCutscene: 'outro_montfermeil',
    reward: { eclats: 130, aube: 24 },
  },
  {
    id: 'paris',
    number: 3,
    title: L('Il caffè delle luci', 'The Café of Lights'),
    subtitle: L('Parigi, 5 giugno 1832', 'Paris, 5 June 1832'),
    place: L('Il quartiere Saint-Denis', 'The Saint-Denis quarter'),
    objective: L(
      'Raduna le luci per la barricata e strappa le strade ai servi della Legge fredda.',
      'Gather lights for the barricade and tear the streets from the servants of cold Law.',
    ),
    completeText: L(
      'Gavroche ride dal muro, Enjolras annuisce. Le finestre del quartiere si accendono una dopo l’altra come stelle caparbie.',
      'Gavroche laughs from the wall, Enjolras nods. The district’s windows light up one by one like stubborn stars.',
    ),
    theme: 'paris',
    palette: {
      sky: 0x181428,
      fog: 0x141020,
      ground: 0x3a3440,
      wall: 0x2a2432,
      accent: 0xb84a44,
      light: 0xffc27a,
      ember: 0xff9a5a,
    },
    mood: 'city',
    waves: [
      { spawns: [{ variant: 'ombre', count: 3 }, { variant: 'masque', count: 2 }] },
      { spawns: [{ variant: 'spectre', count: 2 }, { variant: 'corbeau', count: 3 }, { variant: 'masque', count: 2 }] },
      { spawns: [{ variant: 'argousin', count: 2 }, { variant: 'spectre', count: 2 }, { variant: 'masque', count: 2 }] },
    ],
    boss: 'masque',
    letters: ['lettre_abc', 'lettre_eponine'],
    civilians: [
      { id: 'paris_c1', name: L('Gavroche', 'Gavroche'), role: L('Il monello', 'The street kid') },
      { id: 'paris_c2', name: L('Éponine', 'Éponine'), role: L('La voce delle strade', 'Voice of the streets') },
      { id: 'paris_c3', name: L('Madame Hucheloup', 'Madame Hucheloup'), role: L('Ostessa dell’ABC', 'Owner of the ABC') },
    ],
    introCutscene: 'intro_paris',
    bossCutscene: 'boss_paris',
    outroCutscene: 'outro_paris',
    unlockHero: 'marius',
    reward: { eclats: 150, aube: 28 },
  },
  {
    id: 'barricade',
    number: 4,
    title: L('L’ultima notte della barricata', 'The Barricade’s Last Night'),
    subtitle: L('Parigi, 6 giugno 1832', 'Paris, 6 June 1832'),
    place: L('La barricata di rue de la Chanvrerie', 'The barricade on rue de la Chanvrerie'),
    objective: L(
      'Tieni la barricata, salva i feriti e affronta l’ombra di chi non sa perdonare.',
      'Hold the barricade, save the wounded and face the shadow of one who cannot forgive.',
    ),
    completeText: L(
      'La polvere si posa. Enjolras consegna la bandiera a Marius. Tra le macerie, una candela resta accesa.',
      'The dust settles. Enjolras hands the flag to Marius. Among the rubble, one candle stays lit.',
    ),
    theme: 'barricade',
    palette: {
      sky: 0x2a1620,
      fog: 0x1a0e14,
      ground: 0x3a2a2e,
      wall: 0x2a1c20,
      accent: 0xc0463c,
      light: 0xff9a5a,
      ember: 0xff7a3c,
    },
    mood: 'battle',
    waves: [
      { spawns: [{ variant: 'ombre', count: 4 }, { variant: 'spectre', count: 2 }] },
      { spawns: [{ variant: 'argousin', count: 2 }, { variant: 'masque', count: 2 }, { variant: 'corbeau', count: 2 }] },
      { spawns: [{ variant: 'sangsue', count: 3 }, { variant: 'argousin', count: 1 }, { variant: 'spectre', count: 2 }] },
    ],
    boss: 'loi',
    letters: ['lettre_gavroche', 'lettre_enjolras'],
    civilians: [
      { id: 'barricade_c1', name: L('Marius', 'Marius'), role: L('Il ferito', 'The wounded') },
      { id: 'barricade_c2', name: L('Combeferre', 'Combeferre'), role: L('Studente', 'Student') },
      { id: 'barricade_c3', name: L('Una bambina del vicolo', 'A child of the alley'), role: L('Civile', 'Civilian') },
    ],
    introCutscene: 'intro_barricade',
    bossCutscene: 'boss_barricade',
    outroCutscene: 'outro_barricade',
    unlockHero: 'enjolras',
    reward: { eclats: 180, aube: 32 },
  },
  {
    id: 'abime',
    number: 5,
    title: L('Il cuore dell’abisso', 'The Heart of the Abyss'),
    subtitle: L('Le fogne di Parigi, prima dell’alba', 'The sewers of Paris, before dawn'),
    place: L('Les Égouts', 'The sewers'),
    objective: L(
      'Porta Marius in salvo attraverso le tenebre e affronta il Re delle Ombre.',
      'Carry Marius to safety through the dark and face the King of Shadows.',
    ),
    completeText: L(
      'La luce del mattino entra dai cancelli. Valjean posa Marius tra le braccia di Cosette. Il filo d’oro non è mai stato così luminoso.',
      'Morning light pours through the grates. Valjean lays Marius in Cosette’s arms. The golden thread has never been brighter.',
    ),
    theme: 'fogne',
    palette: {
      sky: 0x0e1620,
      fog: 0x0a1018,
      ground: 0x252e36,
      wall: 0x1a2228,
      accent: 0x6fb3b8,
      light: 0x9fd7df,
      ember: 0x7fc8c0,
    },
    mood: 'abyss',
    waves: [
      { spawns: [{ variant: 'sangsue', count: 4 }, { variant: 'spectre', count: 2 }] },
      { spawns: [{ variant: 'argousin', count: 2 }, { variant: 'masque', count: 2 }, { variant: 'corbeau', count: 3 }] },
      {
        spawns: [
          { variant: 'ombre', count: 3 },
          { variant: 'spectre', count: 2 },
          { variant: 'argousin', count: 2 },
          { variant: 'masque', count: 2 },
        ],
      },
    ],
    boss: 'roi',
    letters: ['lettre_marius_father', 'lettre_cosette'],
    civilians: [
      { id: 'abime_c1', name: L('Marius', 'Marius'), role: L('Il ferito', 'The wounded') },
      { id: 'abime_c2', name: L('Un operaio del porto', 'A dock worker'), role: L('Civile', 'Civilian') },
      { id: 'abime_c3', name: L('Una lavandaia', 'A laundress'), role: L('Civile', 'Civilian') },
    ],
    introCutscene: 'intro_abime',
    bossCutscene: 'boss_abime',
    outroCutscene: 'outro_abime',
    reward: { eclats: 220, aube: 36 },
  },
];

export const CHAPTER_MAP: Record<ChapterId, ChapterDef> = Object.fromEntries(
  CHAPTERS.map((chapter) => [chapter.id, chapter]),
) as Record<ChapterId, ChapterDef>;

export const CHAPTER_IDS: ChapterId[] = CHAPTERS.map((chapter) => chapter.id);

export function nextChapterId(id: ChapterId): ChapterId | null {
  const index = CHAPTER_IDS.indexOf(id);
  return index >= 0 && index < CHAPTER_IDS.length - 1 ? CHAPTER_IDS[index + 1] : null;
}
