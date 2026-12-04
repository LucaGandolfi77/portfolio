export type ArcanaType = 'major' | 'minor';
export type SuitType = 'wands' | 'cups' | 'swords' | 'pentacles' | null;
export type ElementType = 'fire' | 'water' | 'air' | 'earth' | 'aether';

export interface TarotCardData {
  id: string;
  name: string;
  arcana: ArcanaType;
  suit: SuitType;
  rank: string;
  roman: string;
  element: ElementType;
  glyph: string;
  yesNo: 'yes' | 'no' | 'maybe';
  uprightMeaning: string;
  reversedMeaning: string;
  keywords: string[];
}

export interface DeckTheme {
  id: string;
  name: string;
  description: string;
  cost: number;
  cardBack: string;
  cardFront: string;
  frameColor: string;
  accentColor: string;
  textColor: string;
  edgeColor: string;
}

export interface SpreadPosition {
  key: string;
  label: string;
  x: number; // -1..1 3D altar space
  z: number; // -1..1 3D altar space
  rotY?: number;
}

export interface SpreadDef {
  id: string;
  name: string;
  description: string;
  cardCount: number;
  cost: number;
  positions: SpreadPosition[];
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  coinsReward: number;
  xpReward: number;
}

export const DECKS: DeckTheme[] = [
  {
    id: 'rws',
    name: 'Rider-Waite-Smith',
    description: 'Classic 1910 mystic tarot in royal indigo parchment & antique gold.',
    cost: 0,
    cardBack: '#311b52',
    cardFront: '#f6eedc',
    frameColor: '#d4a843',
    accentColor: '#7c3aed',
    textColor: '#1f1333',
    edgeColor: '#e5be5c',
  },
  {
    id: 'marseille',
    name: 'Marseille Heritage',
    description: 'Warm 18th-century woodblock parchment with terracotta & burnished brass.',
    cost: 120,
    cardBack: '#6b2f12',
    cardFront: '#f5e6c8',
    frameColor: '#c9933b',
    accentColor: '#b45309',
    textColor: '#2d1606',
    edgeColor: '#d4a04a',
  },
  {
    id: 'shadow',
    name: 'Shadow Arcana',
    description: 'Esoteric obsidian obsidian-violet deck inlaid with lunar silver.',
    cost: 180,
    cardBack: '#120821',
    cardFront: '#1a102b',
    frameColor: '#c084fc',
    accentColor: '#a855f7',
    textColor: '#f3e8ff',
    edgeColor: '#d8b4fe',
  },
  {
    id: 'celestial',
    name: 'Celestial Astrolabe',
    description: 'Midnight astral sapphire illuminated with stardust & pale gold.',
    cost: 240,
    cardBack: '#0c1b3a',
    cardFront: '#101d3b',
    frameColor: '#38bdf8',
    accentColor: '#fbbf24',
    textColor: '#e0f2fe',
    edgeColor: '#7dd3fc',
  },
  {
    id: 'bloodmoon',
    name: 'Blood Moon Velvet',
    description: 'Crimson eclipse velvet with gilded solar-flare filigree.',
    cost: 300,
    cardBack: '#450a18',
    cardFront: '#220912',
    frameColor: '#fb7185',
    accentColor: '#f59e0b',
    textColor: '#ffe4e6',
    edgeColor: '#fda4af',
  },
];

export const SPREADS: SpreadDef[] = [
  {
    id: 'single',
    name: 'Single Card',
    description: 'A focused one-card draw for immediate clarity and daily intuition.',
    cardCount: 1,
    cost: 0,
    positions: [{ key: 'single', label: 'The Oracle', x: 0, z: 0 }],
  },
  {
    id: 'three-card',
    name: 'Past / Present / Future',
    description: 'Three-card timeline illuminating roots, current energy, and trajectory.',
    cardCount: 3,
    cost: 0,
    positions: [
      { key: 'past', label: 'Past', x: -1.1, z: 0 },
      { key: 'present', label: 'Present', x: 0, z: -0.15 },
      { key: 'future', label: 'Future', x: 1.1, z: 0 },
    ],
  },
  {
    id: 'yes-no',
    name: 'Yes / No Oracle',
    description: 'Direct answer distilled from the card polarity and orientation.',
    cardCount: 1,
    cost: 60,
    positions: [{ key: 'answer', label: 'The Answer', x: 0, z: 0 }],
  },
  {
    id: 'love',
    name: 'Love & Connection',
    description: 'Five-card mirror revealing you, your partner, strengths, and destiny.',
    cardCount: 5,
    cost: 100,
    positions: [
      { key: 'you', label: 'You', x: -1.1, z: -0.6 },
      { key: 'partner', label: 'Partner', x: 1.1, z: -0.6 },
      { key: 'strengths', label: 'Strengths', x: -0.6, z: 0.2 },
      { key: 'challenges', label: 'Challenges', x: 0.6, z: 0.2 },
      { key: 'outcome', label: 'Outcome', x: 0, z: 0.95 },
    ],
  },
  {
    id: 'horseshoe',
    name: 'Horseshoe Arc',
    description: 'Seven-card mystic arc uncovering hidden influences and outcome.',
    cardCount: 7,
    cost: 140,
    positions: [
      { key: 'past', label: 'Past', x: -1.5, z: 0.6 },
      { key: 'present', label: 'Present', x: -1.2, z: -0.2 },
      { key: 'hidden', label: 'Hidden', x: -0.65, z: -0.85 },
      { key: 'obstacles', label: 'Obstacles', x: 0, z: -1.05 },
      { key: 'external', label: 'External', x: 0.65, z: -0.85 },
      { key: 'hopes', label: 'Hopes & Fears', x: 1.2, z: -0.2 },
      { key: 'outcome', label: 'Outcome', x: 1.5, z: 0.6 },
    ],
  },
  {
    id: 'celtic-cross',
    name: 'Celtic Cross',
    description: 'The legendary ten-card sanctuary spread for profound insight.',
    cardCount: 10,
    cost: 180,
    positions: [
      { key: 'center', label: 'Present', x: -0.55, z: 0 },
      { key: 'crossing', label: 'Challenge', x: -0.55, z: 0.05, rotY: Math.PI / 2 },
      { key: 'below', label: 'Foundation', x: -0.55, z: 0.95 },
      { key: 'behind', label: 'Past', x: -1.45, z: 0 },
      { key: 'above', label: 'Crown / Goal', x: -0.55, z: -0.95 },
      { key: 'ahead', label: 'Near Future', x: 0.35, z: 0 },
      { key: 'self', label: 'Self', x: 1.35, z: 1.05 },
      { key: 'environment', label: 'Environment', x: 1.35, z: 0.35 },
      { key: 'hopes', label: 'Hopes & Fears', x: 1.35, z: -0.35 },
      { key: 'outcome', label: 'Outcome', x: 1.35, z: -1.05 },
    ],
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-reading', name: 'First Steps', description: 'Complete your first reading', coinsReward: 30, xpReward: 25 },
  { id: 'ten-readings', name: 'Seeker', description: 'Complete 10 readings', coinsReward: 60, xpReward: 60 },
  { id: 'fifty-readings', name: 'Oracle', description: 'Complete 50 readings', coinsReward: 150, xpReward: 180 },
  { id: 'streak-3', name: 'Three-Day Journey', description: 'Reach a 3-day daily streak', coinsReward: 30, xpReward: 25 },
  { id: 'streak-7', name: 'Aligned Week', description: 'Reach a 7-day daily streak', coinsReward: 70, xpReward: 60 },
  { id: 'streak-30', name: 'Moon Cycle', description: 'Reach a 30-day daily streak', coinsReward: 200, xpReward: 200 },
  { id: 'first-celtic', name: 'Deep Dive', description: 'Complete a Celtic Cross reading', coinsReward: 60, xpReward: 50 },
  { id: 'first-unlock', name: 'Collector', description: 'Unlock an item in the Astral Shop', coinsReward: 25, xpReward: 30 },
  { id: 'major-collector', name: 'Arcane Master', description: 'Draw all 22 Major Arcana at least once', coinsReward: 150, xpReward: 120 },
  { id: 'fortune-explorer', name: 'Fortune Seeker', description: 'Consult 5 Oracle tools', coinsReward: 50, xpReward: 50 },
];

const ROMANS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

const MAJOR_SPECS: Array<{
  name: string;
  element: ElementType;
  glyph: string;
  yesNo: 'yes' | 'no' | 'maybe';
  upright: string;
  reversed: string;
  keywords: string[];
}> = [
  { name: 'The Fool', element: 'air', glyph: '☀', yesNo: 'yes', upright: 'New beginnings, innocence, spontaneity, free spirit. The Fool represents a fresh start and a leap of faith into the unknown. Trust the journey ahead.', reversed: 'Recklessness, risk-taking, naivety. Take time to weigh consequences before leaping.', keywords: ['beginnings', 'innocence', 'adventure', 'trust'] },
  { name: 'The Magician', element: 'air', glyph: '∞', yesNo: 'yes', upright: 'Willpower, skill, confidence, manifestation. You hold every instrument needed to bring your vision to life.', reversed: 'Trickery, untapped potential, scattered energy. Focus your craft with honesty.', keywords: ['willpower', 'skill', 'manifestation', 'creation'] },
  { name: 'The High Priestess', element: 'water', glyph: '☽', yesNo: 'maybe', upright: 'Intuition, mystery, inner knowledge, the subconscious. Wisdom lies in quiet listening.', reversed: 'Secrets, withdrawal, ignoring intuition. Pause and tune back into your inner voice.', keywords: ['intuition', 'mystery', 'wisdom', 'inner voice'] },
  { name: 'The Empress', element: 'earth', glyph: '♀', yesNo: 'yes', upright: 'Abundance, nature, creativity, nurturing. Allow beauty and fertile creation to bloom around you.', reversed: 'Creative block, neglect, over-dependence. Reconnect with rest and nature.', keywords: ['abundance', 'creativity', 'nature', 'nurturing'] },
  { name: 'The Emperor', element: 'fire', glyph: '♔', yesNo: 'yes', upright: 'Authority, structure, stability, protection. Solid foundations and disciplined leadership prevail.', reversed: 'Rigidity, overcontrol, stubbornness. True strength requires flexibility.', keywords: ['authority', 'structure', 'stability', 'leadership'] },
  { name: 'The Hierophant', element: 'earth', glyph: '☥', yesNo: 'maybe', upright: 'Tradition, spiritual guidance, mentorship, shared wisdom. Seek counsel from proven paths.', reversed: 'Unorthodoxy, personal truth, questioning conventions. Forge your own code.', keywords: ['tradition', 'guidance', 'wisdom', 'mentorship'] },
  { name: 'The Lovers', element: 'air', glyph: '♥', yesNo: 'yes', upright: 'Love, harmony, alignment, meaningful choice. Follow your heart and honor your deepest values.', reversed: 'Imbalance, misalignment, indecision. Honest communication restores equilibrium.', keywords: ['love', 'harmony', 'choices', 'alignment'] },
  { name: 'The Chariot', element: 'water', glyph: '❖', yesNo: 'yes', upright: 'Determination, willpower, victory, momentum. Triumph arrives through focused self-discipline.', reversed: 'Loss of direction, scattered force. Reclaim the reins and center your aim.', keywords: ['victory', 'willpower', 'momentum', 'ambition'] },
  { name: 'Strength', element: 'fire', glyph: '♌', yesNo: 'yes', upright: 'Courage, inner strength, compassion, quiet resilience. Gentle mastery outlasts brute force.', reversed: 'Self-doubt, fatigue, insecurity. Remember the quiet courage already inside you.', keywords: ['courage', 'compassion', 'resilience', 'patience'] },
  { name: 'The Hermit', element: 'earth', glyph: '✶', yesNo: 'maybe', upright: 'Solitude, introspection, lantern of truth. Stepping back reveals clarity invisible in the noise.', reversed: 'Isolation, withdrawal. Honor reflection without closing your door to connection.', keywords: ['solitude', 'introspection', 'clarity', 'guidance'] },
  { name: 'Wheel of Fortune', element: 'fire', glyph: '☸', yesNo: 'yes', upright: 'Turning point, destiny, cycles, fortunate shift. The wheel turns toward fresh opportunity.', reversed: 'Resistance to change, temporary delay. Surrender control and ride the cycle.', keywords: ['change', 'cycles', 'fate', 'turning point'] },
  { name: 'Justice', element: 'air', glyph: '⚖', yesNo: 'maybe', upright: 'Truth, fairness, accountability, cause and effect. Act with integrity and balance will answer.', reversed: 'Imbalance, avoided truth. Examine every side honestly before deciding.', keywords: ['truth', 'fairness', 'balance', 'integrity'] },
  { name: 'The Hanged Man', element: 'water', glyph: '☤', yesNo: 'maybe', upright: 'Surrender, new perspective, sacred pause. Seeing the world inverted unlocks the hidden door.', reversed: 'Stalling, clinging to old views. Let go to regain movement.', keywords: ['perspective', 'pause', 'surrender', 'release'] },
  { name: 'Death', element: 'water', glyph: '☾', yesNo: 'no', upright: 'Transformation, endings, rebirth. One chapter closes completely so luminous growth can begin.', reversed: 'Clinging to the past, fear of transition. Release what has already run its course.', keywords: ['transformation', 'rebirth', 'endings', 'transition'] },
  { name: 'Temperance', element: 'fire', glyph: '△', yesNo: 'yes', upright: 'Harmony, alchemy, patience, moderation. Blend opposing elements into serene equilibrium.', reversed: 'Extremes, restlessness, excess. Return to the middle path.', keywords: ['balance', 'alchemy', 'patience', 'harmony'] },
  { name: 'The Devil', element: 'earth', glyph: '⛧', yesNo: 'no', upright: 'Attachment, shadow self, temptation, illusion of chains. Notice where you gave away your freedom.', reversed: 'Liberation, breaking free, awakening. You hold the key to dissolve old bindings.', keywords: ['shadow', 'attachment', 'awareness', 'liberation'] },
  { name: 'The Tower', element: 'fire', glyph: '⚡', yesNo: 'no', upright: 'Sudden revelation, upheaval, lightning clearing false walls. Truth clears ground for something real.', reversed: 'Delayed change, resisting necessary disruption. Face the truth calmly.', keywords: ['revelation', 'upheaval', 'awakening', 'truth'] },
  { name: 'The Star', element: 'air', glyph: '★', yesNo: 'yes', upright: 'Hope, inspiration, serenity, celestial healing. A luminous beacon guides you after the storm.', reversed: 'Discouragement, temporary disconnection. Rekindle quiet faith in your direction.', keywords: ['hope', 'healing', 'inspiration', 'serenity'] },
  { name: 'The Moon', element: 'water', glyph: '☾', yesNo: 'maybe', upright: 'Dreams, intuition, mist, hidden depths. Walk by moonlight and trust subtle perception.', reversed: 'Lifting fog, release of anxiety, emerging clarity. Hidden truths come into focus.', keywords: ['dreams', 'intuition', 'mystery', 'clarity'] },
  { name: 'The Sun', element: 'fire', glyph: '☀', yesNo: 'yes', upright: 'Radiant joy, vitality, triumph, warmth. Step into clarity and celebrate your light.', reversed: 'Passing cloud, dimmed confidence. Warmth returns the moment you stop over-doubting.', keywords: ['joy', 'success', 'vitality', 'clarity'] },
  { name: 'Judgement', element: 'fire', glyph: '✦', yesNo: 'yes', upright: 'Awakening, inner calling, absolution, rebirth. Rise to answer the summons of your highest self.', reversed: 'Self-criticism, hesitation. Forgive the past and step forward.', keywords: ['awakening', 'calling', 'rebirth', 'absolution'] },
  { name: 'The World', element: 'earth', glyph: '◎', yesNo: 'yes', upright: 'Completion, wholeness, fulfillment, cosmic integration. A grand cycle culminates in triumph.', reversed: 'Unfinished thread, near-completion. Tie the final knot before beginning anew.', keywords: ['completion', 'wholeness', 'fulfillment', 'triumph'] },
];

const SUIT_META: Record<
  Exclude<SuitType, null>,
  { element: ElementType; glyph: string; theme: string; up: string; rev: string }
> = {
  wands: { element: 'fire', glyph: '🜂', theme: 'Passion, creative fire, bold action', up: 'Creative drive and courage propel you forward.', rev: 'Creative energy feels stalled or scattered.' },
  cups: { element: 'water', glyph: '🜄', theme: 'Emotion, intuition, heart connection', up: 'Matters of the heart and deep empathy lead the way.', rev: 'Emotional boundaries or unspoken feelings need gentle care.' },
  swords: { element: 'air', glyph: '🜁', theme: 'Intellect, truth, decisive clarity', up: 'Sharp perception cuts through uncertainty.', rev: 'Overthinking or tense words cloud the issue.' },
  pentacles: { element: 'earth', glyph: '🜃', theme: 'Craft, prosperity, grounded reality', up: 'Steady effort builds tangible, lasting rewards.', rev: 'Practical foundations or resources ask for patience.' },
};

const RANKS: Array<{
  rank: string;
  roman: string;
  yesNo: 'yes' | 'no' | 'maybe';
  up: string;
  rev: string;
  kw: string[];
}> = [
  { rank: 'Ace', roman: 'I', yesNo: 'yes', up: 'A pure seed of potential and fresh opportunity.', rev: 'A delayed spark waiting for the right timing.', kw: ['seed', 'potential', 'opening'] },
  { rank: 'Two', roman: 'II', yesNo: 'maybe', up: 'Partnership, balance, and deliberate choice.', rev: 'Tug-of-war or hesitation between paths.', kw: ['balance', 'choice', 'duality'] },
  { rank: 'Three', roman: 'III', yesNo: 'yes', up: 'Expansion, collaboration, and visible growth.', rev: 'Friction in alignment; refine the plan.', kw: ['growth', 'teamwork', 'expansion'] },
  { rank: 'Four', roman: 'IV', yesNo: 'yes', up: 'Stability, sanctuary, and restful consolidation.', rev: 'Restlessness or holding too tightly.', kw: ['stability', 'foundation', 'rest'] },
  { rank: 'Five', roman: 'V', yesNo: 'no', up: 'Challenge, friction, and a test of resilience.', rev: 'Reconciliation and turning past a struggle.', kw: ['challenge', 'resilience', 'test'] },
  { rank: 'Six', roman: 'VI', yesNo: 'yes', up: 'Harmony, reciprocity, and well-earned progress.', rev: 'Uneven exchange; restore generosity.', kw: ['harmony', 'progress', 'recognition'] },
  { rank: 'Seven', roman: 'VII', yesNo: 'maybe', up: 'Perseverance, reflection, and standing your ground.', rev: 'Reassess strategy before pushing further.', kw: ['perseverance', 'vision', 'stance'] },
  { rank: 'Eight', roman: 'VIII', yesNo: 'yes', up: 'Swift momentum, mastery, and dedicated craft.', rev: 'Temporary slowdown asking for patience.', kw: ['momentum', 'craft', 'speed'] },
  { rank: 'Nine', roman: 'IX', yesNo: 'yes', up: 'Deep fulfillment, wisdom, and nearing culmination.', rev: 'Lingering doubt on the doorstep of success.', kw: ['fulfillment', 'wisdom', 'maturity'] },
  { rank: 'Ten', roman: 'X', yesNo: 'yes', up: 'Culmination, legacy, and completion of a cycle.', rev: 'Laying down an old burden to travel lighter.', kw: ['completion', 'legacy', 'culmination'] },
  { rank: 'Page', roman: 'P', yesNo: 'yes', up: 'Curiosity, fresh news, and eager exploration.', rev: 'Unfocused curiosity; commit to one spark.', kw: ['messenger', 'curiosity', 'spark'] },
  { rank: 'Knight', roman: 'Kn', yesNo: 'yes', up: 'Bold pursuit, adventure, and decisive motion.', rev: 'Haste or burnout; pace your charge.', kw: ['pursuit', 'adventure', 'drive'] },
  { rank: 'Queen', roman: 'Q', yesNo: 'yes', up: 'Intuitive mastery, warmth, and inner sovereignty.', rev: 'Turn your nurturing inward first.', kw: ['mastery', 'intuition', 'grace'] },
  { rank: 'King', roman: 'K', yesNo: 'yes', up: 'Command, wisdom, and steady leadership.', rev: 'Avoid rigidity; lead with empathy.', kw: ['leadership', 'command', 'authority'] },
];

export const TAROT_CARDS: TarotCardData[] = (() => {
  const list: TarotCardData[] = [];
  MAJOR_SPECS.forEach((m, i) => {
    list.push({
      id: `major-${String(i).padStart(2, '0')}`,
      name: m.name,
      arcana: 'major',
      suit: null,
      rank: String(i),
      roman: ROMANS[i],
      element: m.element,
      glyph: m.glyph,
      yesNo: m.yesNo,
      uprightMeaning: m.upright,
      reversedMeaning: m.reversed,
      keywords: m.keywords,
    });
  });

  (['wands', 'cups', 'swords', 'pentacles'] as const).forEach((suit) => {
    const sm = SUIT_META[suit];
    const suitCap = suit.charAt(0).toUpperCase() + suit.slice(1);
    RANKS.forEach((r) => {
      list.push({
        id: `${suit}-${r.rank.toLowerCase()}`,
        name: `${r.rank} of ${suitCap}`,
        arcana: 'minor',
        suit,
        rank: r.rank,
        roman: r.roman,
        element: sm.element,
        glyph: sm.glyph,
        yesNo: r.yesNo,
        uprightMeaning: `${sm.theme}. ${sm.up} ${r.up}`,
        reversedMeaning: `${sm.theme}. ${sm.rev} ${r.rev}`,
        keywords: [...r.kw, suit],
      });
    });
  });
  return list;
})();
