import { L, type CutsceneDef, type CutsceneSlide } from './types';

const CAM_WIDE: [number, number, number] = [0, 12.5, 16.5];
const CAM_LOOK: [number, number, number] = [0, 1.3, -2.2];
const CAM_LEFT: [number, number, number] = [-7.5, 6.2, 11];
const CAM_RIGHT: [number, number, number] = [7.5, 6.2, 11];
const CAM_CLOSE: [number, number, number] = [2.4, 3.8, 7.8];
const LOOK_CLOSE: [number, number, number] = [0, 1.6, 0];

export const CUTSCENES: Record<string, CutsceneDef> = {
  prologue: {
    id: 'prologue',
    group: L('Prologo', 'Prologue'),
    title: L('1815 — Le catene e i candelabri', '1815 — Chains and candlesticks'),
    slides: [
      {
        title: L('Tolone, 1815', 'Toulon, 1815'),
        text: L(
          'Diciannove anni di catene per un pane rubato. Jean Valjean esce dal bagno penale con un passaporto giallo e nessuna porta che si apra per lui.',
          'Nineteen years in chains for a stolen loaf. Jean Valjean leaves the bagne with a yellow passport and no door that opens for him.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'dark',
      },
      {
        speaker: L('Vescovo Myriel', 'Bishop Myriel'),
        text: L(
          '«Questa notte è mia. Dormite, figlio mio: il pane è vostro, il letto è vostro. Nessuno vi chiederà chi siete stato.»',
          '“Tonight is mine. Sleep, my son: the bread is yours, the bed is yours. No one will ask who you were.”',
        ),
        cameraPos: CAM_LEFT,
        cameraLook: LOOK_CLOSE,
        mood: 'dark',
      },
      {
        speaker: L('Vescovo Myriel', 'Bishop Myriel'),
        text: L(
          '«Vi ho comprato l’anima con due candelabri d’argento. Non dimenticate mai che siete stato perdonato: ora tocca a voi accendere la luce per qualcun altro.»',
          '“I have bought your soul with two silver candlesticks. Never forget you have been forgiven: now it is your turn to light the way for someone else.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
      {
        speaker: L('Voce', 'Voice'),
        text: L(
          'Da stanotte la Miseria ha imparato a prendere forma. Ha occhi di brace, artigli di fame e maschere di legge. Ma c’è un filo d’oro che nessuna ombra ha ancora spezzato.',
          'From tonight on, Misery has learned to take shape. It has ember eyes, claws of hunger and masks of law. But there is a golden thread no shadow has yet broken.',
        ),
        cameraPos: CAM_RIGHT,
        cameraLook: CAM_LOOK,
        mood: 'hope',
      },
    ],
  },

  intro_montreuil: {
    id: 'intro_montreuil',
    group: L('Rullo I — Montreuil-sur-Mer', 'Reel I — Montreuil-sur-Mer'),
    title: L('La fabbrica delle ombre', 'The Factory of Shadows'),
    slides: [
      {
        title: L('Montreuil-sur-Mer, 1821', 'Montreuil-sur-Mer, 1821'),
        text: L(
          'Otto anni dopo, l’uomo dal passaporto giallo è diventato il sindaco Madeleine. La sua fabbrica di vetri dà pane a tutta la città.',
          'Eight years later, the man with the yellow passport has become Mayor Madeleine. His glassworks give bread to the whole town.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'dark',
      },
      {
        speaker: L('Fantine', 'Fantine'),
        text: L(
          '«Le vetrate si spengono una a una, signore. E stanotte nelle ombre ho visto qualcosa che cammina: ha il volto di chi ci sfrutta e mangia chi resta solo.»',
          '“The windows are going dark one by one, sir. And tonight in the shadows I saw something walking: it wears the face of those who exploit us and devours whoever is left alone.”',
        ),
        cameraPos: CAM_LEFT,
        cameraLook: LOOK_CLOSE,
        mood: 'dark',
      },
      {
        speaker: L('Jean Valjean', 'Jean Valjean'),
        text: L(
          '«Accendi la candela, Fantine. Chiunque abbia paura stanotte avrà una luce e una porta aperta.»',
          '“Light the candle, Fantine. Whoever is afraid tonight will have a light and an open door.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
    ],
  },
  boss_montreuil: {
    id: 'boss_montreuil',
    group: L('Rullo I — Montreuil-sur-Mer', 'Reel I — Montreuil-sur-Mer'),
    title: L('L’Avare', 'The Miser'),
    slides: [
      {
        speaker: L('L’Avare', 'The Miser'),
        text: L(
          '«Il lavoro è mio! La fame è mia! Ogni moneta che cade è un pezzo della vostra anima!» — L’oro si muove come un animale e il volto del demone è fatto di serrature.',
          '“The labour is mine! The hunger is mine! Every coin that falls is a piece of your soul!” — Gold moves like an animal and the demon’s face is made of locks.',
        ),
        cameraPos: CAM_LEFT,
        cameraLook: LOOK_CLOSE,
        mood: 'fire',
      },
    ],
  },
  outro_montreuil: {
    id: 'outro_montreuil',
    group: L('Rullo I — Montreuil-sur-Mer', 'Reel I — Montreuil-sur-Mer'),
    title: L('Le vetrate accese', 'The Lit Windows'),
    slides: [
      {
        text: L(
          'L’Avare si sgretola in monete di cenere. Nella vetreria le finestre tornano a brillare e il paese respira.',
          'The Miser crumbles into coins of ash. In the glassworks the windows shine again and the town breathes.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'hope',
      },
      {
        speaker: L('Fantine', 'Fantine'),
        text: L(
          '«Ho una figlia, a Montfermeil. La chiamano Cosette. Se la notte è così buia anche là, andate a prenderla. Io non ho più forza, ma voi sì.»',
          '“I have a daughter, in Montfermeil. Her name is Cosette. If the night is this dark there too, go and fetch her. I have no strength left, but you do.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
    ],
  },

  intro_montfermeil: {
    id: 'intro_montfermeil',
    group: L('Rullo II — Montfermeil', 'Reel II — Montfermeil'),
    title: L('La foresta dei lupi d’ombra', 'The Forest of Shadow Wolves'),
    slides: [
      {
        title: L('Montfermeil, 1823', 'Montfermeil, 1823'),
        text: L(
          'La locanda dei Thénardier sorge dove finisce la strada e comincia il bosco. Dentro, una bambina lava il pavimento prima che faccia giorno.',
          'The Thénardier inn stands where the road ends and the woods begin. Inside, a child scrubs the floor before daybreak.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'dark',
      },
      {
        speaker: L('Cosette', 'Cosette'),
        text: L(
          '«Non ho paura del bosco, signore. Ho paura di chi dice di amarmi e poi mi chiude fuori. Ma stanotte ho visto una candela tra gli alberi.»',
          '“I’m not afraid of the woods, sir. I’m afraid of those who say they love me and then lock me out. But tonight I saw a candle between the trees.”',
        ),
        cameraPos: CAM_RIGHT,
        cameraLook: LOOK_CLOSE,
        mood: 'dark',
      },
      {
        speaker: L('Jean Valjean', 'Jean Valjean'),
        text: L(
          '«Ho promesso a tua madre di trovarti. Prendi la mia mano: nessuno ti chiuderà fuori stanotte.»',
          '“I promised your mother I would find you. Take my hand: no one will lock you out tonight.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
    ],
  },
  boss_montfermeil: {
    id: 'boss_montfermeil',
    group: L('Rullo II — Montfermeil', 'Reel II — Montfermeil'),
    title: L('Les Ogres', 'The Ogres'),
    slides: [
      {
        speaker: L('Les Ogres', 'The Ogres'),
        text: L(
          '«La bambina costa! La paura costa! Le candele sono nostre!» — Due bocche affamate parlano all’unisono e la locanda trema come uno stomaco vuoto.',
          '“The child costs! Fear costs! The candles are ours!” — Two hungry mouths speak as one and the inn shudders like an empty stomach.',
        ),
        cameraPos: CAM_RIGHT,
        cameraLook: LOOK_CLOSE,
        mood: 'fire',
      },
    ],
  },
  outro_montfermeil: {
    id: 'outro_montfermeil',
    group: L('Rullo II — Montfermeil', 'Reel II — Montfermeil'),
    title: L('La strada verso Parigi', 'The Road to Paris'),
    slides: [
      {
        text: L(
          'Gli Ogri si dissolvono in cenere e vecchie cambiali. Cosette stringe al petto una bambola di pezza: non l’aveva mai avuta.',
          'The Ogres dissolve into ash and old IOUs. Cosette clutches a rag doll to her chest: she never had one before.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'hope',
      },
      {
        speaker: L('Cosette', 'Cosette'),
        text: L(
          '«A Parigi ci sono le luci, vero? E le persone che leggono e discutono fino a tardi? Voglio vedere un mattino che non abbia paura di nessuno.»',
          '“There are lights in Paris, aren’t there? And people who read and argue late into the night? I want to see a morning that fears no one.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
    ],
  },

  intro_paris: {
    id: 'intro_paris',
    group: L('Rullo III — Parigi', 'Reel III — Paris'),
    title: L('Il caffè delle luci', 'The Café of Lights'),
    slides: [
      {
        title: L('Parigi, giugno 1832', 'Paris, June 1832'),
        text: L(
          'Il quartiere Saint-Denis profuma di pane raffermo e pioggia. Al caffè ABC gli studenti leggono ad alta voce, e le strade ascoltano.',
          'The Saint-Denis quarter smells of stale bread and rain. At the ABC café students read aloud, and the streets listen.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'dark',
      },
      {
        speaker: L('Marius', 'Marius'),
        text: L(
          '«La miseria ha preso un volto, stasera. Ho visto un demone con la maschera del buon ordine cacciare chi chiede solo un pane.»',
          '“Misery has taken a face tonight. I saw a demon wearing the mask of good order hunt down those asking only for bread.”',
        ),
        cameraPos: CAM_LEFT,
        cameraLook: LOOK_CLOSE,
        mood: 'dark',
      },
      {
        speaker: L('Enjolras', 'Enjolras'),
        text: L(
          '«Allora accendiamo le luci una per una. Ogni candela che resiste è una barricata. Ragazzi, stanotte non si difende un re: si difende il mattino.»',
          '“Then let us light the lamps one by one. Every candle that holds is a barricade. Friends, tonight we do not defend a king: we defend the morning.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
    ],
  },
  boss_paris: {
    id: 'boss_paris',
    group: L('Rullo III — Parigi', 'Reel III — Paris'),
    title: L('Le Masque de l’Ordre', 'The Mask of Order'),
    slides: [
      {
        speaker: L('Le Masque', 'The Mask'),
        text: L(
          '«L’ordine è silenzio. L’ordine è paura. Chi ha fame ruba, chi ruba va punito, chi piange disturba.» — Il volto di porcellana si incrina e dietro non c’è nessuno.',
          '“Order is silence. Order is fear. Whoever is hungry steals, whoever steals is punished, whoever weeps disturbs.” — The porcelain face cracks and behind it there is no one.',
        ),
        cameraPos: CAM_RIGHT,
        cameraLook: LOOK_CLOSE,
        mood: 'fire',
      },
    ],
  },
  outro_paris: {
    id: 'outro_paris',
    group: L('Rullo III — Parigi', 'Reel III — Paris'),
    title: L('Le stelle caparbie', 'Stubborn Stars'),
    slides: [
      {
        text: L(
          'La maschera cade in mille pezzi. Le finestre del quartiere si accendono una dopo l’altra: nessuna è sola.',
          'The mask falls in a thousand pieces. The quarter’s windows light up one after another: none is alone.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'hope',
      },
      {
        speaker: L('Gavroche', 'Gavroche'),
        text: L(
          '«Domani mattina si costruisce la barricata. Ho già trovato due candele e un pezzo di bandiera. Tu da che parte stai, signore?»',
          '“Tomorrow morning we build the barricade. I already found two candles and a piece of flag. Which side are you on, sir?”',
        ),
        cameraPos: CAM_RIGHT,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
    ],
  },

  intro_barricade: {
    id: 'intro_barricade',
    group: L('Rullo IV — La barricata', 'Reel IV — The Barricade'),
    title: L('L’ultima notte della barricata', 'The Barricade’s Last Night'),
    slides: [
      {
        title: L('Rue de la Chanvrerie, 6 giugno 1832', 'Rue de la Chanvrerie, 6 June 1832'),
        text: L(
          'Carri rovesciati, botti, mattoni e una bandiera rossa. Dietro la barricata ci sono studenti, operai, un monello e due candelabri.',
          'Overturned carts, barrels, bricks and a red flag. Behind the barricade stand students, workers, a street kid and two candlesticks.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'fire',
      },
      {
        speaker: L('Enjolras', 'Enjolras'),
        text: L(
          '«Non promettiamo di vincere stanotte. Promettiamo che chi verrà dopo di noi troverà la strada un po’ più chiara. Questo basta.»',
          '“We do not promise to win tonight. We promise that those who come after us will find the road a little clearer. That is enough.”',
        ),
        cameraPos: CAM_LEFT,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
      {
        speaker: L('Jean Valjean', 'Jean Valjean'),
        text: L(
          '«Ho passato la vita a scappare da un uomo che crede nella legge più delle persone. Se stanotte verrà, lasciatelo a me.»',
          '“I spent my life running from a man who believes in the law more than in people. If he comes tonight, leave him to me.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'dark',
      },
    ],
  },
  boss_barricade: {
    id: 'boss_barricade',
    group: L('Rullo IV — La barricata', 'Reel IV — The Barricade'),
    title: L('L’Ombre de la Loi', 'The Shadow of the Law'),
    slides: [
      {
        speaker: L('L’Ombre de la Loi', 'The Shadow of the Law'),
        text: L(
          '«Un ladro resta un ladro. Una legge che perdona non è legge.» — L’ombra di Javert ha occhi stanchi e una spada fatta di dovere.',
          '“A thief remains a thief. A law that forgives is not law.” — Javert’s shadow has tired eyes and a sword made of duty.',
        ),
        cameraPos: CAM_LEFT,
        cameraLook: LOOK_CLOSE,
        mood: 'fire',
      },
    ],
  },
  outro_barricade: {
    id: 'outro_barricade',
    group: L('Rullo IV — La barricata', 'Reel IV — The Barricade'),
    title: L('La scelta del perdono', 'The Choice of Forgiveness'),
    slides: [
      {
        text: L(
          'L’ombra si scioglie. Ai piedi della barricata resta Javert, uomo di carne e ossa, disarmato, con gli occhi di chi ha appena visto crollare il proprio cielo.',
          'The shadow melts away. At the foot of the barricade stands Javert, a man of flesh and bone, unarmed, his eyes wide as his whole sky collapses.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'dark',
      },
      {
        speaker: L('Javert', 'Javert'),
        text: L(
          '«Fai il tuo dovere, galeotto. Uccidimi: è la legge. Oppure consegnami: è la legge. Non c’è altro modo.»',
          '“Do your duty, convict. Kill me: that is the law. Or hand me over: that is the law. There is no other way.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'dark',
        choice: {
          id: 'javert',
          prompt: L('Che cosa fa Valjean?', 'What does Valjean do?'),
          options: [
            {
              id: 'spare',
              label: L('Lascialo andare: «Anche tu sei un uomo.»', 'Let him go: “You are a man too.”'),
              mercy: true,
            },
            {
              id: 'bind',
              label: L('Consegnalo agli studenti, senza vendetta.', 'Hand him to the students, without vengeance.'),
            },
          ],
        },
      },
    ],
  },

  intro_abime: {
    id: 'intro_abime',
    group: L('Rullo V — L’Abîme', 'Reel V — The Abyss'),
    title: L('Il cuore dell’abisso', 'The Heart of the Abyss'),
    slides: [
      {
        title: L('Le fogne di Parigi, prima dell’alba', 'The sewers of Paris, before dawn'),
        text: L(
          'Marius è ferito, la barricata è caduta. Sotto la città corrono gallerie buie come una coscienza che non vuole perdonarsi.',
          'Marius is wounded, the barricade has fallen. Beneath the city run tunnels as dark as a conscience that will not forgive itself.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'dark',
      },
      {
        speaker: L('Jean Valjean', 'Jean Valjean'),
        text: L(
          '«Ti ho portato fin qui, ragazzo. Tua madre avrebbe voluto vederti crescere. Ho promesso a me stesso che saresti arrivato alla luce.»',
          '“I carried you this far, boy. Your mother would have wanted to see you grow. I promised myself you would reach the light.”',
        ),
        cameraPos: CAM_LEFT,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
      {
        speaker: L('Voce', 'Voice'),
        text: L(
          'In fondo al tunnel, dove l’acqua è nera, qualcosa aspetta. Non è un demone qualunque: è il primo che ha imparato a dire «io» al posto di «noi».',
          'At the tunnel’s end, where the water runs black, something waits. It is no ordinary demon: it is the first that learned to say “I” instead of “we”.',
        ),
        cameraPos: CAM_RIGHT,
        cameraLook: CAM_LOOK,
        mood: 'dark',
      },
    ],
  },
  boss_abime: {
    id: 'boss_abime',
    group: L('Rullo V — L’Abîme', 'Reel V — The Abyss'),
    title: L('Le Roi des Ombres', 'The King of Shadows'),
    slides: [
      {
        speaker: L('Le Roi des Ombres', 'The King of Shadows'),
        text: L(
          '«Sono la fame, la prigione, la guerra, il freddo. Sono tutto ciò che avete lasciato indietro. Tu non puoi sconfiggermi: io sono la notte.»',
          '“I am hunger, prison, war, cold. I am everything you left behind. You cannot defeat me: I am the night.”',
        ),
        cameraPos: CAM_LEFT,
        cameraLook: LOOK_CLOSE,
        mood: 'fire',
      },
      {
        speaker: L('Jean Valjean', 'Jean Valjean'),
        text: L(
          '«No. Tu sei la notte. Io sono una candela. E una candela non vince il buio: gli basta accendersi perché il buio arretri.»',
          '“No. You are the night. I am a candle. A candle does not defeat the dark: it only has to light, and the dark steps back.”',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
    ],
  },
  outro_abime: {
    id: 'outro_abime',
    group: L('Rullo V — L’Abîme', 'Reel V — The Abyss'),
    title: L('L’alba', 'The Dawn'),
    slides: [
      {
        text: L(
          'Il Re delle Ombre non muore: si ritira. Dove c’è chi tende la mano, la Miseria non può regnare.',
          'The King of Shadows does not die: it retreats. Where hands are held out, Misery cannot reign.',
        ),
        cameraPos: CAM_WIDE,
        cameraLook: CAM_LOOK,
        mood: 'hope',
      },
      {
        text: L(
          'La luce del mattino entra dai cancelli. Valjean posa Marius tra le braccia di Cosette. Il filo d’oro non è mai stato così luminoso.',
          'Morning light pours through the grates. Valjean lays Marius in Cosette’s arms. The golden thread has never been brighter.',
        ),
        cameraPos: CAM_CLOSE,
        cameraLook: LOOK_CLOSE,
        mood: 'hope',
      },
    ],
  },
};

export const CUTSCENE_LIST: CutsceneDef[] = Object.values(CUTSCENES);

export const PROLOGUE_ID = 'prologue';

export function cutsceneById(id: string): CutsceneDef | undefined {
  return CUTSCENES[id];
}

/** Slide di coda aggiuntive per la scelta su Javert e per il grado di Aube. */
export function endingSlides(input: {
  aubeTotal: number;
  mercyJavert: boolean | null;
  letters: number;
}): CutsceneSlide[] {
  const slides: CutsceneSlide[] = [
    {
      title: L('Sei anni dopo', 'Six years later'),
      text: L(
        'Via Plumet, una sera di giugno. Sulla mensola due candelabri d’argento illuminano il volto di Cosette e Marius, e il posto a tavola per chiunque bussi.',
        'Rue Plumet, a June evening. On the mantel two silver candlesticks light the faces of Cosette and Marius, and a place at the table for whoever knocks.',
      ),
      cameraPos: CAM_WIDE,
      cameraLook: CAM_LOOK,
      mood: 'hope',
      durationMs: 6000,
    },
  ];
  if (input.mercyJavert) {
    slides.push({
      speaker: L('Javert', 'Javert'),
      text: L(
        'Un uomo in cappotto grigio deposita una lettera senza firma e si ferma un istante sulla soglia. «Non so più leggere la legge», dice. «Ma stasera so riconoscere la luce.»',
        'A man in a grey coat leaves an unsigned letter and pauses a moment on the threshold. “I no longer know how to read the law,” he says. “But tonight I know how to recognise the light.”',
      ),
      cameraPos: CAM_CLOSE,
      cameraLook: LOOK_CLOSE,
      mood: 'hope',
      durationMs: 6000,
    });
  } else if (input.mercyJavert === false) {
    slides.push({
      speaker: L('Voce', 'Voice'),
      text: L(
        'Di Javert non si seppe più nulla: la legge lo aveva giudicato e lui non seppe perdonarsi. Ma quella notte, per la prima volta, qualcuno aveva scelto di non odiarlo.',
        'Nothing more was heard of Javert: the law had judged him and he could not forgive himself. But that night, for the first time, someone had chosen not to hate him.',
      ),
      cameraPos: CAM_LEFT,
      cameraLook: LOOK_CLOSE,
      mood: 'dark',
      durationMs: 6000,
    });
  }
  if (input.aubeTotal >= 260) {
    slides.push({
      speaker: L('Cosette', 'Cosette'),
      text: L(
        `«Padre, il tuo mattino non finisce qui.» Sul tavolo, accanto ai candelabri, ci sono ${input.letters} lettere e una pagina nuova, ancora bianca: il futuro.`,
        `“Father, your morning does not end here.” On the table, beside the candlesticks, lie ${input.letters} letters and a new page, still blank: the future.`,
      ),
      cameraPos: CAM_RIGHT,
      cameraLook: LOOK_CLOSE,
      mood: 'hope',
      durationMs: 6500,
    });
  } else {
    slides.push({
      text: L(
        'Il mattino è più povero di quanto avrebbe potuto essere, ma è mattino. Qualcuno, da qualche parte, accende una candela e non ha più paura.',
        'The morning is poorer than it might have been, but it is morning. Somewhere, someone lights a candle and is no longer afraid.',
      ),
      cameraPos: CAM_LEFT,
      cameraLook: CAM_LOOK,
      mood: 'hope',
      durationMs: 6000,
    });
  }
  return slides;
}
