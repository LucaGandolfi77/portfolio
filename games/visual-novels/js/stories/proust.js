import {
  say, narr, show, hide, scene, chapter, memory, flag, fx, sfx, effect,
  goto, ending, choice, option, music
} from '../story-kit.js';

export default {
  id: 'proust',
  order: 3,
  number: 'III',
  title: { it: 'Proust', en: 'Proust' },
  subtitle: { it: 'Alla ricerca del tempo perduto', en: 'In Search of Lost Time' },
  blurb: {
    it: 'Una camera da letto, una lanterna magica, un biscotto intinto nel tè. Marcel scopre che il passato non si ricorda: si riaccende.',
    en: 'A bedroom, a magic lantern, a biscuit dipped in tea. Marcel discovers the past is not remembered: it is lit again.'
  },
  kind: { it: 'Adattamento originale da Marcel Proust', en: 'Original adaptation of Marcel Proust' },
  duration: { it: '≈ 9 min', en: '≈ 9 min' },
  cover: './covers/proust.png',
  accent: '#d9b46a',
  scenes: ['bedroom', 'combray', 'salon', 'bois'],
  characters: {
    marcel: { name: { it: 'Marcel', en: 'Marcel' }, color: '#d9b46a' },
    maman: { name: { it: 'Mamma', en: 'Maman' }, color: '#e9a4b8' },
    leonie: { name: { it: 'Zia Léonie', en: 'Aunt Léonie' }, color: '#c9a58c' },
    francoise: { name: { it: 'Françoise', en: 'Françoise' }, color: '#c9c3b8' },
    swann: { name: { it: 'Swann', en: 'Swann' }, color: '#b8b4c9' },
    odette: { name: { it: 'Odette', en: 'Odette' }, color: '#f0a8c8' }
  },
  memories: {
    lanterna: {
      title: { it: 'La lanterna magica', en: 'The Magic Lantern' },
      text: { it: 'Proiettava sulle pareti storie colorate e, per un momento, la camera diventava un mondo più grande.', en: 'It threw coloured stories onto the walls and, for a moment, the bedroom became a larger world.' }
    },
    madeleine: {
      title: { it: 'La madeleine', en: 'The Madeleine' },
      text: { it: 'Un sorso di tè e un boccone di dolce: e Combray intera risalì dal fondo della tazza.', en: 'A sip of tea and a bite of cake: and all of Combray rose from the bottom of the cup.' }
    },
    cattleya: {
      title: { it: 'La cattleya', en: 'The Cattleya' },
      text: { it: '«Fare una cattleya» divenne il loro modo di dire l’amore senza pronunciarlo.', en: '“Doing a cattleya” became their way of saying love without saying the word.' }
    }
  },
  endings: {
    tempo: {
      title: { it: 'Il tempo ritrovato', en: 'Time Regained' },
      text: {
        it: 'Marcel apre il quaderno e scrive la prima frase. Fuori fa ancora buio, ma dentro la stanza tutte le stanze di Combray sono accese. Il tempo perduto non era alle spalle: aspettava, paziente, che qualcuno gli desse una forma.',
        en: 'Marcel opens the notebook and writes the first sentence. Outside it is still dark, but inside the room every room of Combray is lit. Lost time was not behind him: it had been waiting, patiently, for someone to give it a shape.'
      }
    },
    oblio: {
      title: { it: 'Il tempo perduto', en: 'Time Lost' },
      text: {
        it: 'Marcel chiude il quaderno. La madeleine si sbriciola nel piatto, il tè si raffredda. Alcune cose, se non si scrivono subito, tornano a essere soltanto cose. La notte resta gentile, e un po’ più vuota.',
        en: 'Marcel closes the notebook. The madeleine crumbles on the plate, the tea goes cold. Some things, if you do not write them at once, go back to being only things. The night stays gentle, and a little emptier.'
      }
    },
    cattleya: {
      title: { it: 'L’immagine amata', en: 'The Beloved Image' },
      text: {
        it: 'Marcel non scrive di sé: scrive di Swann. E capisce che Swann non ha mai amato Odette, ma l’immagine che lei gli aveva mostrato in una sera di cattleye. È una verità crudele e bellissima. Anche scriverla, in fondo, è un modo di amare.',
        en: 'Marcel does not write about himself: he writes about Swann. And he understands that Swann never loved Odette, but the image she showed him one evening of cattleyas. It is a cruel and beautiful truth. To write it down, in the end, is also a way of loving.'
      }
    }
  },
  defaultEnding: 'tempo',
  labels: {
    start: [
      chapter('01', 'La camera da letto', 'The Bedroom'),
      scene('bedroom'),
      music('night'),
      narr('Per molto tempo sono andato a letto presto. La lanterna magica, posata sulla lampada, accendeva sulle pareti cavalieri e castelli.', 'For a long time I used to go to bed early. The magic lantern, set on top of the lamp, lit knights and castles on the walls.'),
      memory('lanterna'),
      narr('Quella sera la mamma non è ancora salita. Il corridoio è lungo, e il rumore dei suoi passi è il solo orologio della casa.', 'That evening Maman has not come upstairs yet. The corridor is long, and the sound of her steps is the only clock in the house.'),
      show('maman', 'center'),
      say('maman', 'Marcel? Credevo dormissi.', 'Marcel? I thought you were asleep.'),
      say('marcel', 'Aspettavo te.', 'I was waiting for you.'),
      say('maman', 'Devi riposare. Domani andiamo a Combray.', 'You must rest. Tomorrow we go to Combray.'),
      choice('La mamma è sulla soglia, la candela in mano.', 'Maman is at the door, the candle in her hand.', [
        option('Chiedile un bacio. Non riesco a dormire senza.', 'Ask her for a kiss. I cannot sleep without it.', 'bacio', { flag: 'bacio' }),
        option('Fingi di dormire. Non vuoi essere un bambino.', 'Pretend to sleep. You do not want to be a child.', 'orgoglio', { flag: 'orgoglio' })
      ])
    ],

    bacio: [
      say('maman', 'E sia. Solo uno, poi sotto le coperte.', 'Very well. Just one, then under the covers.'),
      say('marcel', 'È come una promessa.', 'It is like a promise.'),
      say('maman', 'Le promesse si mantengono domani, non stanotte. Buonanotte, piccolo mio.', 'Promises are kept tomorrow, not tonight. Goodnight, my little one.'),
      narr('Il bacio è una piccola ostia di pace. La porta si chiude piano. Nel buio, la lanterna magica continua a proiettare castelli.', 'The kiss is a small wafer of peace. The door closes softly. In the dark, the magic lantern keeps projecting castles.'),
      goto('mattina')
    ],

    orgoglio: [
      say('marcel', 'Sì, mamma. Buonanotte.', 'Yes, Maman. Goodnight.'),
      narr('La porta si chiude. Resti sveglio, con gli occhi aperti nel buio, e ascolti i passi allontanarsi.', 'The door closes. You stay awake, eyes open in the dark, listening to the steps move away.'),
      say('maman', 'Se non dormi, chiamami. Anche solo per dire che hai paura del buio.', 'If you cannot sleep, call me. Even just to say you are afraid of the dark.'),
      narr('Non la chiami. È la prima volta che scegli di restare solo, e la stanza sembra più grande di ieri.', 'You do not call her. It is the first time you choose to stay alone, and the room feels bigger than yesterday.'),
      goto('mattina')
    ],

    mattina: [
      chapter('02', 'Combray', 'Combray'),
      scene('combray'),
      music('garden'),
      narr('Combray è un giardino dopo la pioggia, una chiesa con la guglia aguzza e una tavola apparecchiata all’ombra.', 'Combray is a garden after rain, a church with a pointed spire and a table set in the shade.'),
      show('leonie', 'left'),
      show('francoise', 'right'),
      say('leonie', 'Françoise, il tè è troppo caldo. E la madeleine non è abbastanza grande.', 'Françoise, the tea is too hot. And the madeleine is not big enough.'),
      say('francoise', 'Signora, la madeleine è uguale a tutte le altre madeleine del mondo.', 'Madame, this madeleine is the same as every other madeleine in the world.'),
      say('leonie', 'Allora il mondo sbaglia.', 'Then the world is wrong.'),
      hide(['leonie', 'francoise']),
      narr('Intingi la madeleine nel tè. Il sapore è familiare e, insieme, nuovo. Qualcosa si apre nel petto.', 'You dip the madeleine into the tea. The taste is familiar and, at once, new. Something opens in your chest.'),
      memory('madeleine'),
      narr('Rivedi la casa di via Roma, il giardino, il campanile: Combray intera esce dalla tazza e si siede accanto a te.', 'You see the house on Via Roma again, the garden, the bell tower: all of Combray climbs out of the cup and sits down beside you.'),
      show('swann', 'right'),
      say('swann', 'Buongiorno, Marcel. Vedo che la madeleine produce ancora miracoli.', 'Good morning, Marcel. I see the madeleine still works miracles.'),
      say('marcel', 'Signor Swann! Raccontatemi Parigi.', 'Mr Swann! Tell me about Paris.'),
      show('maman', 'left'),
      say('maman', 'Marcel, non fare domande indiscrete.', 'Marcel, do not ask indiscreet questions.'),
      say('swann', 'Al contrario. Le domande dei ragazzi sono le uniche a cui valga la pena rispondere.', 'On the contrary. Children’s questions are the only ones worth answering.'),
      choice('Cosa chiedi a Swann?', 'What do you ask Swann?', [
        option('Com’è la vita a Parigi?', 'What is life like in Paris?', 'swann_parigi', { flag: 'parigi' }),
        option('Che cos’è l’amore?', 'What is love?', 'swann_amore', { flag: 'amore' })
      ])
    ],

    swann_parigi: [
      say('swann', 'Parigi è una città di maschere, Marcel. A pranzo si finge di essere qualcuno, a cena si finge di essere qualcun altro.', 'Paris is a city of masks, Marcel. At lunch one pretends to be someone, at dinner one pretends to be someone else.'),
      say('swann', 'Ma ci sono momenti di verità. Di solito li trovi in un quadro, o in una frase musicale.', 'But there are moments of truth. Usually you find them in a painting, or in a musical phrase.'),
      say('marcel', 'E io come faccio a riconoscerli?', 'And how do I recognise them?'),
      say('swann', 'Non lo fai. Ti riconoscono loro.', 'You do not. They recognise you.'),
      goto('salone')
    ],

    swann_amore: [
      say('swann', 'L’amore? È una malattia piacevole e crudele, Marcel. Comincia con uno sguardo, una parola, una cattleya.', 'Love? It is a pleasant, cruel illness, Marcel. It begins with a look, a word, a cattleya.'),
      say('marcel', 'E poi?', 'And then?'),
      say('swann', 'E poi si soffre. Ma non amare è non vivere. Scegli tu quale dei due sia peggio.', 'And then one suffers. But not to love is not to live. You choose which of the two is worse.'),
      goto('salone')
    ],

    salone: [
      chapter('03', 'Il salone', 'The Salon'),
      scene('salon'),
      music('salon'),
      show('swann', 'left'),
      show('odette', 'right'),
      narr('La sera, il salone è una scatola di velluto e luce gialla. Odette è seduta accanto al camino, una cattleya tra le dita.', 'In the evening, the salon is a box of velvet and yellow light. Odette sits by the fireplace, a cattleya between her fingers.'),
      say('odette', 'Signor Swann, la sua cattleya è storta. Mi permette?', 'Mr Swann, your cattleya is crooked. May I?'),
      say('swann', 'Come vuole, signora.', 'As you wish, Madame.'),
      narr('Lei si avvicina per sistemare il fiore. Il profumo delle cattleye si mescola al suo. Swann smette di respirare per un istante.', 'She leans closer to adjust the flower. The scent of the cattleyas mingles with hers. Swann stops breathing for a moment.'),
      memory('cattleya'),
      say('odette', 'Ecco. Adesso è perfetta.', 'There. Now it is perfect.'),
      say('swann', 'Non lo era prima?', 'Was it not before?'),
      say('odette', 'Prima era soltanto un fiore. Adesso è un fiore che qualcuno ha guardato.', 'Before it was only a flower. Now it is a flower someone has looked at.'),
      narr('Ai piedi del pianoforte, una frase di Vinteuil sale nell’aria: cinque note che sembrano dire tutto quello che Swann non riesce a dire.', 'At the foot of the piano, a phrase by Vinteuil rises into the air: five notes that seem to say everything Swann cannot say.'),
      hide(['swann', 'odette']),
      goto('bois')
    ],

    bois: [
      scene('bois'),
      music('dusk'),
      narr('Qualche sera dopo, il Bois de Boulogne è un acquerello di nebbia. La carrozza di Swann aspetta sotto gli alberi.', 'A few evenings later, the Bois de Boulogne is a watercolour of mist. Swann’s carriage waits under the trees.'),
      show('swann', 'left'),
      show('odette', 'right'),
      say('odette', 'Perché mi guardate così, Charles?', 'Why do you look at me like that, Charles?'),
      say('swann', 'Perché vorrei fermare questo momento. E non so come si fa.', 'Because I want to stop this moment. And I do not know how.'),
      say('odette', 'Allora non lo fermate. Ricordatelo.', 'Then do not stop it. Remember it.'),
      narr('Swann capisce che il ricordo sarà più forte della sera stessa. Forse è già un ricordo, mentre accade.', 'Swann understands that the memory will be stronger than the evening itself. Perhaps it is already a memory while it happens.'),
      hide(['swann', 'odette']),
      goto('quaderno')
    ],

    quaderno: [
      scene('bedroom'),
      music('night'),
      narr('Anni dopo, la stessa camera, la stessa lampada. Marcel tiene un quaderno chiuso sulle ginocchia. La madeleine non c’è più, ma il suo sapore sì.', 'Years later, the same room, the same lamp. Marcel holds a closed notebook on his knees. The madeleine is gone, but its taste is not.'),
      say('marcel', 'Se scrivo, il tempo torna. Se non scrivo, resta soltanto il rumore della pioggia.', 'If I write, time returns. If I do not write, only the sound of the rain remains.'),
      choice('Il quaderno è ancora chiuso. La penna è accanto.', 'The notebook is still closed. The pen is next to it.', [
        option('Scrivi la prima frase. Il tempo ritrovato.', 'Write the first sentence. Time regained.', 'fine_tempo'),
        option('Chiudi il quaderno. Lascia andare il tempo.', 'Close the notebook. Let time go.', 'fine_oblio'),
        option('Scrivi di Swann. Di un amore che era un’immagine.', 'Write about Swann. About a love that was an image.', 'fine_cattleya', { needFlag: 'amore', lockText: { it: 'Non hai chiesto a Swann che cos’è l’amore.', en: 'You never asked Swann what love is.' } })
      ])
    ],

    fine_tempo: [
      narr('La penna tocca la carta. Per molto tempo sono andato a letto presto, e ora finalmente so perché.', 'The pen touches the paper. For a long time I used to go to bed early, and now at last I know why.'),
      ending('tempo')
    ],

    fine_oblio: [
      narr('Chiudi il quaderno. La lampada fa un piccolo scoppio e la stanza torna a essere soltanto una stanza.', 'You close the notebook. The lamp gives a small pop and the room goes back to being only a room.'),
      ending('oblio')
    ],

    fine_cattleya: [
      scene('bois'),
      narr('Scrivi di una carrozza nella nebbia, di una cattleya storta e di due persone che si sono amate per un istante prima di diventare ricordo.', 'You write about a carriage in the mist, a crooked cattleya, and two people who loved each other for an instant before becoming memory.'),
      ending('cattleya')
    ]
  }
};
