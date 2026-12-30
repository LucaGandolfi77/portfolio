import {
  say, narr, show, hide, scene, chapter, memory, flag, fx, sfx, effect,
  goto, ending, branch, choice, option, music
} from '../story-kit.js';

export default {
  id: 'karamazov',
  order: 4,
  number: 'IV',
  title: { it: 'I Fratelli Karamazov', en: 'The Brothers Karamazov' },
  subtitle: { it: 'Se Dio non esiste, tutto è permesso?', en: 'If God does not exist, is everything permitted?' },
  blurb: {
    it: 'Un monastero, una casa piena di debiti e una notte di neve. Alëša ascolta tre fratelli, un padre e una domanda che non lascia dormire.',
    en: 'A monastery, a house full of debts and a snowy night. Alyosha listens to three brothers, a father, and a question that will not let anyone sleep.'
  },
  kind: { it: 'Adattamento originale da Fëdor Dostoevskij', en: 'Original adaptation of Fyodor Dostoevsky' },
  duration: { it: '≈ 12 min', en: '≈ 12 min' },
  cover: './covers/karamazov.png',
  accent: '#d98b6a',
  scenes: ['monastery', 'house', 'snow', 'court'],
  characters: {
    alyosha: { name: { it: 'Alëša', en: 'Alyosha' }, color: '#f2d68a' },
    ivan: { name: { it: 'Ivan', en: 'Ivan' }, color: '#9fc4ff' },
    dmitri: { name: { it: 'Dmitri', en: 'Dmitri' }, color: '#ff8f7a' },
    fdor: { name: { it: 'Fëdor', en: 'Fyodor' }, color: '#e06a6a' },
    zosima: { name: { it: 'Starec Zosima', en: 'Elder Zosima' }, color: '#e6dfd0' },
    grushenka: { name: { it: 'Grušenka', en: 'Grushenka' }, color: '#f08aad' },
    smerdyakov: { name: { it: 'Smerdjakov', en: 'Smerdyakov' }, color: '#b8b4b0' }
  },
  memories: {
    inchino: {
      title: { it: 'L’inchino di Zosima', en: 'Zosima’s Bow' },
      text: { it: 'Lo starec si era inchinato fino a terra davanti a Dmitri. «Mi inchino alla grande sofferenza che ti attende.»', en: 'The elder had bowed to the ground before Dmitri. “I bow to the great suffering that awaits you.”' }
    },
    domanda: {
      title: { it: 'La domanda di Ivan', en: 'Ivan’s Question' },
      text: { it: '«Se Dio non esiste, tutto è permesso?» «Non l’ho mai detto», rispose Ivan. «Forse l’hai solo pensato.»', en: '“If God does not exist, is everything permitted?” “I never said that,” Ivan answered. “Perhaps you only thought it.”' }
    },
    pietra: {
      title: { it: 'La pietra di Dmitri', en: 'Dmitri’s Stone' },
      text: { it: '«Ricordati di questa pietra, Alëša. Da qui comincia il mio nuovo inizio.»', en: '“Remember this stone, Alyosha. My new beginning starts here.”' }
    },
    smerdy: {
      title: { it: 'La porta socchiusa', en: 'The Half-Open Door' },
      text: { it: '«Un uomo intelligente può far sembrare un delitto un incidente», disse Smerdjakov. «Basta che qualcun altro non chiuda la porta.»', en: '“A clever man can make a murder look like an accident,” said Smerdyakov. “He only needs someone else to leave the door open.”' }
    }
  },
  endings: {
    verita: {
      title: { it: 'La verità detta', en: 'Truth Told' },
      text: {
        it: 'Alëša salì al banco e raccontò tutto: la sera in casa, la porta socchiusa, la pietra, la domanda di Ivan. Non salvò Dmitri dalla condanna. Ma qualcosa, in quella sala, smise di mentire. E il mattino dopo, nel cortile, Alëša seppe che anche una verità inutile può essere un pane.',
        en: 'Alyosha took the stand and told everything: the evening at the house, the half-open door, the stone, Ivan’s question. He did not save Dmitri from the verdict. But something in that room stopped lying. And the next morning, in the yard, Alyosha knew that even a useless truth can be bread.'
      }
    },
    fratello: {
      title: { it: 'Il fratello', en: 'The Brother' },
      text: {
        it: 'Alëša non salì al banco. Restò accanto a Dmitri, e quando le guardie lo portarono via, gli tenne la mano fin dove fu possibile. «Non sei solo», disse. «Anche se domani il mondo dirà il contrario, non sei solo.» Dmitri rise, come rideva una volta, e pianse.',
        en: 'Alyosha did not take the stand. He stayed beside Dmitri, and when the guards led him away he held his hand as far as he could. “You are not alone,” he said. “Even if the world says otherwise tomorrow, you are not alone.” Dmitri laughed as he used to, and wept.'
      }
    },
    deserto: {
      title: { it: 'Il deserto', en: 'The Desert' },
      text: {
        it: 'Alëša seguì Ivan fuori dall’aula. Camminarono nella neve per ore, senza dire una parola. Alla fine Ivan mormorò: «Tutto è permesso, se non c’è nessuno a guardarci.» Alëša non rispose. Per la prima volta, il silenzio non gli sembrò una preghiera.',
        en: 'Alyosha followed Ivan out of the courtroom. They walked in the snow for hours without a word. Finally Ivan murmured: “Everything is permitted, if no one is watching.” Alyosha did not answer. For the first time, the silence did not feel like a prayer.'
      }
    }
  },
  defaultEnding: 'verita',
  labels: {
    start: [
      chapter('01', 'Il monastero', 'The Monastery'),
      scene('monastery'),
      music('candle'),
      narr('La cella dello starec sa di cera e terra bagnata. Fuori, novembre. Dentro, una famiglia che non sa più chiamarsi tale.', 'The elder’s cell smells of wax and wet earth. Outside, November. Inside, a family that no longer knows how to call itself one.'),
      show('fdor', 'left'),
      show('zosima', 'center'),
      show('alyosha', 'right'),
      say('fdor', 'Sono un buffone, padri miei! Un vecchio buffone, lo ammetto davanti a Dio e a questi giovani.', 'I am a buffoon, fathers! A senile buffoon, I admit it before God and these young men.'),
      say('zosima', 'Sedetevi, Fëdor Pavlovič. Anche il buffone è seduto alla stessa tavola.', 'Sit down, Fyodor Pavlovich. Even the buffoon sits at the same table.'),
      hide('fdor'),
      show('ivan', 'left'),
      say('ivan', 'La domanda non è se esistiamo noi. È se esiste qualcosa che ci obblighi a essere buoni.', 'The question is not whether we exist. It is whether anything obliges us to be good.'),
      say('zosima', 'E voi, Ivan Fëdorovič, che rispondete?', 'And what do you answer, Ivan Fyodorovich?'),
      say('ivan', 'Che se Dio non esiste, tutto è permesso. Ma io non l’ho detto. L’ho solo pensato.', 'That if God does not exist, everything is permitted. But I never said it. I only thought it.'),
      say('alyosha', 'E allora perché lo pensi con tanta forza?', 'Then why do you think it so loudly?'),
      memory('domanda'),
      hide(['ivan', 'alyosha']),
      show('fdor', 'left'),
      show('dmitri', 'right'),
      say('dmitri', 'Vecchio! Tu mi hai rubato la donna e mi hai lasciato i debiti!', 'Old man! You stole my woman and left me with the debts!'),
      say('fdor', 'La donna! La donna! Senti come urla!', 'The woman! The woman! Listen to him shout!'),
      narr('Lo starec si alza. Nessuno se ne accorge, finché Zosima non si inchina fino a terra davanti a Dmitri.', 'The elder rises. Nobody notices until Zosima bows to the ground before Dmitri.'),
      say('zosima', 'Mi inchino davanti alla grande sofferenza che ti attende.', 'I bow to the great suffering that awaits you.'),
      memory('inchino'),
      hideAllSafe(),
      narr('La visita finisce così. Fuori dalla cella, tre strade si aprono nel cortile del monastero.', 'The visit ends like that. Outside the cell, three paths open across the monastery yard.'),
      choice('Chi segui?', 'Who do you follow?', [
        option('Dmitri, verso il giardino.', 'Dmitri, toward the garden.', 'segui_dmitri', { flag: 'dmitri' }),
        option('Ivan, verso il cancello.', 'Ivan, toward the gate.', 'segui_ivan', { flag: 'ivan' }),
        option('Resta con Zosima, sulla soglia.', 'Stay with Zosima on the threshold.', 'segui_zosima', { flag: 'zosima' })
      ])
    ],

    segui_dmitri: [
      show('dmitri', 'center'),
      say('dmitri', 'Alëša, tu mi capisci. Io sono un uomo basso, ma non sono un ladro. Ho dato a Grushenka tutto quello che avevo, e lei ride di me con mio padre.', 'Alyosha, you understand me. I am a low man, but I am not a thief. I gave Grushenka everything I had, and she laughs at me with my father.'),
      say('alyosha', 'Non giudicarti da solo, Dmitri. Lascia che qualcuno ti voglia bene per quello che sei, non per quello che dai.', 'Do not judge yourself alone, Dmitri. Let someone love you for who you are, not for what you give.'),
      say('dmitri', 'Un giorno te lo ricorderò, questa frase. Forse non domani. Forse domani è troppo presto.', 'One day I will remember that sentence. Maybe not tomorrow. Maybe tomorrow is too soon.'),
      hide('dmitri'),
      goto('casa')
    ],

    segui_ivan: [
      show('ivan', 'center'),
      say('ivan', 'Tu credi che il dolore abbia sempre un senso, Alëša.', 'You believe pain always has a meaning, Alyosha.'),
      say('alyosha', 'Non credo che abbia un senso. Credo che abbia un volto.', 'I do not believe it has a meaning. I believe it has a face.'),
      say('ivan', 'E se il volto fosse quello di un bambino che piange? Che cosa gli rispondi?', 'And if the face were a child’s, crying? What do you answer him?'),
      say('alyosha', 'Che non è colpa sua. E che qualcuno deve restare a guardare la porta.', 'That it is not his fault. And that someone has to stay and watch the door.'),
      say('ivan', 'Parole da monaco.', 'Monk’s words.'),
      hide('ivan'),
      goto('casa')
    ],

    segui_zosima: [
      show('zosima', 'center'),
      say('zosima', 'L’amore in azione è una cosa dura, Alëša. L’amore nei sogni è più facile, ma non scalda nessuno.', 'Active love is a hard thing, Alyosha. Love in dreams is easier, but it warms no one.'),
      say('alyosha', 'E se non basterà? Se uno si pente troppo tardi?', 'And if it is not enough? If someone repents too late?'),
      say('zosima', 'Non spetta a te stabilire quando è troppo tardi. Il tuo compito è tenere la porta aperta.', 'It is not for you to decide when it is too late. Your task is to keep the door open.'),
      say('alyosha', 'Anche quando qualcuno la richiude?', 'Even when someone closes it?'),
      say('zosima', 'Soprattutto allora.', 'Especially then.'),
      hide('zosima'),
      goto('casa')
    ],

    casa: [
      chapter('02', 'La casa', 'The House'),
      scene('house'),
      music('house'),
      narr('La casa dei Karamazov puzza di vino e di conti non pagati. Sulla tavola lunga, il samovar fischia come una creatura.', 'The Karamazov house smells of wine and unpaid bills. On the long table, the samovar hisses like a creature.'),
      show('fdor', 'center'),
      show('grushenka', 'left'),
      show('smerdyakov', 'right'),
      say('fdor', 'Siediti, Grushenka! Qui tutto è tuo: il tè, i soldi, i miei peccati.', 'Sit down, Grushenka! Everything here is yours: the tea, the money, my sins.'),
      say('grushenka', 'Sei generoso con quello che non hai, Fëdor.', 'You are generous with what you do not have, Fyodor.'),
      say('smerdyakov', 'Il padrone è sempre generoso quando vuole comprare il perdono di qualcuno.', 'The master is always generous when he wants to buy someone’s forgiveness.'),
      show('dmitri', 'right'),
      hide('smerdyakov'),
      say('dmitri', 'Basta! Grushenka, vieni via. Stanotte lui non deve toccarti.', 'Enough! Grushenka, come away. Tonight he must not touch you.'),
      say('fdor', 'Minacce! Senti come minaccia il mio primogenito!', 'Threats! Listen to my eldest threaten me!'),
      narr('Dmitri è rosso in volto. Le sue mani tremano. Smerdjakov, dall’uscio della cucina, osserva senza espressione.', 'Dmitri is red in the face. His hands tremble. Smerdyakov, from the kitchen doorway, watches without expression.'),
      choice('Il bicchiere di Dmitri è ormai un pugno.', 'Dmitri’s glass is a fist by now.', [
        option('Fermalo. Prendigli il braccio prima che sia troppo tardi.', 'Stop him. Hold his arm before it is too late.', 'ferma_dmitri', { flag: 'fermato' }),
        option('Segui Smerdjakov in cucina.', 'Follow Smerdyakov into the kitchen.', 'smerdy_kitchen', { flag: 'smerdy' }),
        option('Resta accanto a Ivan, in silenzio.', 'Stay beside Ivan, in silence.', 'resta_ivan', { flag: 'dubbio' })
      ])
    ],

    ferma_dmitri: [
      narr('Gli afferri il polso. Dmitri si divincola, poi ti guarda, e nei suoi occhi c’è più paura che rabbia.', 'You grab his wrist. Dmitri pulls away, then looks at you, and in his eyes there is more fear than anger.'),
      say('dmitri', 'Non ti intromettere, Alëša. Questa è casa mia.', 'Do not interfere, Alyosha. This is my house.'),
      say('alyosha', 'È la nostra. E stanotte non ci sarà nessun morto a questa tavola.', 'It is ours. And tonight there will be no dead man at this table.'),
      say('dmitri', 'Domani me ne pentirò. O forse no.', 'Tomorrow I will regret it. Or maybe not.'),
      hide(['fdor', 'grushenka', 'dmitri']),
      goto('neve_dmitri')
    ],

    smerdy_kitchen: [
      scene('snow'),
      narr('In cucina non c’è nessuno. La porta sul retro è socchiusa. Smerdjakov è già fuori, sulla neve, come se ti aspettasse.', 'There is nobody in the kitchen. The back door is ajar. Smerdyakov is already outside in the snow, as if waiting for you.'),
      show('smerdyakov', 'center'),
      say('smerdyakov', 'Lei è troppo buono, Alëša Fëdorovič. Io invece sono un uomo cattivo. Ma non sono stupido.', 'You are too good, Alyosha Fyodorovich. I am a bad man. But I am not stupid.'),
      say('smerdyakov', 'Se un uomo intelligente volesse far del male al padrone, non userebbe un coltello. Userebbe una porta aperta e un altro uomo che perde la testa.', 'If a clever man wanted to hurt the master, he would not use a knife. He would use an open door and another man losing his temper.'),
      say('alyosha', 'Che stai dicendo?', 'What are you saying?'),
      say('smerdyakov', 'Che stanotte qualcuno lascerà una porta aperta. Io sono solo un cuoco.', 'That tonight someone will leave a door open. I am only a cook.'),
      memory('smerdy'),
      hide('smerdyakov'),
      goto('neve_ivan')
    ],

    resta_ivan: [
      scene('snow'),
      narr('Esci sul retro con Ivan. La neve sale piano, coprendo le tracce di chi è passato prima di voi.', 'You go out the back with Ivan. Snow rises slowly, covering the tracks of whoever passed before you.'),
      show('ivan', 'center'),
      say('ivan', 'Lo vedi? Non serve dire nulla. Basta restare in una stanza e aspettare che qualcuno apra una porta.', 'You see? No need to say anything. You just stay in a room and wait for someone to open a door.'),
      say('alyosha', 'Sei stato tu a dire che tutto è permesso.', 'You were the one who said everything is permitted.'),
      say('ivan', 'No, Alëša. Io ho detto che se Dio non c’è, tutto è permesso. È diverso. La differenza è il peso che ci portiamo dentro.', 'No, Alyosha. I said that if God is not there, everything is permitted. It is different. The difference is the weight we carry inside.'),
      say('alyosha', 'E chi lo porta, quel peso?', 'And who carries that weight?'),
      say('ivan', 'Forse tutti. Forse nessuno. Forse io, stanotte.', 'Maybe everyone. Maybe no one. Maybe me, tonight.'),
      hide('ivan'),
      goto('neve_ivan')
    ],

    neve_dmitri: [
      scene('snow'),
      narr('Più tardi, fuori, la neve ha coperto i vialetti. Dmitri è seduto su una pietra grande, come un bambino punito.', 'Later, outside, snow has covered the paths. Dmitri sits on a big stone, like a punished child.'),
      show('dmitri', 'center'),
      say('dmitri', 'Ricordati di questa pietra, Alëša. Da qui comincia il mio nuovo inizio.', 'Remember this stone, Alyosha. My new beginning starts here.'),
      say('alyosha', 'Perché una pietra?', 'Why a stone?'),
      say('dmitri', 'Perché non si muove. E perché domani forse sarò in prigione, e tu potrai tornare qui e pensare a me.', 'Because it does not move. And because tomorrow I may be in prison, and you can come back here and think of me.'),
      memory('pietra'),
      hide('dmitri'),
      goto('notte')
    ],

    neve_ivan: [
      scene('snow'),
      narr('La notte passa come un animale lento. All’alba, la porta del giardino è ancora aperta. Il resto appartiene al tribunale.', 'The night passes like a slow animal. At dawn, the garden gate is still open. The rest belongs to the court.'),
      goto('notte')
    ],

    notte: [
      chapter('03', 'La notte e il tribunale', 'The Night and the Court'),
      narr('La notizia arriva con il primo chiarore: Fëdor Pavlovič Karamazov è morto. Dmitri è stato trovato con le mani sporche di sangue.', 'The news arrives with the first light: Fyodor Pavlovich Karamazov is dead. Dmitri was found with blood on his hands.'),
      scene('court'),
      music('court'),
      narr('L’aula del tribunale è piena. La folla vuole una storia semplice: un padre, un figlio, un coltello. La verità, come sempre, è più scomoda.', 'The courtroom is full. The crowd wants a simple story: a father, a son, a knife. The truth, as always, is more inconvenient.'),
      show('dmitri', 'left'),
      show('ivan', 'right'),
      say('dmitri', 'Sì, ho alzato la mano. Sì, ho perso la testa. Ma non l’ho ucciso io.', 'Yes, I raised my hand. Yes, I lost my mind. But I did not kill him.'),
      say('ivan', 'Io ho testimoniato quello che sapevo. Il resto non è affare mio.', 'I testified to what I knew. The rest is not my business.'),
      show('grushenka', 'center'),
      hide('dmitri'),
      say('grushenka', 'Bugiardi! Tutti qui volete salvarlo o condannarlo, ma nessuno di voi lo conosce davvero.', 'Liars! All of you want to save him or condemn him, but none of you really knows him.'),
      hide('grushenka'),
      branch({ flag: 'smerdy' }, 'tribunale_smerdy', 'tribunale_altro')
    ],

    tribunale_smerdy: [
      narr('Ricordi la cucina, la porta socchiusa, la voce di Smerdjakov: «Basta che qualcun altro non chiuda la porta».', 'You remember the kitchen, the half-open door, Smerdyakov’s voice: “He only needs someone else to leave the door open.”'),
      show('alyosha', 'center'),
      say('alyosha', 'Non posso giurare su ciò che non ho visto. Ma posso dire ciò che ho sentito.', 'I cannot swear to what I did not see. But I can say what I heard.'),
      hide('alyosha'),
      goto('tribunale_scelta')
    ],

    tribunale_altro: [
      narr('Guardi Ivan, poi Dmitri. La verità non è un coltello: non si può posare sul tavolo senza ferire qualcuno.', 'You look at Ivan, then Dmitri. The truth is not a knife: you cannot put it on the table without hurting someone.'),
      goto('tribunale_scelta')
    ],

    tribunale_scelta: [
      choice('Il giudice ti dà la parola.', 'The judge gives you the floor.', [
        option('Sali al banco e racconta tutto.', 'Take the stand and tell everything.', 'fine_verita'),
        option('Resta accanto a Dmitri.', 'Stay beside Dmitri.', 'fine_fratello'),
        option('Segui Ivan fuori dall’aula.', 'Follow Ivan out of the court.', 'fine_deserto')
      ])
    ],

    fine_verita: [
      narr('Per un momento, l’aula smette di respirare.', 'For a moment, the courtroom stops breathing.'),
      ending('verita')
    ],

    fine_fratello: [
      narr('Dmitri ti cerca con lo sguardo. Tu annuisci. Basta questo.', 'Dmitri looks for you. You nod. That is enough.'),
      ending('fratello')
    ],

    fine_deserto: [
      narr('Ivan è già sulla porta. La neve fuori è alta e nessuno ti chiama indietro.', 'Ivan is already at the door. The snow outside is deep and nobody calls you back.'),
      ending('deserto')
    ]
  }
};

// helper placeholder (show/hideAll): all scenes start with a clean cast from the engine.
function hideAllSafe() {
  return { hideAll: true };
}
