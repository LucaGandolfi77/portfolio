/**
 * strings.js — all Orlog copy in English and Italian.
 * Used through js/i18n.js and games/_kit/i18n.js.
 */

export const STRINGS = {
  en: {
    app: {
      title: 'ORLOG',
      subtitle: 'A COZY VIKING DICE DUEL',
      tagline: 'Six dice, one warm fire, and old friends who never let a wager go.',
      language: 'Language',
      loading: 'Warming the longhouse…'
    },
    start: {
      play: '⚔️ Start a friendly duel',
      tutorial: '❓ Tutorial',
      lore: '📜 The guests',
      talents: '✨ Talents & relics',
      rulesTitle: 'How to play · Rules',
      rulesRoll: '<b>Roll</b>: six dice, up to three rolls; tap dice to lock them.',
      rulesFavor: '<b>Favor</b>: spend ⌘ tokens to call a god, or pass.',
      rulesResolve: '<b>Resolve</b>: ⚔️ melee, 🏹 ranged, 🛡️/🔰 block, 🪙 steal, ✨ gain. Reduce the guest to 0 HP.',
      hint: 'Tip: hover a favor to read its flavor. The fire is not in a hurry.'
    },
    faces: { melee: 'Melee', block: 'Block', ranged: 'Ranged', shield: 'Shield', steal: 'Steal', token: 'Token' },
    modes: {
      classic: { name: 'Classic', desc: 'A friendly duel with a random guest' },
      campaign: { name: 'Campaign', desc: 'Ten guests, ten stories, stars to earn' },
      tournament: { name: 'Tournament', desc: 'Three guests, one long evening' },
      endless: { name: 'Endless', desc: 'Keep the bench warm as long as you can' },
      daily: { name: 'Daily', desc: 'One seeded duel for everyone today' },
      chaos: { name: 'Chaos', desc: 'The runes have had too much mead' }
    },
    game: {
      menu: 'Menu',
      round: 'Round {n}',
      wave: 'Wave {n}',
      you: 'YOU',
      enemy: 'Foe',
      melee: 'melee',
      ranged: 'ranged',
      tokens: '{n} ⌘',
      hp: '{n} HP',
      roll: 'ROLL',
      godfavor: 'FAVOR',
      resolution: 'RESOLVE',
      rollDice: '🎲 Roll dice',
      skip: 'Skip favor',
      share: '📤 Share',
      lore: '📜 Guests',
      sound: 'Sound',
      mute: 'Mute',
      chooseFavor: 'Choose a God Favor',
      favorTokens: '{n} ⌘ available',
      rollsLeftInfo: 'Roll up to {n} times. Tap dice to lock them.',
      rollsLeft: 'Rolls left: {n}. Tap to lock, then roll again.',
      chooseFavorInfo: 'Choose a God Favor, or skip to resolve the round.',
      resolving: 'Dice resolved — preparing the next round…',
      duelOver: 'The duel is over.',
      roundAgain: 'Round {n} — roll again!',
      waveToast: 'Wave {n}!',
      nextChallenger: 'Next guest!',
      locked: 'Locked die',
      diceTitle: 'Roll a die',
      rollReady: 'Roll the dice, then lock what you want to keep.',
      emptyFavor: 'No favor chosen. The round is in the dice.',
      aiFavor: '{name} invokes {favor}.',
      favorCost: '{name} · {n} ⌘'
    },
    tutorial: {
      title: '❓ A seat by the fire · Quick start',
      step1: '<b>1 · Roll.</b> You have six dice and up to three rolls. Tap a die to lock it, then roll the rest.',
      step2: '<b>2 · Call a favor.</b> ⌘ tokens can invoke a god (Thor, Idun, Odin…), or you can pass.',
      step3: '<b>3 · Resolve.</b> ⚔️ melee, 🏹 ranged, 🛡️/🔰 block, 🪙 steal, ✨ gain. Bring the guest to 0 HP.',
      step4: '<b>4 · Learn the table.</b> Favor cards show cost and effect. Relics and talents stay between games.',
      start: 'Understood · Let’s play',
      note: 'The longhouse is warm, the dice are honest, and the gods are only slightly competitive.'
    },
    lore: {
      title: '📜 Guests of the longhouse',
      intro: 'Ten travelers, ten reasons to sit at the table. None of them are in a hurry.'
    },
    talents: {
      title: '✨ Talents & relics',
      stars: '★ {n} stars',
      xp: '✨ {n} XP',
      intro: 'Spend stars on permanent talents. Equip up to two relics.',
      relicTitle: 'Relics',
      owned: ' ✓ owned',
      equipped: ' ✓ equipped',
      locked: 'Locked',
      buy: 'Buy',
      equip: 'Equip',
      empty: 'Win a few duels to earn your first star.'
    },
    relics: {
      hammer: { name: 'Mjolnir', desc: '+1 melee damage', flavor: 'A small hammer. A very large reputation.' },
      horn: { name: 'Drinking Horn', desc: '+1 token per round', flavor: 'It refills itself when nobody is looking.' },
      shield: { name: 'Aegis', desc: '+1 block', flavor: 'The scratches are a guest book.' },
      eye: { name: 'Raven Eye', desc: 'See enemy dice early', flavor: 'It sees the throw before the hand moves.' },
      runes: { name: 'Runes', desc: 'Favors cost 1 less', flavor: 'The stones hum when a god is near.' },
      apple: { name: 'Golden Apple', desc: 'Heal 1 each round', flavor: 'Still warm from Idun’s basket.' }
    },
    talentsList: {
      warrior: { name: 'Warrior', desc: '+1 melee damage' },
      hunter: { name: 'Hunter', desc: '+1 ranged damage' },
      trader: { name: 'Trader', desc: '+1 token on Steal' },
      seer: { name: 'Seer', desc: 'Extra reroll' },
      warden: { name: 'Warden', desc: '+1 block' },
      blessed: { name: 'Blessed', desc: 'Start with 2 tokens' }
    },
    favors: {
      thor: { name: 'Thor’s Strike', desc: 'Deal 3 damage', flavor: 'The mugs jump. Somebody’s beard smells of thunder.' },
      idun: { name: 'Idun’s Rejuvenation', desc: 'Heal 3 HP', flavor: 'A bite of apple, a breath of spring.' },
      odin: { name: 'Odin’s Sacrifice', desc: 'Steal 3 tokens', flavor: 'He gives nothing without taking something first.' },
      tyr: { name: 'Tyr’s Challenge', desc: 'Deal 2 damage + steal 2 tokens', flavor: 'A hand on the table. A promise kept.' },
      freya: { name: 'Freya’s Blessing', desc: 'Block all melee', flavor: 'The room smells of hawthorn and warm wool.' },
      loki: { name: 'Loki’s Trick', desc: 'Swap HP with your foe', flavor: 'Somewhere, a fox is laughing.' },
      baldr: { name: 'Baldr’s Light', desc: 'Heal 2 and deal 2', flavor: 'The hearth burns brighter for a heartbeat.' },
      hel: { name: 'Hel’s Shadow', desc: 'Cancel enemy favor', flavor: 'A cold draft closes the door on your foe.' },
      frey: { name: 'Frey’s Harvest', desc: 'Gain 4 tokens', flavor: 'The table tilts toward summer.' },
      frigg: { name: 'Frigg’s Hearth', desc: 'Heal 2 and gain 2 tokens', flavor: 'A blanket, a bowl, and a knowing smile.' },
      njord: { name: 'Njord’s Tide', desc: 'Block all ranged this round', flavor: 'The wind changes. Every arrow leans wide.' }
    },
    log: {
      favorPlayer: 'You invoke {favor}.',
      favorEnemy: '{actor} invokes {favor}.',
      damagePlayer: 'You deal {amount} damage.',
      damageEnemy: '{actor} deals {amount} damage.',
      healPlayer: 'You heal {amount} HP.',
      healEnemy: '{actor} heals {amount} HP.',
      stealPlayer: 'You steal {amount} tokens.',
      stealEnemy: '{actor} steals {amount} tokens.',
      gainPlayer: 'You gain {amount} tokens.',
      gainEnemy: '{actor} gains {amount} tokens.',
      blockPlayer: 'You block all {kind} this round.',
      blockEnemy: '{actor} blocks all {kind} this round.',
      swapHp: 'Fate swaps your health!',
      cancel: 'A favor fades before it lands.',
      endWin: 'The dice settle. You win the evening.',
      endLose: 'The dice settle. Your host wins this one.',
      player: 'You',
      enemy: '{name}'
    },
    phases: { roll: 'ROLL', godfavor: 'GOD FAVOR', resolution: 'RESOLVE' },
    result: {
      victory: 'Victory!',
      defeat: 'Defeat!',
      again: 'Again',
      menu: 'Menu',
      share: '📤 Share',
      stats: '{boss} · {rounds} rounds · {score} points · {stars} stars',
      defeatStats: '{boss} won this evening · {rounds} rounds · {score} points',
      next: 'Next guest: {boss}',
      streak: 'Daily streak: {n}'
    },
    share: {
      title: 'Orlog',
      victory: '⚔️ ORLOG — {mode}\n{boss} was bested in {rounds} rounds · {score} pts · best combo ×{combo}',
      defeat: '⚔️ ORLOG — {mode}\n{boss} won in {rounds} rounds · {score} pts · best combo ×{combo}',
      shared: 'Shared!',
      saved: 'PNG saved',
      cardTitle: 'ORLOG — A COZY VIKING DICE DUEL',
      victoryShort: 'VICTORY',
      defeatShort: 'DEFEAT',
      cardStats: '{mode} · {rounds} rounds · combo ×{combo}',
      noResult: 'No battle yet'
    },
    update: { text: 'A new version is waiting', button: 'Update' },
    dialogue: {
      intro: 'intro',
      taunt: 'taunt',
      hit: 'hit',
      win: 'win',
      lose: 'lose'
    },
    bosses: {
      b1: {
        title: 'The First Bench',
        lore: 'Sven claims the seat nearest the fire and the story nearest the truth. He has never lost a duel he remembers.',
        intro: ['Sven thumps the bench. “Sit, sit! The dice are warm and the mead is cold.”', '“A friendly wager, friend. No hard feelings. Probably.”'],
        taunt: ['“Bold dice! I like the way you lose.”', '“My grandmother throws better. And she is a rock.”'],
        hit: ['Sven laughs into his beard. “A fine throw!”'],
        win: ['“Another round? I’ll let you win the next one. Maybe.”'],
        lose: ['“Well struck! The fire remembers a good game.”']
      },
      b2: {
        title: 'The Map-Reader',
        lore: 'Freydis reads dice the way she reads coastlines: patience, angles, and one eyebrow raised at the weather.',
        intro: ['Freydis unrolls a worn map and sets it aside. “The dice know the way.”', '“Sit. I promise not to count the exits.”'],
        taunt: ['“You are three turns from a very nice story.”', '“I have seen this throw before. It ends badly for you.”'],
        hit: ['“A good line,” she admits. “I’ll redraw the map.”'],
        win: ['“The coast is mine. Have some bread before you go.”'],
        lose: ['“You found the harbor first. Well sailed.”']
      },
      b3: {
        title: 'The Bear-Cloak',
        lore: 'Bjorn wears a bear skin, a soft smile, and the quiet confidence of someone who has never hurried a meal.',
        intro: ['Bjorn pulls a bench closer. “Room for one more.”', '“The bear says you look lucky. I say we test him.”'],
        taunt: ['“Easy, little dice. The bear is watching.”', '“You roll like a man who skipped breakfast.”'],
        hit: ['Bjorn grins. “The bear felt that one.”'],
        win: ['“Good game. The honey is yours next time.”'],
        lose: ['“The bear will want a rematch. So will I.”']
      },
      b4: {
        title: 'The Hungry Axe',
        lore: 'Eirik’s axe has a name, a appetite, and no indoor voice. Eirik himself is surprisingly good company.',
        intro: ['Eirik leans the axe against the wall. “She behaves indoors.”', '“A game! Before the axe gets bored.”'],
        taunt: ['“The axe likes your confidence.”', '“Careful. She bites on the third roll.”'],
        hit: ['“Ha! She felt that. Do it again.”'],
        win: ['“The axe is happy. You may keep your fingers.”'],
        lose: ['“She will sulk all night. You played well.”']
      },
      b5: {
        title: 'The Queen at the Table',
        lore: 'Sigrid bargains with gods, trades favors like bread, and always leaves enough mead for a second game.',
        intro: ['Sigrid pours two cups. “A queen should know her guests.”', '“Wager? I prefer an arrangement.”'],
        taunt: ['“You are negotiating with a very poor hand.”', '“I have already spent your next favor.”'],
        hit: ['“Bold,” Sigrid says. “I do like bold.”'],
        win: ['“A pleasure. We should do this every winter.”'],
        lose: ['“You bargained well. The next cup is on me.”']
      },
      b6: {
        title: 'The Old Anchor',
        lore: 'Ragnar has forgotten how to lose, but not how to pour. He tells the same three stories and they get better each time.',
        intro: ['Ragnar slides a cup across the table. “For the road.”', '“One more duel. For old times.”'],
        taunt: ['“I remember when dice were heavier.”', '“You have the look of a fine story.”'],
        hit: ['“Good! A story needs a good turn.”'],
        win: ['“The sea remembers. So do I.”'],
        lose: ['“A fine ending. I’ll tell it wrong tomorrow.”']
      },
      b7: {
        title: 'The Patient One',
        lore: 'Ivar says little. The dice seem to speak for him, and they are suspiciously well informed.',
        intro: ['Ivar moves a stool with his foot. “Sit.”', '“No hurry. The fire has all night.”'],
        taunt: ['“You are thinking too loudly.”', '“The dice already told me.”'],
        hit: ['Ivar nods once. “Good.”'],
        win: ['“Patience. Another game?”'],
        lose: ['“You saw the angle. I did not.”']
      },
      b8: {
        title: 'The Winter Guest',
        lore: 'Skadi brings the cold in on her boots, then closes the door and makes the room feel warmer than before.',
        intro: ['Skadi shakes snow from her cloak. “The dice travel well in winter.”', '“A duel. Then a walk in the snow?”'],
        taunt: ['“Your luck is freezing at the edges.”', '“I know a shortcut to your defeat.”'],
        hit: ['“A warm throw,” she says, surprised.'],
        win: ['“The mountain remembers. Another round?”'],
        lose: ['“You kept warm. That is the trick.”']
      },
      b9: {
        title: 'The Thunder Guest',
        lore: 'Thor arrives with thunder in his laugh, mud on his boots, and a suspiciously convenient story about the last roll.',
        intro: ['Thor drops onto the bench. “I brought lightning. And snacks.”', '“Let us throw! The goats are watching.”'],
        taunt: ['“A fine little throw. My goats are impressed.”', '“That was not luck. That was a favor. I want one too.”'],
        hit: ['Thor roars. “There! Now it is a game!”'],
        win: ['“Ha! Another? I promise to use one hand.”'],
        lose: ['“You are a fine storm. I’ll tell Mjolnir.”']
      },
      b10: {
        title: 'The All-Seeing Host',
        lore: 'Odin knows the ending already. He plays anyway, because a good game is worth knowing twice.',
        intro: ['Odin does not look up. “You are late by one throw.”', '“Sit. I have saved you a seat and a surprise.”'],
        taunt: ['“I have seen this hand. It is a good one. For me.”', '“You are about to be very interesting.”'],
        hit: ['Odin’s one eye brightens. “Unexpected. Excellent.”'],
        win: ['“As I saw. Still, a fine evening.”'],
        lose: ['“I did not see that. Which is the best thing about dice.”']
      }
    }
  },

  it: {
    app: {
      title: 'ORLOG',
      subtitle: 'UN DUELLO VICHINGO AL CALDO',
      tagline: 'Sei dadi, un fuoco caldo e vecchi amici che non lasciano mai perdere una scommessa.',
      language: 'Lingua',
      loading: 'Sto scaldando la longhouse…'
    },
    start: {
      play: '⚔️ Inizia un duello amichevole',
      tutorial: '❓ Tutorial',
      lore: '📜 Gli ospiti',
      talents: '✨ Talenti e reliquie',
      rulesTitle: 'Come si gioca · Regole',
      rulesRoll: '<b>Tira</b>: sei dadi, fino a tre tiri; tocca un dado per bloccarlo.',
      rulesFavor: '<b>Favore</b>: spendi ⌘ gettoni per invocare un dio, oppure passa.',
      rulesResolve: '<b>Risolvi</b>: ⚔️ corpo a corpo, 🏹 distanza, 🛡️/🔰 blocco, 🪙 furto, ✨ guadagno. Porta l’ospite a 0 HP.',
      hint: 'Consiglio: passa su un favore per leggerne la descrizione. Il fuoco non ha fretta.'
    },
    faces: { melee: 'Corpo a corpo', block: 'Blocco', ranged: 'A distanza', shield: 'Scudo', steal: 'Furto', token: 'Gettone' },
    modes: {
      classic: { name: 'Classica', desc: 'Un duello amichevole con un ospite casuale' },
      campaign: { name: 'Campagna', desc: 'Dieci ospiti, dieci storie, stelle da guadagnare' },
      tournament: { name: 'Torneo', desc: 'Tre ospiti, una lunga serata' },
      endless: { name: 'Infinita', desc: 'Tieni la panca calda il più a lungo possibile' },
      daily: { name: 'Del giorno', desc: 'Un duello con seed per tutti, oggi' },
      chaos: { name: 'Caos', desc: 'Le rune hanno bevuto troppo idromele' }
    },
    game: {
      menu: 'Menu',
      round: 'Round {n}',
      wave: 'Ondata {n}',
      you: 'TU',
      enemy: 'Avversario',
      melee: 'corpo a corpo',
      ranged: 'a distanza',
      tokens: '{n} ⌘',
      hp: '{n} HP',
      roll: 'TIRA',
      godfavor: 'FAVORE',
      resolution: 'RISOLVI',
      rollDice: '🎲 Tira i dadi',
      skip: 'Passa il favore',
      share: '📤 Condividi',
      lore: '📜 Ospiti',
      sound: 'Audio',
      mute: 'Muto',
      chooseFavor: 'Scegli un favore degli dèi',
      favorTokens: '{n} ⌘ disponibili',
      rollsLeftInfo: 'Hai fino a {n} tiri. Tocca i dadi per bloccarli.',
      rollsLeft: 'Tiri rimasti: {n}. Blocca e tira di nuovo.',
      chooseFavorInfo: 'Scegli un favore degli dèi, o passa per risolvere il round.',
      resolving: 'Dadi risolti — preparo il prossimo round…',
      duelOver: 'Il duello è finito.',
      roundAgain: 'Round {n} — tira di nuovo!',
      waveToast: 'Ondata {n}!',
      nextChallenger: 'Prossimo ospite!',
      locked: 'Dado bloccato',
      diceTitle: 'Tira un dado',
      rollReady: 'Tira i dadi, poi blocca quelli che vuoi tenere.',
      emptyFavor: 'Nessun favore scelto. Il round è nei dadi.',
      aiFavor: '{name} invoca {favor}.',
      favorCost: '{name} · {n} ⌘'
    },
    tutorial: {
      title: '❓ Un posto al fuoco · Avvio rapido',
      step1: '<b>1 · Tira.</b> Hai sei dadi e fino a tre tiri. Tocca un dado per bloccarlo, poi tira gli altri.',
      step2: '<b>2 · Invoca un favore.</b> I gettoni ⌘ chiamano un dio (Thor, Idun, Odino…) oppure passi.',
      step3: '<b>3 · Risolvi.</b> ⚔️ corpo a corpo, 🏹 distanza, 🛡️/🔰 blocco, 🪙 furto, ✨ guadagno. Porta l’ospite a 0 HP.',
      step4: '<b>4 · Impara il tavolo.</b> Le carte favore mostrano costo ed effetto. Reliquie e talenti restano tra una partita e l’altra.',
      start: 'Ho capito · Giochiamo',
      note: 'La longhouse è calda, i dadi sono onesti e gli dèi sono solo leggermente competitivi.'
    },
    lore: {
      title: '📜 Ospiti della longhouse',
      intro: 'Dieci viaggiatori, dieci motivi per sedersi al tavolo. Nessuno ha fretta.'
    },
    talents: {
      title: '✨ Talenti e reliquie',
      stars: '★ {n} stelle',
      xp: '✨ {n} XP',
      intro: 'Spendi le stelle in talenti permanenti. Equipaggia fino a due reliquie.',
      relicTitle: 'Reliquie',
      owned: ' ✓ posseduto',
      equipped: ' ✓ equipaggiato',
      locked: 'Bloccato',
      buy: 'Compra',
      equip: 'Equipaggia',
      empty: 'Vinci qualche duello per guadagnare la prima stella.'
    },
    relics: {
      hammer: { name: 'Mjolnir', desc: '+1 danno corpo a corpo', flavor: 'Un martello piccolo. Una reputazione enorme.' },
      horn: { name: 'Corno potorio', desc: '+1 gettone per round', flavor: 'Si riempie da solo quando nessuno guarda.' },
      shield: { name: 'Egida', desc: '+1 blocco', flavor: 'I graffi sono un libro degli ospiti.' },
      eye: { name: 'Occhio del corvo', desc: 'Vede prima i dadi nemici', flavor: 'Vede il tiro prima che la mano si muova.' },
      runes: { name: 'Rune', desc: 'I favori costano 1 in meno', flavor: 'Le pietre vibrano quando un dio è vicino.' },
      apple: { name: 'Mela d’oro', desc: 'Cura 1 ogni round', flavor: 'Ancora calda dal cestino di Idun.' }
    },
    talentsList: {
      warrior: { name: 'Guerriero', desc: '+1 danno corpo a corpo' },
      hunter: { name: 'Cacciatore', desc: '+1 danno a distanza' },
      trader: { name: 'Mercante', desc: '+1 gettone con Furto' },
      seer: { name: 'Veggente', desc: 'Un tiro extra' },
      warden: { name: 'Guardiano', desc: '+1 blocco' },
      blessed: { name: 'Benedetto', desc: 'Parti con 2 gettoni' }
    },
    favors: {
      thor: { name: 'Colpo di Thor', desc: 'Infliggi 3 danni', flavor: 'I boccali saltano. Qualcuno ha la barba che sa di tuono.' },
      idun: { name: 'Rigenerazione di Idun', desc: 'Cura 3 HP', flavor: 'Un morso di mela, un respiro di primavera.' },
      odin: { name: 'Sacrificio di Odino', desc: 'Ruba 3 gettoni', flavor: 'Non dà nulla senza prendere qualcosa.' },
      tyr: { name: 'Sfida di Tyr', desc: '2 danni + ruba 2 gettoni', flavor: 'Una mano sul tavolo. Una promessa mantenuta.' },
      freya: { name: 'Benedizione di Freya', desc: 'Blocca tutto il corpo a corpo', flavor: 'La stanza sa di biancospino e lana calda.' },
      loki: { name: 'Trucco di Loki', desc: 'Scambia gli HP con il nemico', flavor: 'Da qualche parte, una volpe ride.' },
      baldr: { name: 'Luce di Baldr', desc: 'Cura 2 e infliggi 2', flavor: 'Il camino brucia più forte per un battito.' },
      hel: { name: 'Ombra di Hel', desc: 'Annulla il favore nemico', flavor: 'Una corrente fredda chiude la porta in faccia al nemico.' },
      frey: { name: 'Raccolto di Frey', desc: 'Guadagna 4 gettoni', flavor: 'Il tavolo si inclina verso l’estate.' },
      frigg: { name: 'Focolare di Frigg', desc: 'Cura 2 e guadagna 2 gettoni', flavor: 'Una coperta, una scodella e un sorriso che sa tutto.' },
      njord: { name: 'Marea di Njord', desc: 'Blocca tutto il danno a distanza', flavor: 'Il vento cambia. Ogni freccia pende di lato.' }
    },
    log: {
      favorPlayer: 'Invochi {favor}.',
      favorEnemy: '{actor} invoca {favor}.',
      damagePlayer: 'Infliggi {amount} danni.',
      damageEnemy: '{actor} infligge {amount} danni.',
      healPlayer: 'Curi {amount} HP.',
      healEnemy: '{actor} cura {amount} HP.',
      stealPlayer: 'Rubi {amount} gettoni.',
      stealEnemy: '{actor} ruba {amount} gettoni.',
      gainPlayer: 'Guadagni {amount} gettoni.',
      gainEnemy: '{actor} guadagna {amount} gettoni.',
      blockPlayer: 'Blocchi tutto il danno {kind} per questo round.',
      blockEnemy: '{actor} blocca tutto il danno {kind} per questo round.',
      swapHp: 'Il destino scambia la tua salute!',
      cancel: 'Un favore svanisce prima di colpire.',
      endWin: 'I dadi si fermano. Hai vinto la serata.',
      endLose: 'I dadi si fermano. Il tuo ospite vince questa.',
      player: 'Tu',
      enemy: '{name}'
    },
    phases: { roll: 'TIRA', godfavor: 'FAVORE', resolution: 'RISOLVI' },
    result: {
      victory: 'Vittoria!',
      defeat: 'Sconfitta!',
      again: 'Ancora',
      menu: 'Menu',
      share: '📤 Condividi',
      stats: '{boss} · {rounds} round · {score} punti · {stars} stelle',
      defeatStats: '{boss} ha vinto la serata · {rounds} round · {score} punti',
      next: 'Prossimo ospite: {boss}',
      streak: 'Serie giornaliera: {n}'
    },
    share: {
      title: 'Orlog',
      victory: '⚔️ ORLOG — {mode}\n{boss} è stato battuto in {rounds} round · {score} punti · combo migliore ×{combo}',
      defeat: '⚔️ ORLOG — {mode}\n{boss} ha vinto in {rounds} round · {score} punti · combo migliore ×{combo}',
      shared: 'Condiviso!',
      saved: 'PNG salvato',
      cardTitle: 'ORLOG — UN DUELLO VICHINGO AL CALDO',
      victoryShort: 'VITTORIA',
      defeatShort: 'SCONFITTA',
      cardStats: '{mode} · {rounds} round · combo ×{combo}',
      noResult: 'Nessuna battaglia ancora'
    },
    update: { text: 'Una nuova versione ti aspetta', button: 'Aggiorna' },
    dialogue: {
      intro: 'intro',
      taunt: 'taunt',
      hit: 'hit',
      win: 'win',
      lose: 'lose'
    },
    bosses: {
      b1: {
        title: 'La prima panca',
        lore: 'Sven occupa il posto più vicino al fuoco e racconta la storia più vicina al vero. Non ha mai perso un duello che ricorda.',
        intro: ['Sven batte la panca. «Siediti! I dadi sono caldi e l’idromele è freddo.»', '«Una scommessa amichevole, amico. Nessun rancore. Probabilmente.»'],
        taunt: ['«Che dadi audaci! Mi piace come perdi.»', '«Mia nonna tira meglio. Ed è una roccia.»'],
        hit: ['Sven ride nella barba. «Bel tiro!»'],
        win: ['«Un altro round? La prossima te la lascio vincere. Forse.»'],
        lose: ['«Ben colpito! Il fuoco ricorda le belle partite.»']
      },
      b2: {
        title: 'La leggitrice di mappe',
        lore: 'Freydis legge i dadi come legge le coste: pazienza, angoli e un sopracciglio alzato sul tempo.',
        intro: ['Freydis srotola una mappa consumata e la mette da parte. «I dadi conoscono la strada.»', '«Siediti. Prometto di non contare le uscite.»'],
        taunt: ['«Sei a tre svolte da una storia molto carina.»', '«Ho già visto questo tiro. Finisce male per te.»'],
        hit: ['«Bel tratto», ammette. «Ridisegno la mappa.»'],
        win: ['«La costa è mia. Prendi un po’ di pane prima di andare.»'],
        lose: ['«Hai trovato il porto per primo. Ben navigato.»']
      },
      b3: {
        title: 'Il mantello d’orso',
        lore: 'Bjorn indossa una pelle d’orso, un sorriso morbido e la calma di chi non ha mai avuto fretta di mangiare.',
        intro: ['Bjorn avvicina una panca. «C’è posto per uno in più.»', '«L’orso dice che sembri fortunato. Io dico di provarlo.»'],
        taunt: ['«Piano, piccoli dadi. L’orso guarda.»', '«Tiri come uno che ha saltato colazione.»'],
        hit: ['Bjorn sorride. «L’orso l’ha sentita.»'],
        win: ['«Bella partita. La prossima volta il miele è tuo.»'],
        lose: ['«L’orso vorrà la rivincita. Anch’io.»']
      },
      b4: {
        title: 'L’ascia affamata',
        lore: 'L’ascia di Eirik ha un nome, un appetito e nessun tono da interno. Eirik, in compenso, è di ottima compagnia.',
        intro: ['Eirik appoggia l’ascia al muro. «In casa si comporta.»', '«Una partita! Prima che l’ascia si annoi.»'],
        taunt: ['«All’ascia piace la tua sicurezza.»', '«Attento. Morde al terzo tiro.»'],
        hit: ['«Ah! L’ha sentita. Fallo di nuovo.»'],
        win: ['«L’ascia è felice. Puoi tenerti le dita.»'],
        lose: ['«Farà i capricci tutta la notte. Hai giocato bene.»']
      },
      b5: {
        title: 'La regina a tavola',
        lore: 'Sigrid contratta con gli dèi, scambia favori come pane e lascia sempre idromele per una seconda partita.',
        intro: ['Sigrid riempie due boccali. «Una regina dovrebbe conoscere i suoi ospiti.»', '«Scommessa? Preferisco un accordo.»'],
        taunt: ['«Stai negoziando con una mano molto scarsa.»', '«Ho già speso il tuo prossimo favore.»'],
        hit: ['«Audace», dice Sigrid. «Mi piace l’audacia.»'],
        win: ['«Che piacere. Dovremmo farlo ogni inverno.»'],
        lose: ['«Hai contrattato bene. Il prossimo boccale lo offro io.»']
      },
      b6: {
        title: 'Il vecchio ancoraggio',
        lore: 'Ragnar ha dimenticato come si perde, ma non come si versa. Racconta sempre le stesse tre storie, e migliorano ogni volta.',
        intro: ['Ragnar fa scivolare un boccale sul tavolo. «Per la strada.»', '«Un altro duello. Per i vecchi tempi.»'],
        taunt: ['«Ricordo quando i dadi erano più pesanti.»', '«Hai l’aria di una bella storia.»'],
        hit: ['«Bene! Una storia ha bisogno di un bel colpo di scena.»'],
        win: ['«Il mare ricorda. Anch’io.»'],
        lose: ['«Bel finale. Domani lo racconterò male.»']
      },
      b7: {
        title: 'Il paziente',
        lore: 'Ivar parla poco. I dadi sembrano parlare per lui, e sono stranamente bene informati.',
        intro: ['Ivar sposta uno sgabello col piede. «Siediti.»', '«Nessuna fretta. Il fuoco ha tutta la notte.»'],
        taunt: ['«Stai pensando troppo forte.»', '«I dadi me l’hanno già detto.»'],
        hit: ['Ivar annuisce una volta. «Bene.»'],
        win: ['«Pazienza. Un’altra partita?»'],
        lose: ['«Hai visto l’angolo. Io no.»']
      },
      b8: {
        title: 'L’ospite d’inverno',
        lore: 'Skadi porta il freddo sulle scarpe, poi chiude la porta e rende la stanza più calda di prima.',
        intro: ['Skadi scuote la neve dal mantello. «I dadi viaggiano bene d’inverno.»', '«Un duello. Poi una passeggiata nella neve?»'],
        taunt: ['«La tua fortuna si sta ghiacciando ai bordi.»', '«Conosco una scorciatoia verso la tua sconfitta.»'],
        hit: ['«Un tiro caldo», dice sorpresa.'],
        win: ['«La montagna ricorda. Un altro round?»'],
        lose: ['«Sei rimasto al caldo. Il trucco è tutto lì.»']
      },
      b9: {
        title: 'L’ospite del tuono',
        lore: 'Thor arriva con il tuono nella risata, il fango sugli stivali e una storia molto comoda sull’ultimo tiro.',
        intro: ['Thor si lascia cadere sulla panca. «Ho portato i fulmini. E gli snack.»', '«Tiriamo! Le capre guardano.»'],
        taunt: ['«Bel tiretto. Le mie capre sono impressionate.»', '«Non era fortuna. Era un favore. Ne voglio uno anch’io.»'],
        hit: ['Thor ruggisce. «Ecco! Ora è una partita!»'],
        win: ['«Ah! Un’altra? Prometto di usare una mano sola.»'],
        lose: ['«Sei una bella tempesta. Lo dirò a Mjolnir.»']
      },
      b10: {
        title: 'L’ospite che vede tutto',
        lore: 'Odino conosce già il finale. Gioca lo stesso, perché una bella partita merita di essere saputa due volte.',
        intro: ['Odino non alza lo sguardo. «Sei in ritardo di un tiro.»', '«Siediti. Ti ho tenuto un posto e una sorpresa.»'],
        taunt: ['«Ho visto questa mano. È buona. Per me.»', '«Stai per diventare molto interessante.»'],
        hit: ['L’occhio di Odino si illumina. «Imprevisto. Eccellente.»'],
        win: ['«Come avevo visto. Comunque, bella serata.»'],
        lose: ['«Non l’avevo visto. È la cosa migliore dei dadi.»']
      }
    }
  }
};
