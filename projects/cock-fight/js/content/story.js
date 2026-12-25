/* The Dawn Cup: story scenes, rival lines and the ending. {me} is the player's rooster. */
const L = (it, en) => ({ it, en });

/** Order in which rivals are met (the player's own rooster is skipped). Bout 5 is always Re Corona. */
export const RIVAL_ORDER = ['kiki', 'duchessa', 'bruno', 'nebbia', 'ovidio', 'rocco', 'pepe'];
export const BOUTS = 5;
export const VENUE_OF_BOUT = ['barn', 'barn', 'square', 'square', 'hill'];
export const VENUES = {
  barn: { name: L('Il Fienile', 'The Barn'), theme: {} },
  square: { name: L('Piazza della Chioccia', 'Mother Hen Square'), theme: { sky: '#4a3a6a', hemi: 1.0, sun: 1.4, sunColor: 0xffc890 } },
  hill: { name: L('Colle dell’Alba', 'Dawn Hill'), theme: { sky: '#ffd6a0', hemi: 1.6, sun: 2.6 } },
};

export function rivalsFor(playerId) {
  return RIVAL_ORDER.filter((id) => id !== playerId).slice(0, BOUTS - 1).concat('corona');
}

export const RIVAL_LINES = {
  pepe: { pre: L('Ho tirato pugni ai sacchi di mangime per tutta l’estate. Tu sei solo un sacco che parla!', 'I punched feed sacks all summer. You are just a sack that talks!'),
          win: L('Che colpo! Va bene, va bene: il sacco eri tu ma il pugno era il mio... no, aspetta.', 'What a hit! Fine, fine: you were the sack and I was... no, wait.'),
          lose: L('Rialzati, campione. Anch’io sono caduto mille volte dal trespolo.', 'Get up, champ. I fell off my perch a thousand times too.') },
  duchessa: { pre: L('En garde! Ti avverto: il mio becco arriva prima che tu finisca di pensare.', 'En garde! Fair warning: my beak arrives before you finish thinking.'),
          win: L('Touché... Un gentiluomo non lo direbbe, ma mi hai spettinata.', 'Touché... A gentleman would not say it, but you ruffled me.'),
          lose: L('Troppo lento, mon cher. Torna quando saprai schivare un complimento.', 'Too slow, mon cher. Come back when you can dodge a compliment.') },
  bruno: { pre: L('Bruno solleva fieno. Bruno solleva anche te. Poi Bruno fa merenda.', 'Bruno lifts hay. Bruno lifts you too. Then Bruno has a snack.'),
          win: L('Bruno... è per terra? Bruno è per terra. Bruno ti rispetta.', 'Bruno... is on the floor? Bruno is on the floor. Bruno respects you.'),
          lose: L('Bruno vince! Bruno ti offre metà merenda. Solo metà.', 'Bruno wins! Bruno offers you half his snack. Only half.') },
  kiki: { pre: L('Ciao ciao ciao! Facciamo a chi è più veloce? Io! Ho già vinto! Iniziamo?', 'Hi hi hi! Who is faster? Me! I already won! Shall we start?'),
          win: L('Wow! Mi hai presa! Nessuno mi prende mai! Rifacciamo? Rifacciamo!', 'Wow! You caught me! Nobody ever catches me! Again? Again!'),
          lose: L('Zip zap! Troppo lento! Ma sei simpatico, ti aspetto alla rivincita!', 'Zip zap! Too slow! But you are nice, I will wait for the rematch!') },
  ovidio: { pre: L('Il chicco che vola più alto è quello che il vento non vede arrivare. Mostrami il tuo vento.', 'The grain that flies highest is the one the wind never sees coming. Show me your wind.'),
          win: L('Ah. Lo studente supera il maestro, e il maestro va a farsi una camomilla.', 'Ah. The student surpasses the master, and the master goes for a camomile tea.'),
          lose: L('Hai fretta, piccolo. La fretta è un colpo potente: si vede arrivare da lontano.', 'You are in a hurry, little one. Hurry is a heavy swing: you see it coming from afar.') },
  rocco: { pre: L('Signore e signori, polli e pulcini! Stasera il ciuffo più alto della Valle... cioè io!', 'Ladies and gentlemen, hens and chicks! Tonight, the tallest quiff in the Valley... that is me!'),
          win: L('Il pubblico... applaude te? Va bene. Ma il ciuffo resta il più alto.', 'The crowd... cheers for you? Fine. But the quiff is still the tallest.'),
          lose: L('Grazie, grazie! Siete un pubblico meraviglioso! E tu un ottimo comprimario!', 'Thank you, thank you! You are a wonderful crowd! And you a fine sidekick!') },
  nebbia: { pre: L('...', '...'),
          win: L('...bene. Hai visto oltre la nebbia.', '...good. You saw through the fog.'),
          lose: L('Non mi hai vista arrivare. Nessuno mi vede mai arrivare.', 'You did not see me coming. Nobody ever does.') },
  corona: { pre: L('Dieci Coppe. Dieci albe. Mostrami se sei tu quello che aspettavo, o solo un altro mattino qualunque.', 'Ten Cups. Ten dawns. Show me if you are the one I have been waiting for, or just another ordinary morning.'),
          win: L('Finalmente. Il sole sorge anche senza di me... e oggi sorge per te.', 'At last. The sun rises without me too... and today it rises for you.'),
          lose: L('Non ancora, giovane. Allenati, e torna quando il cielo sarà più chiaro.', 'Not yet, youngster. Train, and come back when the sky is brighter.') },
};

export const SCENES = {
  intro: { art: 'story_intro', title: L('La Coppa dell’Alba', 'The Dawn Cup'),
    text: L('Ogni anno, a Valle Chioccia, i galli più vanitosi e sportivi si sfidano per la Coppa dell’Alba: chi la vince canta per primo, ogni mattina, per un anno intero. Da dieci anni la Coppa ha un solo padrone: Re Corona. Quest’anno {me} si è iscritto con una borraccia, un sogno e nessun piano.',
            'Every year in Mother Hen Valley the vainest, sportiest roosters compete for the Dawn Cup: whoever wins it crows first, every morning, for a whole year. For ten years the Cup has had one owner: King Corona. This year {me} signed up with a water bottle, a dream and no plan at all.') },
  barn: { art: 'story_barn', title: L('Le qualificazioni al Fienile', 'Qualifiers at the Barn'),
    text: L('Il Fienile è pieno di pulcini con i cartelli fatti a mano. Nonna Chioccia, che arbitra da quarant’anni, fischia due volte: «Niente becchi negli occhi, niente pianti, e chi va al tappeto si rialza e stringe l’ala all’altro.»',
            'The Barn is packed with chicks waving hand-made signs. Granny Hen, who has refereed for forty years, whistles twice: “No beaks in the eyes, no crying, and whoever hits the mat gets up and shakes the other’s wing.”') },
  square: { art: 'story_square', title: L('Semifinali in Piazza', 'Semi-finals in the Square'),
    text: L('Le voci corrono più veloci di Kiki: {me} è arrivato alle semifinali! In Piazza della Chioccia si accendono le lanterne e il fornaio regala biscotti a forma di gallo. Qualcuno, dal tetto più alto, osserva in silenzio con una corona in testa.',
            'Word travels faster than Kiki: {me} has reached the semi-finals! In Mother Hen Square the lanterns light up and the baker hands out rooster-shaped biscuits. Someone on the highest roof watches in silence, wearing a crown.') },
  final: { art: 'story_intro', title: L('La finale sul Colle', 'The Final on the Hill'),
    text: L('Prima dell’alba, sul Colle, l’aria sa di erba bagnata. Re Corona aspetta sul ring con gli occhi chiusi. «Tutti vogliono la mia Coppa» dice senza girarsi. «Nessuno si chiede perché io la tenga ancora.»',
            'Before dawn on the Hill the air smells of wet grass. King Corona waits in the ring with his eyes closed. “Everyone wants my Cup,” he says without turning. “Nobody asks why I still keep it.”') },
  ending: { art: 'story_end', title: L('Un nuovo canto', 'A new song'),
    text: L('Re Corona si rialza, si sistema le piume e si toglie la corona. «Dieci anni a cantare per primo. Sai quanto è faticoso svegliarsi prima del sole? Aspettavo qualcuno abbastanza testardo da prendere il mio posto.» Il sole spunta dal colle. {me} gonfia il petto, apre il becco... e la Valle si sveglia con un canto nuovo, un po’ stonato e bellissimo.',
            'King Corona gets up, smooths his feathers and takes off his crown. “Ten years crowing first. Do you know how tiring it is to wake before the sun? I was waiting for someone stubborn enough to take my place.” The sun peeks over the hill. {me} puffs out their chest, opens their beak... and the Valley wakes to a new song, a little off-key and beautiful.') },
};

export const CREDITS = [
  L('Cockpit Arena — la lega di wrestling del pollaio', 'Cockpit Arena — the barnyard wrestling league'),
  L('Galli, arene, animazioni e illustrazioni: generati con script Blender', 'Roosters, venues, animations and pictures: generated with Blender scripts'),
  L('Musica ed effetti: sintetizzati in tempo reale con WebAudio', 'Music and sound: synthesised live with WebAudio'),
  L('Nessun gallo è stato maltrattato: qui si allenano, si pavoneggiano e si stringono l’ala.', 'No rooster was harmed: here they train, show off and shake wings.'),
  L('Grazie per aver giocato!', 'Thanks for playing!'),
];

export const GRANNY_TIPS = [
  L('Un cerchio giallo si para con la Guardia. Uno rosso si schiva quando si chiude.', 'A yellow ring is blocked with Guard. A red one is dodged as it closes.'),
  L('Schiva all’ultimo momento: Contro! e il colpo dopo vale molto di più.', 'Dodge at the last moment: Counter! and your next hit is worth much more.'),
  L('Un Rapido interrompe un Potente che si sta caricando.', 'A Jab interrupts a Heavy that is still winding up.'),
  L('Se resti senza fiato non puoi schivare: respira un attimo in guardia.', 'Out of breath you cannot dodge: catch it for a moment behind your guard.'),
  L('La Posa riempie la barra speciale, ma ti lascia scoperto.', 'Posing fills the special meter, but leaves you open.'),
  L('Le mosse speciali rosa non si parano: si schivano.', 'Pink specials cannot be blocked: dodge them.'),
];
