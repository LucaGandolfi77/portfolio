/* Arena Royale 2 — bilingual UI strings (EN / IT) */

import { getLang } from './store.js';

const DICT = {
  en: {
    back: 'Portfolio', home: 'Home', sound: 'Sound',
    eyebrow: 'BLENDER 3D BATTLE ROYALE',
    tagline: 'Outlast 6 enemy archetypes, 20 weapons and the closing storm.',
    tabPlay: 'Play', tabMissions: 'Missions', tabSecrets: 'Secrets',
    chooseDifficulty: 'Difficulty', chooseSkin: 'Skin', chooseMission: 'Active mission', howToPlay: 'How to play',
    bots: 'enemies', bossIncluded: 'Boss fight', xp: 'XP', levelShort: 'Lv',
    diffEasy: 'Easy', diffNormal: 'Normal', diffHard: 'Hard', diffLegend: 'Legend',
    diffEasyDesc: 'Relaxed bots, softer storm, 6 opponents.',
    diffNormalDesc: 'The classic Arena Royale: 9 balanced bots.',
    diffHardDesc: '13 tougher bots, deadly storm and the Arena Captain.',
    diffLegendDesc: '16 ruthless bots, 2.2× XP and the Captain enraged.',
    skinStandard: 'Standard', skinCrimson: 'Crimson', skinShadow: 'Shadow', skinGold: 'Gold',
    skinLocked: 'Locked — unlock it with missions or secrets', skinUnlocked: 'Selected',
    missionsDesc: 'All missions progress automatically. Pin the one you want to track on the HUD.',
    dailyChallenge: 'Daily challenge', dailyDone: 'Completed today', dailyResets: 'Resets at midnight',
    track: 'Track', tracked: 'Tracked', completed: 'Completed', reward: 'Reward', locked: 'Locked',
    secretsDesc: 'The arena hides six secrets. Find them all to become a legend.',
    secretKonami: 'Legend Mode', hintKonami: 'Enter the KONAMI code during a match: ↑ ↑ ↓ ↓ ← → ← → B A',
    secretGG: 'Golden GG', hintGG: 'Type gg in game: confetti time.',
    secretChaos: 'Chaos Party', hintChaos: 'Type chaos during a match and watch the arena go wild.',
    secretDuck: 'Golden Duck', hintDuck: 'A golden duck hides somewhere in the arena. Find it to unlock the Gold skin.',
    secretMonolith: 'Monolith 42', hintMonolith: 'A strange monolith stands in one map corner. Touch it.',
    secretCaptain: "Captain's Hat", hintCaptain: 'Defeat the Arena Captain on Hard or Legend.',
    loading: 'Loading…', loadingModels: 'Loading Blender models…', webgl: 'WebGL unavailable.', ready: 'Ready! Tap to play', startGame: 'PLAY NOW',
    joystickMove: 'Left joystick: move', joystickAim: 'Right joystick: aim & shoot',
    pcControls: 'PC: WASD + mouse, click to shoot',
    guideDash: 'Space / Shift or ⚡: dash', guideGrenade: 'G or 💣: throw a grenade',
    guideMedkit: 'H or 🩹: use a medkit', guideSlots: 'Q / Tab: swap two weapons and fists',
    pickupWeapon: 'Stand on a weapon for 1s to pick it up', supply: 'Supply drops bring legendary weapons',
    storm: 'The storm closes in — stay inside!', konami: 'Some keys hide secrets…',
    medkitShort: 'HEAL', grenadeShort: 'BOMB', dashShort: 'DASH',
    shield: 'Shield', boss: 'Boss',
    pause: 'PAUSED', pauseHint: 'Take a breath — the arena waits.', resume: 'RESUME',
    restart: 'RESTART', quit: 'QUIT',
    gameover: 'GAME OVER', victory: 'VICTORY!', abandoned: 'MATCH ABANDONED', playAgain: 'PLAY AGAIN',
    endMenu: 'MENU', position: 'Place', eliminations: 'Eliminations', shots: 'Shots', accuracy: 'Accuracy',
    streak: 'Streak', survivor: 'You are the last survivor!',
    records: 'Record', wins: 'wins', totalKills: 'total kills', bestPlace: 'best place',
    xpEarned: 'XP earned', missionDone: 'Mission completed', dailyDone: 'Daily challenge', difficultyLabel: 'Difficulty',
    rotate: 'Rotate your phone!', rotateHint: 'Arena Royale 2 is played in <b>landscape</b>.',
    inArena: 'IN THE ARENA! Find a weapon!',
    stormComing: 'THE STORM IS CLOSING!', stormFinal: 'Final circle!',
    stormIn: 'Storm in', collecting: 'PICKING UP', ammo: 'AMMO',
    needWeapon: 'Find a weapon first', noAmmo: 'NO AMMO',
    newWeapon: 'Weapon equipped', legendary: '★ LEGENDARY!',
    legendOn: 'LEGEND MODE! ×3 damage (20s)', legendOff: 'Legend mode over…',
    legend: 'LEGENDARY', common: 'COMMON', fists: 'FISTS',
    kill1: 'DOUBLE!', kill2: 'RAGE!', kill3: 'UNSTOPPABLE!', kill4: 'GODLIKE!',
    supplyIncoming: 'SUPPLY DROP INCOMING!', supplyCollected: 'SUPPLY COLLECTED! Shield +25, medkit +1',
    fps: 'FPS',
    pickupAmmo: 'Ammo', pickupMedkit: 'Medkit', pickupShield: 'Shield cell',
    pickupAdrenaline: 'Adrenaline', pickupOverclock: 'Overclock', pickupGrenade: 'Grenade',
    noGrenades: 'No grenades!', medkitUsed: 'Medkit used', noMedkits: 'No medkits left', fullHp: 'HP already full',
    bossEnraged: '🔥 THE CAPTAIN IS ENRAGED!', bossIncoming: '👑 THE CAPTAIN ENTERS THE ARENA!',
    missionComplete: 'Mission complete!', dailyComplete: 'Daily challenge complete!', secretFound: 'Secret found!',
    chaosOn: '🌈 CHAOS PARTY!', chaosOff: 'Chaos party over',
    enemyRunner: 'Runner', enemyBruiser: 'Bruiser', enemySniper: 'Sniper',
    enemyBomber: 'Bomber', enemyWarden: 'Warden', enemyCaptain: 'Arena Captain',
    toNext: 'to next level', maxLevel: 'MAX LEVEL', newLevel: 'LEVEL UP!', dailyShort: 'Daily'
  },
  it: {
    back: 'Portfolio', home: 'Home', sound: 'Suoni',
    eyebrow: 'BATTLE ROYALE 3D BLENDER',
    tagline: 'Sopravvivi a 6 archetipi nemici, 20 armi e alla tempesta che si chiude.',
    tabPlay: 'Gioca', tabMissions: 'Missioni', tabSecrets: 'Segreti',
    chooseDifficulty: 'Difficoltà', chooseSkin: 'Skin', chooseMission: 'Missione attiva', howToPlay: 'Come si gioca',
    bots: 'nemici', bossIncluded: 'Boss fight', xp: 'XP', levelShort: 'Liv',
    diffEasy: 'Facile', diffNormal: 'Normale', diffHard: 'Difficile', diffLegend: 'Leggenda',
    diffEasyDesc: 'Bot rilassati, tempesta più clemente, 6 avversari.',
    diffNormalDesc: 'L’Arena Royale classica: 9 bot equilibrati.',
    diffHardDesc: '13 bot più duri, tempesta letale e il Capitano dell’Arena.',
    diffLegendDesc: '16 bot spietati, XP ×2,2 e Capitano furioso.',
    skinStandard: 'Standard', skinCrimson: 'Cremisi', skinShadow: 'Ombra', skinGold: 'Oro',
    skinLocked: 'Bloccata — sbloccala con missioni o segreti', skinUnlocked: 'Selezionata',
    missionsDesc: 'Tutte le missioni avanzano automaticamente. Fissa quella che vuoi seguire nell’HUD.',
    dailyChallenge: 'Sfida giornaliera', dailyDone: 'Completata oggi', dailyResets: 'Si rinnova a mezzanotte',
    track: 'Segui', tracked: 'In corso', completed: 'Completata', reward: 'Ricompensa', locked: 'Bloccato',
    secretsDesc: 'L’arena nasconde sei segreti. Trovali tutti per diventare una leggenda.',
    secretKonami: 'Modalità Leggenda', hintKonami: 'Inserisci la KONAMI code in partita: ↑ ↑ ↓ ↓ ← → ← → B A',
    secretGG: 'GG d’Oro', hintGG: 'Scrivi gg in partita: pioggia di coriandoli.',
    secretChaos: 'Festa Caos', hintChaos: 'Scrivi chaos in partita e guarda l’arena impazzire.',
    secretDuck: 'Paperella d’Oro', hintDuck: 'Una paperella dorata si nasconde nell’arena. Trovala per sbloccare la skin Oro.',
    secretMonolith: 'Monolite 42', hintMonolith: 'Un monolite misterioso sta in un angolo della mappa. Toccalo.',
    secretCaptain: 'Cappello del Capitano', hintCaptain: 'Sconfiggi il Capitano dell’Arena a Difficile o Leggenda.',
    loading: 'Caricamento…', loadingModels: 'Caricamento modelli Blender…', webgl: 'WebGL non disponibile.', ready: 'Pronto! Tocca per giocare', startGame: 'GIOCA ORA',
    joystickMove: 'Joystick sinistro: muovi', joystickAim: 'Joystick destro: mira e spara',
    pcControls: 'PC: WASD + mouse, click per sparare',
    guideDash: 'Spazio / Shift o ⚡: scatto', guideGrenade: 'G o 💣: lancia una granata',
    guideMedkit: 'H o 🩹: usa un kit medico', guideSlots: 'Q / Tab: alterna due armi e i pugni',
    pickupWeapon: 'Resta su un’arma per 1s per raccoglierla', supply: 'I supply drop portano armi leggendarie',
    storm: 'La tempesta si chiude: resta dentro!', konami: 'Alcuni tasti nascondono segreti…',
    medkitShort: 'CURA', grenadeShort: 'BOMBA', dashShort: 'SCATTO',
    shield: 'Scudo', boss: 'Boss',
    pause: 'PAUSA', pauseHint: 'Prenditi un respiro, l’arena aspetta.', resume: 'RIPRENDI',
    restart: 'RIGIOCA', quit: 'ABBANDONA',
    gameover: 'GAME OVER', victory: 'VITTORIA!', abandoned: 'PARTITA ABBANDONATA', playAgain: 'RIGIOCA',
    endMenu: 'MENU', position: 'Posizione', eliminations: 'Eliminazioni', shots: 'Colpi', accuracy: 'Precisione',
    streak: 'Streak', survivor: 'Sei l’ultimo sopravvissuto!',
    records: 'Record', wins: 'vittorie', totalKills: 'eliminazioni', bestPlace: 'miglior piazzamento',
    xpEarned: 'XP guadagnati', missionDone: 'Missione completata', dailyDone: 'Sfida giornaliera', difficultyLabel: 'Difficoltà',
    rotate: 'Ruota il telefono!', rotateHint: 'Arena Royale 2 si gioca in <b>orizzontale</b>.',
    inArena: 'IN ARENA! Trova un’arma!',
    stormComing: 'LA TEMPESTA ARRIVA!', stormFinal: 'Cerchio finale!',
    stormIn: 'Tempesta fra', collecting: 'RACCOLTA', ammo: 'MUNIZIONI',
    needWeapon: 'Serve un’arma per le munizioni', noAmmo: 'NO MUNIZIONI',
    newWeapon: 'Arma equipaggiata', legendary: '★ LEGGENDARIA!',
    legendOn: 'MODALITÀ LEGGENDA! Danno ×3 (20s)', legendOff: 'Fine della modalità leggenda…',
    legend: 'LEGGENDARIA', common: 'COMUNE', fists: 'PUGNI',
    kill1: 'DOPPIO!', kill2: 'RAGE!', kill3: 'IMPLACABILE!', kill4: 'GODLIKE!',
    supplyIncoming: 'SUPPLY DROP IN ARRIVO!', supplyCollected: 'SUPPLY RACCOLTO! Scudo +25, kit +1',
    fps: 'FPS',
    pickupAmmo: 'Munizioni', pickupMedkit: 'Kit medico', pickupShield: 'Cellula scudo',
    pickupAdrenaline: 'Adrenalina', pickupOverclock: 'Overclock', pickupGrenade: 'Granata',
    noGrenades: 'Niente granate!', medkitUsed: 'Kit medico usato', noMedkits: 'Nessun kit medico', fullHp: 'Vita già al massimo',
    bossEnraged: '🔥 IL CAPITANO È FURIOSO!', bossIncoming: '👑 IL CAPITANO ENTRA NELL’ARENA!',
    missionComplete: 'Missione completata!', dailyComplete: 'Sfida giornaliera completata!', secretFound: 'Segreto trovato!',
    chaosOn: '🌈 FESTA CAOS!', chaosOff: 'Fine festa caos',
    enemyRunner: 'Corridore', enemyBruiser: 'Mastino', enemySniper: 'Tiratore',
    enemyBomber: 'Bombardiere', enemyWarden: 'Guardiano', enemyCaptain: 'Capitano dell’Arena',
    toNext: 'al livello successivo', maxLevel: 'LIVELLO MAX', newLevel: 'LIVELLO SUCCESSIVO!', dailyShort: 'Giornaliera'
  }
};

export function t(key) {
  const lang = getLang();
  return (DICT[lang] && DICT[lang][key]) || DICT.en[key] || key;
}

export function hasKey(key) {
  const lang = getLang();
  return !!((DICT[lang] && DICT[lang][key]) || DICT.en[key]);
}

export function applyLanguage() {
  document.documentElement.lang = getLang();
  document.querySelectorAll('[data-i18n]').forEach(node => {
    const key = node.getAttribute('data-i18n');
    if (hasKey(key)) node.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-html]').forEach(node => {
    const key = node.getAttribute('data-i18n-html');
    if (hasKey(key)) node.innerHTML = t(key);
  });
  document.querySelectorAll('[data-i18n-title]').forEach(node => {
    const key = node.getAttribute('data-i18n-title');
    if (hasKey(key)) node.setAttribute('title', t(key));
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(node => {
    const key = node.getAttribute('data-i18n-aria');
    if (hasKey(key)) node.setAttribute('aria-label', t(key));
  });
}

export { DICT };
