/**
 * story.js — "Il Cuore dell'Orto": campagna narrativa di Orto Magico (puro).
 *
 * Sei capitoli intrecciano spiriti, stagioni e serra. Ogni capitolo chiede
 * piccoli gesti concreti (piantare, annaffiare, raccogliere) e si chiude con
 * una scelta che lascia un "dono" permanente nel motore di gioco.
 */

export const STORY_TITLE = 'Il Cuore dell’Orto';

export const CHAPTERS = [
  {
    id: 'voce',
    numeral: 'I',
    title: 'La Voce nel Seme',
    spirit: 'fata',
    emoji: '🧚',
    art: 'assets/generated/spirits/fata.webp',
    text: [
      'La prima notte di primavera l’orto sussurra il tuo nome.',
      'Tra le zolle si accende una luce verde: è Lilla, la Fata del Giardino. «Il Cuore dell’Orto si è addormentato» dice. «Ogni seme che pianti è un battito che torna.»',
      '«Non ti chiedo molto. Solo di credere ancora nei germogli.»'
    ],
    objectives: [
      { stat: 'totalPlanted', goal: 3, label: 'Pianta 3 semi' },
      { stat: 'totalHarvests', goal: 3, label: 'Raccogli 3 piante' }
    ],
    reward: { coins: 120, gems: 2 },
    choices: [
      {
        id: 'dew',
        label: 'Accetta la rugiada',
        desc: 'Le piante crescono per sempre un po’ più in fretta.',
        blessing: 'Rugiada di Lilla',
        effect: { growth: 0.08 }
      },
      {
        id: 'ember',
        label: 'Chiedi una scintilla',
        desc: 'Monete e gemme da spendere subito nell’orto.',
        blessing: 'Scintilla del Cuore',
        effect: { coins: 0.12 }
      }
    ]
  },
  {
    id: 'radici',
    numeral: 'II',
    title: 'Il Sentiero delle Radici',
    spirit: 'gnomo',
    emoji: '🧙',
    art: 'assets/generated/spirits/gnomo.webp',
    text: [
      'Sotto le zolle vive Bruno, il Gnomo. Ha la barba piena di terra e le tasche piene di sementi.',
      '«L’acqua è memoria» borbotta. «Chi annaffia ricorda. Chi ricorda fa crescere.»',
      'Ti offre un patto: radici profonde che trattengono l’acqua, oppure una borsa di monete cadute dalla pioggia.'
    ],
    objectives: [
      { stat: 'totalHarvests', goal: 8, label: 'Raccogli 8 piante' },
      { stat: 'totalWatered', goal: 10, label: 'Annaffia 10 volte' },
      { stat: 'collectionKnown', goal: 3, label: 'Scopri 3 varietà' }
    ],
    reward: { coins: 220, gems: 3 },
    choices: [
      {
        id: 'roots',
        label: 'Radici profonde',
        desc: 'Le piante consumano meno acqua, per sempre.',
        blessing: 'Radici di Bruno',
        effect: { waterSave: 0.18 }
      },
      {
        id: 'pouch',
        label: 'La borsa dello Gnomo',
        desc: 'Un gruzzolo immediato di monete e gemme.',
        blessing: 'Borsa di Bruno',
        effect: { instant: { coins: 260, gems: 3 } }
      }
    ]
  },
  {
    id: 'veglia',
    numeral: 'III',
    title: 'La Veglia del Gufo',
    spirit: 'gufo',
    emoji: '🦉',
    art: 'assets/generated/spirits/gufo.webp',
    text: [
      'Al tramonto, tra i rami, due occhi d’oro si aprono. Miro il Gufo veglia sui raccolti.',
      '«Ho visto giardini nascere e seccare» dice. «Il tuo album botanico si riempie: i semi stanno diventando storie.»',
      '«Scegli: la vista che trova monete nell’ombra, o la piuma che fa volare la crescita.»'
    ],
    objectives: [
      { stat: 'totalHarvests', goal: 16, label: 'Raccogli 16 piante' },
      { stat: 'collectionKnown', goal: 6, label: 'Scopri 6 varietà' },
      { stat: 'spirits', goal: 1, label: 'Invita uno spirito nell’orto' }
    ],
    reward: { coins: 360, gems: 5 },
    choices: [
      {
        id: 'eye',
        label: 'L’Occhio del Gufo',
        desc: 'Ogni raccolto rende più monete.',
        blessing: 'Occhio di Miro',
        effect: { coins: 0.15 }
      },
      {
        id: 'feather',
        label: 'La Piuma d’Oro',
        desc: 'La crescita accelera ancora.',
        blessing: 'Piuma di Miro',
        effect: { growth: 0.1 }
      }
    ]
  },
  {
    id: 'serra',
    numeral: 'IV',
    title: 'Il Patto della Serra',
    spirit: 'fata',
    emoji: '🏡',
    art: 'assets/generated/spirits/serra.webp',
    text: [
      'Le notti si fanno più fredde e i semi comuni non bastano più.',
      'Lilla e Bruno intrecciano luce e radici: nasce la Serra, dove due nature possono amarsi in una pianta sola.',
      '«I mutanti sono fragili» avverte Lilla. «Ma nessun fiore è mai sbocciato senza un po’ di impossibile.»'
    ],
    objectives: [
      { stat: 'greenhouse', goal: 1, label: 'Costruisci la Serra' },
      { stat: 'mutantsPlanted', goal: 1, label: 'Pianta un seme mutante' },
      { stat: 'totalHarvests', goal: 26, label: 'Raccogli 26 piante' }
    ],
    reward: { coins: 520, gems: 8 },
    choices: [
      {
        id: 'graft',
        label: 'Innesto di luce',
        desc: 'I mutanti crescono molto più in fretta.',
        blessing: 'Innesto di Lilla',
        effect: { mutantGrowth: 0.3 }
      },
      {
        id: 'amber',
        label: 'Ambra del raccolto',
        desc: 'I frutti mutanti valgono più monete.',
        blessing: 'Ambra di Bruno',
        effect: { mutantCoins: 0.25 }
      }
    ]
  },
  {
    id: 'bruma',
    numeral: 'V',
    title: 'L’Ombra Bruma',
    spirit: 'bruma',
    emoji: '🌫️',
    art: 'assets/generated/spirits/bruma.webp',
    text: [
      'Una nebbia viola striscia tra i filari. È Bruma, l’ombra che si nutre di giardini dimenticati.',
      '«Non sei speciale» sussurra. «Ogni orto finisce.»',
      'Lilla stringe i pugni. «Allora scegli: combattere Bruma a viso aperto, o sigillarla fuori e proteggere ciò che cresce.»'
    ],
    objectives: [
      { stat: 'mutantsHarvested', goal: 3, label: 'Raccogli 3 frutti mutanti' },
      { stat: 'seasons', goal: 4, label: 'Raccogli in tutte le stagioni' },
      { stat: 'totalHarvests', goal: 40, label: 'Raccogli 40 piante' }
    ],
    reward: { coins: 800, gems: 12 },
    choices: [
      {
        id: 'brave',
        label: 'Affronta la Bruma',
        desc: 'Crescita +25%, ma la nebbia può spegnere un filare.',
        blessing: 'Sfida alla Bruma',
        effect: { bruma: 'brave', growth: 0.25 }
      },
      {
        id: 'seal',
        label: 'Sigilla la Bruma',
        desc: 'Nessuna nebbia nell’orto, e meno acqua consumata.',
        blessing: 'Sigillo di Lilla',
        effect: { bruma: 'sealed', waterSave: 0.15 }
      }
    ]
  },
  {
    id: 'cuore',
    numeral: 'VI',
    title: 'Il Cuore dell’Orto',
    spirit: 'cuore',
    emoji: '💚',
    art: 'assets/generated/spirits/cuore.webp',
    text: [
      'La notte più lunga, il Cuore si accende. Non è una gemma né una stella: è la somma di ogni seme che hai piantato e di ogni volta che sei tornato.',
      'Lilla, Bruno, Miro e il tuo orto vi guardano. Bruma si ritira, o forse è solo diventata un ricordo.',
      'Il giardino non è più un posto. È il gesto di chi torna, annaffia, aspetta. E il Cuore batte ancora.'
    ],
    objectives: [
      { stat: 'totalHarvests', goal: 60, label: 'Raccogli 60 piante' },
      { stat: 'collectionKnown', goal: 10, label: 'Scopri 10 varietà' },
      { stat: 'mutantsHarvested', goal: 5, label: 'Raccogli 5 frutti mutanti' }
    ],
    reward: { coins: 1500, gems: 25 },
    final: true,
    choices: [
      {
        id: 'heart',
        label: 'Tieni il Cuore acceso',
        desc: 'Fine della storia. L’orto resta tuo, per sempre.',
        blessing: 'Cuore dell’Orto',
        effect: { growth: 0.15, coins: 0.1 }
      }
    ]
  }
];

export const ALL_CHOICES = CHAPTERS.reduce((map, chapter) => {
  (chapter.choices || []).forEach((choice) => { map[choice.id] = { ...choice, chapter: chapter.id }; });
  return map;
}, {});

const BOOST_KEYS = ['growth', 'coins', 'waterSave', 'mutantGrowth', 'mutantCoins'];

export function defaultStory() {
  return {
    chapter: 0,
    completed: [],
    choices: {},
    blessings: [],
    bruma: null,
    readySeen: {},
    introSeen: false
  };
}

export function normalizeStory(story = {}) {
  const base = defaultStory();
  const safe = story && typeof story === 'object' ? story : {};
  return {
    ...base,
    ...safe,
    chapter: Math.max(0, Math.min(CHAPTERS.length, Number(safe.chapter) || 0)),
    completed: Array.isArray(safe.completed) ? safe.completed : [],
    choices: safe.choices && typeof safe.choices === 'object' ? safe.choices : {},
    blessings: Array.isArray(safe.blessings) ? safe.blessings : [],
    bruma: safe.bruma || null,
    readySeen: safe.readySeen && typeof safe.readySeen === 'object' ? safe.readySeen : {}
  };
}

export function storyStat(state = {}, key) {
  switch (key) {
    case 'collectionKnown': return Object.keys(state.collection || {}).length;
    case 'seasons': return new Set(state.seasonsHarvested || []).size;
    case 'greenhouse': return (state.upgrades || []).includes('greenhouse') ? 1 : 0;
    case 'spirits': return (state.spirits || []).length;
    default: return Number(state[key] || 0);
  }
}

export function chapterIndex(state = {}) {
  const story = normalizeStory(state.story);
  return Math.min(story.chapter, CHAPTERS.length - 1);
}

export function currentChapter(state = {}) {
  const story = normalizeStory(state.story);
  if (story.chapter >= CHAPTERS.length) return null;
  return CHAPTERS[story.chapter];
}

export function isStoryComplete(state = {}) {
  return (state.story?.completed || []).length >= CHAPTERS.length;
}

export function chapterProgress(state = {}, chapter = currentChapter(state)) {
  if (!chapter) return { chapter: null, objectives: [], ready: false, completed: true };
  const story = normalizeStory(state.story);
  const completed = story.completed.includes(chapter.id);
  const objectives = chapter.objectives.map((objective) => {
    const value = storyStat(state, objective.stat);
    return { ...objective, value, done: value >= objective.goal };
  });
  return {
    chapter,
    objectives,
    ready: !completed && objectives.every((objective) => objective.done),
    completed
  };
}

/** Somma i doni scelti nei capitoli già conclusi. */
export function storyBoosts(state = {}) {
  const boosts = BOOST_KEYS.reduce((acc, key) => { acc[key] = 0; return acc; }, {});
  const story = normalizeStory(state.story);
  story.blessings.forEach((id) => {
    const choice = ALL_CHOICES[id];
    if (!choice || !choice.effect) return;
    BOOST_KEYS.forEach((key) => {
      if (choice.effect[key]) boosts[key] += choice.effect[key];
    });
  });
  boosts.growth = Math.min(1.5, boosts.growth);
  boosts.coins = Math.min(1, boosts.coins);
  boosts.waterSave = Math.min(0.5, boosts.waterSave);
  return boosts;
}

/** Conclude il capitolo corrente. Muta `state`, ritorna il riepilogo o null. */
export function completeChapter(state, chapterId, choiceId) {
  const story = normalizeStory(state.story);
  const chapter = CHAPTERS.find((item) => item.id === chapterId);
  if (!chapter) return null;
  if (story.completed.includes(chapter.id)) return null;
  if (chapter.id !== CHAPTERS[story.chapter]?.id) return null;
  const progress = chapterProgress(state, chapter);
  if (!progress.ready) return null;
  const choice = (chapter.choices || []).find((item) => item.id === choiceId);
  if (!choice) return null;

  state.story = { ...story };
  state.story.completed = [...story.completed, chapter.id];
  state.story.choices = { ...story.choices, [chapter.id]: choice.id };
  state.story.blessings = [...story.blessings, choice.id];
  state.story.chapter = story.chapter + 1;
  state.story.readySeen = { ...story.readySeen, [chapter.id]: true };

  const effect = choice.effect || {};
  const instant = effect.instant || {};
  const reward = chapter.reward || {};
  const coins = (reward.coins || 0) + (instant.coins || 0);
  const gems = (reward.gems || 0) + (instant.gems || 0);
  state.coins += coins;
  state.gems += gems;
  if (coins) state.totalCoinsEarned = (state.totalCoinsEarned || 0) + coins;
  if (effect.bruma) state.story.bruma = effect.bruma;

  return { chapter, choice, reward: { coins, gems } };
}

/** Nebbia di Bruma: ogni tanto spegne un filare (solo se l'hai sfidata). */
export function maybeBlight(state = {}, rng = Math.random) {
  const story = normalizeStory(state.story);
  if (story.bruma !== 'brave') return null;
  const planted = (state.plots || []).filter((plot) => plot.seedId);
  if (!planted.length) return null;
  if (rng() > 0.012) return null;
  const plot = planted[Math.floor(rng() * planted.length)] || planted[0];
  const before = plot.progress || 0;
  plot.progress = before * 0.82;
  plot.water = Math.max(0, (plot.water || 0) - 25);
  return { type: 'blight', plotId: plot.id, lost: Math.round(before - plot.progress) };
}

export function storySummary(state = {}) {
  const story = normalizeStory(state.story);
  return {
    total: CHAPTERS.length,
    done: story.completed.length,
    chapter: Math.min(story.chapter, CHAPTERS.length - 1),
    complete: isStoryComplete(state),
    bruma: story.bruma
  };
}
