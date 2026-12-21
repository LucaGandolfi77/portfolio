import { L, type LetterDef } from './types';

/** Dieci lettere ritrovabili nei rulli: voci di Vignale, Parigi e della Misère. */
export const LETTERS: LetterDef[] = [
  {
    id: 'lettre_myriel',
    chapter: 'montreuil',
    title: L('Le parole del vescovo', 'The bishop’s words'),
    body: L(
      '«Non dimenticate mai che mi avete promesso di diventare un uomo buono. Vi ho comprato l’anima con due candelabri: ora tocca a voi restituirla al mondo.»\nSul retro, a matita: «La luce non si porta da soli.»',
      '“Never forget that you promised to become a good man. I have bought your soul with two candlesticks: now it is your turn to give it back to the world.”\nOn the back, in pencil: “Light is not carried alone.”',
    ),
  },
  {
    id: 'lettre_fantine',
    chapter: 'montreuil',
    title: L('La lettera di Fantine', 'Fantine’s letter'),
    body: L(
      '«Cosette ha gli occhi del cielo e ride come voi quando eravate giovane. Io ho venduto i capelli, poi i denti, poi il nome. Non vendete mai il vostro: tenetelo per il giorno in cui qualcuno vi chiederà aiuto.»',
      '“Cosette has the eyes of the sky and laughs the way you did when you were young. I sold my hair, then my teeth, then my name. Never sell yours: keep it for the day someone asks you for help.”',
    ),
  },
  {
    id: 'lettre_thenardier',
    chapter: 'montfermeil',
    title: L('Il conto della locanda', 'The innkeeper’s bill'),
    body: L(
      '«Per la bambina: 15 franchi al mese, più il freddo, più la paura. Paghi chi la ama. Firmato: chi non ha mai dato niente per niente.»\nSotto, una riga d’inchiostro più chiaro: «Ma la bambina rideva lo stesso.»',
      '“For the child: 15 francs a month, plus the cold, plus the fear. Paid by whoever loves her. Signed: one who never gave anything for nothing.”\nBelow, a paler line: “But the child laughed all the same.”',
    ),
  },
  {
    id: 'lettre_foret',
    chapter: 'montfermeil',
    title: L('La fiaba della foresta', 'The forest tale'),
    body: L(
      '«Bambina mia, se ti perdi nella foresta, non guardare le ombre: cerca la luce piccola. Anche la candela più misera è più forte del bosco, perché il bosco non sa accendersi.»',
      '“My child, if you lose your way in the forest, do not look at the shadows: look for the small light. Even the poorest candle is stronger than the woods, for the woods cannot kindle themselves.”',
    ),
  },
  {
    id: 'lettre_abc',
    chapter: 'paris',
    title: L('Invito al caffè ABC', 'Invitation to the ABC café'),
    body: L(
      '«Amici, la notte è lunga e la città ha fame. Portate ciò che avete: una voce, una sedia, un pezzo di pane. Domani mattina vogliamo poter dire di essere stati svegli quando contava.»',
      '“Friends, the night is long and the city is hungry. Bring what you have: a voice, a chair, a piece of bread. Tomorrow morning we want to say we were awake when it mattered.”',
    ),
  },
  {
    id: 'lettre_eponine',
    chapter: 'paris',
    title: L('La lettera mai spedita', 'The letter never sent'),
    body: L(
      '«Marius, non so scrivere bene. Volevo solo dirti che il posto dove ti hanno ferito l’ho visto io. Non chiedo niente. Che almeno una volta qualcuno si ricordi che le strade di Parigi hanno un cuore.»',
      '“Marius, I don’t write well. I only wanted to tell you that I saw where you were wounded. I ask for nothing. Let at least once someone remember that the streets of Paris have a heart.”',
    ),
  },
  {
    id: 'lettre_gavroche',
    chapter: 'barricade',
    title: L('Il biglietto di Gavroche', 'Gavroche’s note'),
    body: L(
      '«Ho trovato due candele in tasca a un signore ricco che dorme. Le ho prese: servono più a noi. Se non torno, datele a chi ha ancora paura del buio. — G.»',
      '“I found two candles in the pocket of a rich gentleman who was sleeping. I took them: we need them more. If I don’t come back, give them to whoever is still afraid of the dark. — G.”',
    ),
  },
  {
    id: 'lettre_enjolras',
    chapter: 'barricade',
    title: L('L’ultimo ordine', 'The last order'),
    body: L(
      '«Quando non ci sarà più polvere, ci sarà ancora il mattino. Se uno solo di noi resta vivo, porti avanti la luce: non la nostra bandiera, la nostra speranza.»',
      '“When the powder is gone, morning will still come. If even one of us stays alive, let them carry the light forward: not our flag, our hope.”',
    ),
  },
  {
    id: 'lettre_marius_father',
    chapter: 'abime',
    title: L('La lettera del colonnello', 'The colonel’s letter'),
    body: L(
      '«Figlio mio, ho servito un imperatore e ho visto cadere il suo sole. Ti lascio una sola certezza: un debito di gratitudine è l’unica ricchezza che nessun impero può confiscare.»',
      '“My son, I served an emperor and watched his sun fall. I leave you one certainty: a debt of gratitude is the only wealth no empire can seize.”',
    ),
  },
  {
    id: 'lettre_cosette',
    chapter: 'abime',
    title: L('La lettera di Cosette', 'Cosette’s letter'),
    body: L(
      '«Padre, non so perché tu ti allontani quando sono felice. Ma ti prometto che il mio domani avrà una stanza con due candelabri accesi, e la porta sempre aperta per chi ha camminato nella notte.»',
      '“Father, I don’t know why you pull away when I am happy. But I promise you my tomorrow will have a room with two lit candlesticks, and a door always open for those who walked through the night.”',
    ),
  },
];

export const LETTER_MAP: Record<string, LetterDef> = Object.fromEntries(LETTERS.map((letter) => [letter.id, letter]));
