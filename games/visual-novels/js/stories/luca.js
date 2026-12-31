import {
  say, narr, show, hide, scene, chapter, memory, flag, fx, sfx, effect,
  goto, ending, branch, choice, option, music
} from '../story-kit.js';

export default {
  id: 'luca',
  order: 5,
  number: 'V',
  title: { it: 'Luca: A Study in Ego', en: 'Luca: A Study in Ego' },
  subtitle: { it: 'Studio sull’ego', en: 'A Study in Ego' },
  blurb: {
    it: 'Uno specchio, una stanza buia e un riflesso che parla troppo bene di te. Per uscire dall’ego bisogna prima guardarlo in faccia.',
    en: 'A mirror, a dark room, and a reflection that speaks too well of you. To leave the ego you first have to look it in the face.'
  },
  kind: { it: 'Storia originale', en: 'Original story' },
  duration: { it: '≈ 8 min', en: '≈ 8 min' },
  cover: './covers/luca.png',
  accent: '#ff5b5b',
  scenes: ['mirror', 'childhood', 'youth', 'chaos'],
  characters: {
    luca: { name: { it: 'Luca', en: 'Luca' }, color: '#d7dfea' },
    riflesso: { name: { it: 'Il Riflesso', en: 'The Reflection' }, color: '#ff5b5b' },
    mondo: { name: { it: 'Il Mondo', en: 'The World' }, color: '#8c96a8' }
  },
  memories: {
    specchio: {
      title: { it: 'Lo specchio', en: 'The Mirror' },
      text: { it: 'Uno specchio non è una porta. Ma se lo guardi abbastanza a lungo, dimentichi di essere tu quello che sta di qua.', en: 'A mirror is not a door. But if you stare long enough, you forget that you are the one standing on this side.' }
    },
    voce: {
      title: { it: 'La voce degli altri', en: 'The Voice of Others' },
      text: { it: '«Luca, ci stai ferendo.» Non era un attacco. Era qualcuno che restava ancora ad ascoltare.', en: '“Luca, you are hurting us.” It was not an attack. It was someone still willing to listen.' }
    },
    crepa: {
      title: { it: 'La prima crepa', en: 'The First Crack' },
      text: { it: 'Nel vetro si allargò una linea sottile. Per la prima volta, il riflesso non sorrideva più.', en: 'A thin line widened across the glass. For the first time, the reflection was not smiling anymore.' }
    }
  },
  endings: {
    redenzione: {
      title: { it: 'Lo specchio rotto', en: 'The Broken Mirror' },
      text: {
        it: 'Luca colpì il vetro con il palmo. Non fu un gesto eroico: si tagliò, imprecò, ebbe paura. Poi aprì la finestra e chiamò il primo numero della rubrica. «Ciao. Sì, sono io. Volevo chiederti scusa.» Il mondo rispose, imperfetto e reale.',
        en: 'Luca struck the glass with the flat of his hand. It was not heroic: he cut himself, swore, was afraid. Then he opened the window and called the first number in his contacts. “Hi. Yes, it’s me. I wanted to apologise.” The world answered, imperfect and real.'
      }
    },
    accordo: {
      title: { it: 'Il patto', en: 'The Bargain' },
      text: {
        it: 'Luca non ruppe lo specchio. Lo pulì, fino a vedersi meglio. «Non sei tutto», disse al riflesso. «Sei una parte. E da oggi scegliamo insieme.» Il riflesso non sparì. Sorrise soltanto, come chi finalmente ha trovato un altro con cui dividere il peso.',
        en: 'Luca did not break the mirror. He cleaned it, until he could see himself better. “You are not everything,” he told the reflection. “You are a part. And from now on we choose together.” The reflection did not disappear. It only smiled, like someone who has finally found another to share the weight.'
      }
    },
    solipsismo: {
      title: { it: 'Una folla di uno', en: 'A Crowd of One' },
      text: {
        it: 'Luca restò nella stanza. Il riflesso gli teneva compagnia: parlava, approvava, brillava. Fuori, la città continuò a vivere senza di lui. Dentro, il vetro non si crepò mai più. Era tutto perfetto. Era tutto suo.',
        en: 'Luca stayed in the room. The reflection kept him company: it spoke, approved, shone. Outside, the city went on living without him. Inside, the glass never cracked again. It was all perfect. It was all his.'
      }
    }
  },
  defaultEnding: 'redenzione',
  labels: {
    start: [
      chapter('01', 'Lo specchio', 'The Mirror'),
      scene('mirror'),
      music('mirror'),
      narr('La stanza è quasi buia. Solo lo specchio tiene la luce, come se l’avesse rubata alla strada.', 'The room is almost dark. Only the mirror holds the light, as if it had stolen it from the street.'),
      show('luca', 'left'),
      show('riflesso', 'right'),
      say('luca', 'Chi sei tu?', 'Who are you?'),
      say('riflesso', 'Sono te. O meglio: sono quello che ami di più.', 'I am you. Or rather: I am the one you love most.'),
      say('luca', 'Non capisco.', 'I don’t understand.'),
      say('riflesso', 'Certo che capisci. Ripercorriamo i passi della tua grandezza.', 'Of course you do. Let us retrace the steps of your greatness.'),
      memory('specchio'),
      choice('Il riflesso ti porge una mano che non esce dal vetro.', 'The reflection holds out a hand that never leaves the glass.', [
        option('Torna all’infanzia.', 'Go back to childhood.', 'infanzia'),
        option('Vai direttamente alla giovinezza.', 'Go straight to youth.', 'giovinezza')
      ])
    ],

    infanzia: [
      chapter('02', 'Il bambino', 'The Child'),
      scene('childhood'),
      music('child'),
      narr('La stanza profuma di matita e merenda. I giocattoli sono disposti in fila come sudditi.', 'The room smells of pencils and afternoon snacks. The toys are lined up like subjects.'),
      show('riflesso', 'right'),
      say('riflesso', 'Eravamo piccoli. Il mondo era un buffet e tu eri l’unico ospite.', 'We were small. The world was a buffet and you were the only guest.'),
      show('luca', 'left'),
      say('luca', 'Il mio treno! È mio!', 'My train! It’s mine!'),
      say('mondo', 'Luca, condividi i giocattoli. Anche gli altri vogliono giocare.', 'Luca, share the toys. The others want to play too.'),
      say('luca', 'Se lo presto, poi non torna più.', 'If I lend it, it won’t come back.'),
      say('riflesso', 'Esatto. Perché dovresti dividere la tua luce con le ombre?', 'Exactly. Why should you share your light with the shadows?'),
      say('mondo', 'Luca, ci stai ferendo.', 'Luca, you’re hurting us.'),
      memory('voce'),
      choice('Il treno trema nelle tue mani.', 'The train trembles in your hands.', [
        option('Mettilo sul tavolo, vicino agli altri.', 'Put it on the table, next to the others.', 'infanzia_ascolta', { flag: 'ascolto' }),
        option('Stringilo ancora più forte.', 'Hold it tighter.', 'infanzia_ego', { flag: 'ego' })
      ])
    ],

    infanzia_ascolta: [
      say('luca', 'Va bene. Ma giochiamo insieme.', 'Fine. But we play together.'),
      say('riflesso', 'Debolezza.', 'Weakness.'),
      say('luca', 'Forse. Però il treno corre di più in due.', 'Maybe. But the train runs faster with two.'),
      hide(['luca', 'riflesso']),
      goto('giovinezza')
    ],

    infanzia_ego: [
      say('luca', 'No! È mio!', 'No! It’s mine!'),
      narr('Gli altri bambini si allontanano. Il riflesso sorride. Il treno, da solo, non corre.', 'The other children drift away. The reflection smiles. The train, alone, does not run.'),
      hide(['luca', 'riflesso']),
      goto('giovinezza')
    ],

    giovinezza: [
      chapter('03', 'Lo studio', 'The Study'),
      scene('youth'),
      music('city'),
      narr('La luce è fredda, gli schermi sono accesi. Fuori, la città si muove senza chiederti il permesso.', 'The light is cold, the screens are on. Outside, the city moves without asking your permission.'),
      show('luca', 'left'),
      show('riflesso', 'right'),
      say('riflesso', 'Poi sei cresciuto. E il tuo ego è cresciuto con te.', 'Then you grew up. And your ego grew with you.'),
      say('luca', 'Volevo essere il migliore. In tutto.', 'I wanted to be the best. At everything.'),
      say('riflesso', 'Non il migliore. L’unico.', 'Not the best. The only one.'),
      say('mondo', 'Luca, ci stai ferendo. Non ti importa di nessuno?', 'Luca, you’re hurting us. Don’t you care about anyone?'),
      say('luca', 'Mi importa della perfezione. Voi siete imperfetti.', 'I care about perfection. You are imperfect.'),
      say('riflesso', 'La solitudine è il prezzo dell’eccellenza, dicevi.', 'Solitude is the price of excellence, you used to say.'),
      narr('Sul banco c’è una foto di gruppo. Il tuo volto è stato ritagliato e incollato al centro, più grande degli altri.', 'On the desk there is a group photo. Your face has been cut out and pasted in the middle, larger than the others.'),
      choice('Il riflesso indica la foto.', 'The reflection points at the photo.', [
        option('Ascolta la voce fuori dalla porta.', 'Listen to the voice outside the door.', 'giovinezza_ascolta', { flag: 'ascolto' }),
        option('Chiudi la porta.', 'Close the door.', 'giovinezza_ego', { flag: 'ego' })
      ])
    ],

    giovinezza_ascolta: [
      say('luca', 'Forse... ho sbagliato qualcosa.', 'Maybe... I got something wrong.'),
      say('riflesso', 'Non dirlo. Non a me.', 'Don’t say it. Not to me.'),
      say('luca', 'Proprio a te. Sei l’unico che non se ne va.', 'Especially to you. You’re the only one who never leaves.'),
      memory('voce'),
      hide(['luca', 'riflesso']),
      goto('caos')
    ],

    giovinezza_ego: [
      narr('La porta si chiude. Gli schermi riflettono la tua faccia e basta. Nessun altro rumore.', 'The door closes. The screens reflect your face and nothing else. No other sound.'),
      hide(['luca', 'riflesso']),
      goto('caos')
    ],

    caos: [
      chapter('04', 'La follia', 'The Madness'),
      scene('chaos'),
      music('chaos'),
      sfx('glass'),
      narr('Il pavimento si inclina. I vetri galleggiano come pesci fermi. In mezzo a tutto, lo specchio si crepa.', 'The floor tilts. Shards float like motionless fish. In the middle of it all, the mirror cracks.'),
      memory('crepa'),
      show('luca', 'left'),
      show('riflesso', 'right'),
      say('riflesso', 'Ed eccoci qui. La follia.', 'And here we are. Madness.'),
      say('luca', 'Sento le voci. O sono solo i miei pensieri che rimbalzano troppo forte?', 'I hear voices. Or is it just my thoughts bouncing too loudly?'),
      say('riflesso', 'È il suono del tuo genio che collassa su se stesso.', 'It is the sound of your genius collapsing into itself.'),
      say('luca', 'Ho costruito castelli in aria.', 'I built castles in the air.'),
      say('riflesso', 'E hai bruciato i ponti per arrivarci.', 'And you burned the bridges to get there.'),
      say('luca', 'Sono solo?', 'Am I alone?'),
      say('riflesso', 'Sei con me. E io sono te. Siamo una folla di uno.', 'You are with me. And I am you. We are a crowd of one.'),
      say('riflesso', 'Il mondo là fuori esiste davvero? O è solo una proiezione della tua mente?', 'Does the world out there really exist? Or is it only a projection of your mind?'),
      say('mondo', 'Luca. Siamo qui. Respira.', 'Luca. We are here. Breathe.'),
      choice('Il vetro è a un passo dalle tue mani.', 'The glass is one step from your hands.', [
        option('Rompi lo specchio. Esci dalla stanza.', 'Break the mirror. Leave the room.', 'fine_redenzione'),
        option('Parlagli come a un pari. Non come a un dio.', 'Speak to it as an equal. Not as a god.', 'fine_accordo', { needFlag: 'ascolto', lockText: { it: 'Non hai mai ascoltato la voce degli altri.', en: 'You never listened to the voice of others.' } }),
        option('Seguilo fino in fondo. Solo tu esisti.', 'Follow it to the end. Only you exist.', 'fine_solipsismo')
      ])
    ],

    fine_redenzione: [
      narr('Il vetro si rompe in mille specchi più piccoli. In ognuno c’è un pezzo di te, e per la prima volta nessuno ti dice cosa fare.', 'The glass breaks into a thousand smaller mirrors. In each one there is a piece of you, and for the first time none of them tells you what to do.'),
      ending('redenzione')
    ],

    fine_accordo: [
      narr('Posi la mano sul vetro. Il riflesso fece lo stesso. Non era più un muro: era un confine, e i confini si possono attraversare.', 'You rest your hand on the glass. The reflection did the same. It was no longer a wall: it was a border, and borders can be crossed.'),
      ending('accordo')
    ],

    fine_solipsismo: [
      narr('Il riflesso ti prese la mano. La stanza si fece perfetta. Fuori, la città continuò a esistere senza chiederti niente.', 'The reflection took your hand. The room became perfect. Outside, the city went on existing without asking anything of you.'),
      ending('solipsismo')
    ]
  }
};
