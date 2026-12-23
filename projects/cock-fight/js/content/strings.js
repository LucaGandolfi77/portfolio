/* Interface text, Italian and English. Story text lives in story.js. */
export const STR = {
  it: {
    title: 'Cockpit Arena', subtitle: 'La lega di wrestling del pollaio', tapToStart: 'Tocca per entrare nell’arena',
    championship: 'Campionato', continueCup: 'Continua il campionato', exhibition: 'Esibizione', daily: 'Sfida del giorno', training: 'Allenamento libero',
    tutorial: 'Tutorial', options: 'Opzioni', back: 'Indietro', play: 'Gioca', next: 'Avanti', fight: 'Combatti!', retry: 'Riprova', quit: 'Esci', resume: 'Riprendi', paused: 'Pausa',
    chooseRooster: 'Scegli il tuo gallo', chooseRival: 'Scegli l’avversario', cpuVsCpu: 'Guarda due CPU', difficulty: 'Difficoltà',
    easy: 'Pulcino', normal: 'Gallo', hard: 'Leggenda', easyD: 'CPU lenta, preavvisi lunghi', normalD: 'Per chi ha capito le schivate', hardD: 'Legge le tue abitudini',
    jab: 'Rapido', heavy: 'Potente', guard: 'Guardia', dodge: 'Schiva', special: 'Speciale', taunt: 'Posa',
    round: 'Round {n}', go: 'Via!', ko: 'K.O.!', timeUp: 'Tempo!', counter: 'Contro!', interrupt: 'Interrotto!', guardBreak: 'Guardia rotta!', perfect: 'Perfetto!', winded: 'Affannato!', feint: 'Finta!', reflect: 'Respinto!', blocked: 'Parato',
    youWin: 'Hai vinto!', youLose: 'Hai perso', winnerIs: 'Vince {name}!', rounds: 'Round', stats: 'Statistiche', landed: 'Colpi a segno', counters: 'Contro', blockedS: 'Parati',
    granelli: 'Granelli', reward: '+{n} 🌽', hub: 'Il tuo spogliatoio', nextBout: 'Prossimo incontro', bout: 'Incontro {n} di {total}', trainNow: 'Allenati', shop: 'Bottega', gear: 'Equipaggiamento',
    trainLeft: 'Allenamenti: {n}', noTrain: 'Niente più allenamenti prima di questo incontro', buy: 'Compra', equip: 'Indossa', remove: 'Togli', owned: 'Tuo', price: '{n} 🌽', notEnough: 'Granelli insufficienti',
    statPower: 'Potenza', statSpeed: 'Velocità', statGuard: 'Guardia', statStamina: 'Resistenza', statSpirit: 'Spirito',
    statPowerD: 'Danno dei colpi', statSpeedD: 'Cariche più rapide', statGuardD: 'Parare costa meno', statStaminaD: 'Più resistenza', statSpiritD: 'Barra speciale più veloce',
    stake: 'Pronostico', stakeIntro: 'Facoltativo: punta Granelli su un tuo obiettivo. Nessuna quota, nessun banco.', stakeNone: 'Nessun pronostico', stakeWin: 'Vinco (×2)', stakeKo: 'Vinco per K.O. (×3)', stakePerfect: 'Vinco senza perdere round (×3)', stakeAmt: 'Puntata', stakeWon: 'Pronostico riuscito: +{n} 🌽', stakeLost: 'Pronostico mancato: −{n} 🌽',
    nonna: 'Nonna Chioccia ti regala un sacchetto di granelli: +{n} 🌽', medal: { bronze: 'Bronzo', silver: 'Argento', gold: 'Oro' },
    optLang: 'Lingua', optLeft: 'Comandi per mancini', optSfx: 'Effetti', optMusic: 'Musica', optMotion: 'Movimento ridotto', optQuality: 'Qualità grafica', optStakes: 'Pronostici con Granelli', optReset: 'Cancella i progressi', optResetQ: 'Cancellare davvero campionato, statistiche e Granelli?',
    qAuto: 'Automatica', qLow: 'Bassa', qHigh: 'Alta', on: 'Sì', off: 'No', fps: 'fps',
    dailyTitle: 'Sfida del {date}', dailyRules: '{name} contro {rival}. Modificatore: {mod}.', dailyBest: 'Record di oggi: {s}', dailyScore: 'Punteggio: {s}', dailyNone: 'Nessun record oggi',
    modSlippery: 'pavimento scivoloso (schivate più lunghe)', modHype: 'pubblico in delirio (barra speciale doppia)', modGlass: 'mascelle di vetro (colpi più forti)', modMarathon: 'maratona (round da 60 s)',
    tutorialDone: 'Tutorial completato! Ora sei pronto per la Coppa.', skip: 'Salta', locked: 'Bloccato', champion: 'Campione della Coppa dell’Alba', cupWon: 'Coppa vinta {n} volte',
    saveReset: 'Cockpit Arena è stato rifatto da capo: i vecchi galli non esistono più. Abbiamo trasformato i tuoi crediti in {n} Granelli. Buona Coppa!',
    hintRead: 'Leggi il cerchio: giallo = para, rosso = schiva quando si chiude', loading: 'Caricamento galli…', fallback2d: 'Grafica semplificata (WebGL non disponibile)',
    credits: 'Titoli di coda', theEnd: 'Fine', newGamePlus: 'Ricomincia la Coppa con un altro gallo', vs: 'VS', meterFull: 'Speciale pronta!',
  },
  en: {
    title: 'Cockpit Arena', subtitle: 'The barnyard wrestling league', tapToStart: 'Tap to enter the ring',
    championship: 'Championship', continueCup: 'Continue championship', exhibition: 'Exhibition', daily: 'Daily challenge', training: 'Free training',
    tutorial: 'Tutorial', options: 'Options', back: 'Back', play: 'Play', next: 'Next', fight: 'Fight!', retry: 'Retry', quit: 'Quit', resume: 'Resume', paused: 'Paused',
    chooseRooster: 'Choose your rooster', chooseRival: 'Choose the opponent', cpuVsCpu: 'Watch two CPUs', difficulty: 'Difficulty',
    easy: 'Chick', normal: 'Rooster', hard: 'Legend', easyD: 'Slow CPU, long warnings', normalD: 'For those who get dodging', hardD: 'Reads your habits',
    jab: 'Jab', heavy: 'Heavy', guard: 'Guard', dodge: 'Dodge', special: 'Special', taunt: 'Pose',
    round: 'Round {n}', go: 'Fight!', ko: 'K.O.!', timeUp: 'Time!', counter: 'Counter!', interrupt: 'Interrupted!', guardBreak: 'Guard break!', perfect: 'Perfect!', winded: 'Winded!', feint: 'Feint!', reflect: 'Reflected!', blocked: 'Blocked',
    youWin: 'You win!', youLose: 'You lose', winnerIs: '{name} wins!', rounds: 'Rounds', stats: 'Stats', landed: 'Hits landed', counters: 'Counters', blockedS: 'Blocked',
    granelli: 'Grains', reward: '+{n} 🌽', hub: 'Your locker room', nextBout: 'Next bout', bout: 'Bout {n} of {total}', trainNow: 'Train', shop: 'Shop', gear: 'Gear',
    trainLeft: 'Training sessions: {n}', noTrain: 'No more training before this bout', buy: 'Buy', equip: 'Wear', remove: 'Remove', owned: 'Yours', price: '{n} 🌽', notEnough: 'Not enough grains',
    statPower: 'Power', statSpeed: 'Speed', statGuard: 'Guard', statStamina: 'Stamina', statSpirit: 'Spirit',
    statPowerD: 'Hit damage', statSpeedD: 'Faster wind-ups', statGuardD: 'Cheaper guarding', statStaminaD: 'More stamina', statSpiritD: 'Faster special meter',
    stake: 'Prediction', stakeIntro: 'Optional: stake grains on a goal of your own. No odds, no house.', stakeNone: 'No prediction', stakeWin: 'I win (×2)', stakeKo: 'I win by K.O. (×3)', stakePerfect: 'I win without dropping a round (×3)', stakeAmt: 'Stake', stakeWon: 'Prediction made: +{n} 🌽', stakeLost: 'Prediction missed: −{n} 🌽',
    nonna: 'Granny Hen gives you a bag of grains: +{n} 🌽', medal: { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' },
    optLang: 'Language', optLeft: 'Left-handed controls', optSfx: 'Effects', optMusic: 'Music', optMotion: 'Reduced motion', optQuality: 'Graphics quality', optStakes: 'Grain predictions', optReset: 'Erase progress', optResetQ: 'Really erase championship, stats and grains?',
    qAuto: 'Automatic', qLow: 'Low', qHigh: 'High', on: 'On', off: 'Off', fps: 'fps',
    dailyTitle: 'Challenge of {date}', dailyRules: '{name} against {rival}. Modifier: {mod}.', dailyBest: 'Today’s best: {s}', dailyScore: 'Score: {s}', dailyNone: 'No score today',
    modSlippery: 'slippery floor (longer dodges)', modHype: 'wild crowd (double special meter)', modGlass: 'glass jaws (harder hits)', modMarathon: 'marathon (60 s rounds)',
    tutorialDone: 'Tutorial complete! You are ready for the Cup.', skip: 'Skip', locked: 'Locked', champion: 'Dawn Cup Champion', cupWon: 'Cup won {n} times',
    saveReset: 'Cockpit Arena has been rebuilt from scratch: the old roosters are gone. Your credits became {n} grains. Enjoy the Cup!',
    hintRead: 'Read the ring: yellow = guard, red = dodge as it closes', loading: 'Loading roosters…', fallback2d: 'Simplified graphics (WebGL unavailable)',
    credits: 'Credits', theEnd: 'The End', newGamePlus: 'Start the Cup again with another rooster', vs: 'VS', meterFull: 'Special ready!',
  },
};

let lang = 'it';
export const getLang = () => lang;
export function setLang(l) { lang = STR[l] ? l : 'en'; }
export function t(key, vars) {
  let s = STR[lang][key] ?? STR.en[key] ?? key;
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  return s;
}
/** Pick the right language from a {it, en} pair. */
export const L = (pair) => (pair && typeof pair === 'object' ? pair[lang] ?? pair.en : pair);
