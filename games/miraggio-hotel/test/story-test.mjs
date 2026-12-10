import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SD = require('../js/story-data.js');
globalThis.window = { MIRAGGIO_STORY_DATA: SD };
const S = require('../js/story.js');

/* ---------- Stub API ---------- */
function makeStubApi() {
  const st = { coins: 0, xp: 0, aff: {}, acc: [], diary: [], toasts: [], fx: [], says: [] };
  let curRoom = 'atrio';
  let curTod = 'mattina';
  let curWeather = 'sun';
  let curSeason = 'estate';
  const visited = new Set(['atrio']);
  const solvedMysteries = new Set();
  const clues = [];

  return {
    _raw: st,
    setRoom(r) { curRoom = r; visited.add(r); },
    setTod(t) { curTod = t; },
    setWeather(w) { curWeather = w; },
    setSeason(s) { curSeason = s; },
    solveMystery(id) { solvedMysteries.add(id); },
    addClue(c) { clues.push(c); },

    state: () => st,
    save: () => {},
    toast: (m) => st.toasts.push(m),
    addCoins: (n) => { st.coins += n; },
    xp: (n) => { st.xp += n; },
    diary: (t) => st.diary.push(t),
    fx: (e) => st.fx.push(e),
    say: (b, t) => st.says.push([b, t]),
    room: () => curRoom,
    roomBots: () => ['lola', 'pino'],
    level: (b) => Math.floor((st.aff[b] || 0) / 2),
    addAffinity: (b, n) => { st.aff[b] = (st.aff[b] || 0) + n; },
    botName: (id) => ({ lola: 'Lola', pino: 'Pino', leo: 'Leo', guest2: 'Bibi', rigo: 'Rigo', max: 'Max', nina: 'Nina', guest1: 'Ugo', gigi: 'Gigi', stella: 'Stella', tino: 'Tino', sergio: 'Sergio' }[id] || id),
    botInfo: (id) => ({ name: id, role: 'Ospite', emoji: '💬' }),
    nick: () => 'Tester',
    timeOfDay: () => curTod,
    weather: () => curWeather,
    season: () => curSeason,
    enterRoom: (id) => { curRoom = id; visited.add(id); },
    grantAcc: (id) => st.acc.push(id),
    hasTrophy: () => false,
    isMysterySolved: (id) => solvedMysteries.has(id),
    mysteryClues: () => clues,
    achievementCount: () => 0,
    stat: () => 0,
    emotesUsed: () => ({}),
    visitedRooms: () => Array.from(visited),
    pets: () => [],
    playerLevel: () => 3,
    now: () => Date.now()
  };
}

function playThroughScene(botId, choiceIdx = 0) {
  let snap = S.talk(botId);
  let guard = 0;
  while (snap && !snap.wait && !snap.daily && !snap.post && guard++ < 50) {
    if (snap.choices && snap.choices.length) {
      snap = S.choose(Math.min(choiceIdx, snap.choices.length - 1));
    } else {
      snap = S.advance();
    }
  }
}

/* ---------- 1. Validate ---------- */
{
  const api = makeStubApi();
  S.attach(api);
  assert.equal(S.isReady(), true, 'Story engine should be ready');
  const v = S.validate();
  assert.equal(v.ok, true, 'validate() failed: ' + v.errors.join('; '));
  console.log('✓ validate() passed');
}

/* ---------- 2. chatReply (~60 sentences, accents, no false substrings) ---------- */
{
  const api = makeStubApi();
  S.attach(api);

  const sentences = [
    'Ciao!', 'Buongiorno Lola', 'Come stai oggi?', 'Chi sei tu?', 'Cos è il Miraggio?',
    'Dove sono le chiavi?', 'Apriamo la valigia', 'Ho trovato un mistero', 'Ho tanta fame',
    'Vorrei bere un caffè', 'Giochiamo a un minigioco', 'Mettiamo un po di musica',
    'Vado in piscina', 'Che bello il giardino', 'Guarda le stelle stanotte',
    'Ho sonno vado a dormire', 'Grazie mille', 'Sei un grande amico', 'Aiuto cosa devo fare',
    'Che tempo fa fuori', 'Dimmi un segreto', 'Adoro lo stile neon', 'Quanti ingranaggi a vapore',
    'Come guadagno monete', 'Ho adottato un animale', 'Che spettacolo di teatro',
    'Facciamo una foto ricordo', 'C è un fantasma qui?', 'Haha che battuta',
    'Ti voglio bene', 'Voglio tornare a casa', 'Che buona questa oliva', 'A dopo ciao ciao',
    'Ehi Pino', 'Salve', 'Tutto bene?', 'Come ti chiami?', 'Questo albergo è strano',
    'Otto chiavi servono?', 'Il trolley è chiuso', 'Chi è il Professore?', 'Ho voglia di pasta',
    'Prendo uno spritz al bar', 'Qual è il tuo record?', 'Voglio ballare in discoteca',
    'Faccio un tuffo', 'Come sta Mario?', 'Saliamo in terrazza', 'Faccio un pisolino',
    'Ti ringrazio tanto', 'Un po di affetto', 'Sono perso', 'Piove molto oggi',
    'Nel sotterraneo fa buio', 'Dati cyber', 'Macchina a vapore', 'Compro al negozio',
    'Un gabbiano sul tetto', 'Vado sul palco', 'Un selfie insieme'
  ];
  assert.ok(sentences.length >= 60, 'Expected >= 60 test sentences');
  for (const s of sentences) {
    const r = S.chatReply(s, 'lola');
    assert.ok(typeof r === 'string' && r.length > 0, `chatReply returned empty for "${s}"`);
  }

  // Accent-insensitive check
  const caffeReply = S.chatReply('Vorrei un caffè', 'gigi');
  assert.ok(caffeReply.includes('Spritzettino') || caffeReply.includes('Bar'), 'Accent-insensitive caffè failed');

  // Empty text or no bot -> null
  assert.equal(S.chatReply('   ', 'lola'), null);
  assert.equal(S.chatReply('ciao', null), null);

  // Word-boundary: false substring hits must fall back, NOT trigger intent
  const falseSubstrings = [
    ['barca a vela', 'gigi', 'bancone del Bar'],
    ['casetta piccola', 'sergio', 'piatto'],
    ['stellare davvero', 'stella', 'telescopio'],
    ['giocatore forte', 'leo', 'Memoria']
  ];
  for (const [text, bot, forbiddenSnippet] of falseSubstrings) {
    const rep = S.chatReply(text, bot);
    assert.ok(!rep.includes(forbiddenSnippet), `False substring hit for "${text}" -> "${rep}"`);
  }
  console.log(`✓ chatReply passed (${sentences.length} sentences + word-boundary + accents)`);
}

/* ---------- 3. ambientLine & banter non-repetition ---------- */
{
  const api = makeStubApi();
  S.attach(api);

  const amb = [];
  for (let i = 0; i < 6; i++) amb.push(S.ambientLine('lola'));
  assert.ok(amb.every(Boolean));
  assert.notEqual(amb[0], amb[1], 'ambientLine should not immediately repeat');
  assert.notEqual(amb[1], amb[2], 'ambientLine should not immediately repeat');

  const ban1 = S.banter('atrio', ['lola', 'pino']);
  assert.ok(Array.isArray(ban1) && ban1.length >= 2, 'banter should return lines for lola+pino in atrio');

  // Multi-candidate banter non-repetition
  const multiRoomBots = ['lola', 'pino', 'sergio', 'gigi', 'nina', 'stella', 'tino', 'leo', 'max', 'guest2', 'rigo'];
  const seenBanters = new Set();
  for (let i = 0; i < 6; i++) {
    const b = S.banter(null, multiRoomBots);
    assert.ok(b && b.length >= 2);
    seenBanters.add(JSON.stringify(b));
  }
  assert.ok(seenBanters.size >= 3, 'banter should rotate across pairs without immediate repeats');
  console.log('✓ ambientLine & banter non-repetition passed');
}

/* ---------- 4. Full Playthrough reaching all 3 endings ---------- */
function runFullPlaythrough(endingChoiceIndex, expectedEnding) {
  const api = makeStubApi();
  S.attach(api);
  S.reset();

  // Cap 1: intro + 3 rooms + pino + lola
  playThroughScene('lola'); // c1_intro
  S.onEvent('enterRoom', { room: 'sala_giochi' });
  S.onEvent('enterRoom', { room: 'piscina' });
  S.onEvent('enterRoom', { room: 'giardino' });
  playThroughScene('pino'); // c1_pino
  playThroughScene('lola'); // c1_lola
  assert.equal(S.chapterInfo().chapter, 2, 'Should advance to Cap 2');

  // Cap 2: intro + leo + minigame + dance near guest2 + guest2 + leo2
  playThroughScene('leo'); // c2_intro
  playThroughScene('leo'); // c2_leo
  S.onEvent('minigame', { id: 'memoria' });
  S.onEvent('emote', { id: 'dance', near: 'guest2' });
  playThroughScene('guest2'); // c2_bibi
  playThroughScene('leo'); // c2_leo2
  assert.equal(S.chapterInfo().chapter, 3, 'Should advance to Cap 3');

  // Cap 3: intro + dive near rigo + rigo + guest1 + nina
  playThroughScene('rigo'); // c3_intro
  S.onEvent('emote', { id: 'dive', near: 'rigo' });
  playThroughScene('rigo'); // c3_rigo
  playThroughScene('guest1'); // c3_ugo
  playThroughScene('nina'); // c3_nina
  assert.equal(S.chapterInfo().chapter, 4, 'Should advance to Cap 4');

  // Cap 4: intro + gigi + nina + gabbiano + tino + sergio
  playThroughScene('sergio'); // c4_intro
  playThroughScene('gigi'); // c4_gigi
  playThroughScene('nina'); // c4_nina
  S.onEvent('minigame', { id: 'gabbiano' });
  playThroughScene('tino'); // c4_tino
  playThroughScene('sergio'); // c4_sergio
  assert.equal(S.chapterInfo().chapter, 5, 'Should advance to Cap 5');

  // Cap 5: intro + notte in terrazza + stella + wave near stella + tino + stella2
  playThroughScene('stella'); // c5_intro
  api.setRoom('terrazza');
  api.setTod('notte');
  S.onEvent('enterRoom', { room: 'terrazza' });
  playThroughScene('stella'); // c5_stella
  S.onEvent('emote', { id: 'wave', near: 'stella' });
  playThroughScene('tino'); // c5_tino
  playThroughScene('stella'); // c5_stella2
  assert.equal(S.chapterInfo().chapter, 6, 'Should advance to Cap 6');

  // Cap 6: intro + lola + 3 clues + 1 mystery + pino
  playThroughScene('lola'); // c6_intro
  playThroughScene('lola'); // c6_lola
  S.onEvent('clue'); S.onEvent('clue'); S.onEvent('clue');
  api.solveMystery('mystery_1');
  S.onEvent('mystery', { id: 'mystery_1' });
  playThroughScene('pino'); // c6_pino
  assert.equal(S.chapterInfo().chapter, 7, 'Should advance to Cap 7');

  // Cap 7: intro + max + 3 dances + 3 stories + lola
  playThroughScene('max'); // c7_intro
  playThroughScene('max'); // c7_max
  S.onEvent('emote', { id: 'dance' });
  S.onEvent('emote', { id: 'dance' });
  S.onEvent('emote', { id: 'dance' });
  playThroughScene('stella'); // c7_s_stella
  playThroughScene('gigi'); // c7_s_gigi
  playThroughScene('sergio'); // c7_s_sergio
  playThroughScene('lola'); // c7_lola
  assert.equal(S.chapterInfo().chapter, 8, 'Should advance to Cap 8');

  // Cap 8: intro + 4 wishes + lola ending choice
  playThroughScene('lola'); // c8_intro
  playThroughScene('pino'); // c8_w_pino
  playThroughScene('leo'); // c8_w_leo
  playThroughScene('rigo'); // c8_w_rigo
  playThroughScene('nina'); // c8_w_nina
  playThroughScene('lola', endingChoiceIndex); // c8_lola -> epilogue

  const info = S.chapterInfo();
  assert.equal(info.done, true, 'Story should be completed');
  assert.equal(info.ending, expectedEnding, `Expected ending ${expectedEnding}`);
  assert.ok(S.chip().includes(SD.endings[expectedEnding].title), 'chip() should show ending title');

  const qStub = { innerHTML: '' };
  S.renderQuestLog(qStub);
  assert.ok(qStub.innerHTML.includes(SD.endings[expectedEnding].title), 'renderQuestLog should render ending');
}

runFullPlaythrough(0, 'stay');
runFullPlaythrough(1, 'leave');
runFullPlaythrough(2, 'open');
console.log('✓ Full playthroughs passed for all 3 endings (stay, leave, open)');
