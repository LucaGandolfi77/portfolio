import type { Localized } from '../data/types';
import type { InteriorId } from '../data/interiors';

export const L=(it:string,en:string):Localized=>({it,en});
export type JobKind='sequence'|'route'|'photo'|'rhythm'|'interview';
interface Task { prompt:Localized; options:Localized[]; answer:number }
const task=(it:string,en:string,options:[string,string][],answer:number):Task=>
  ({prompt:L(it,en),options:options.map(([a,b])=>L(a,b)),answer});
const jobs={
  cameriere:{name:L('Cameriere','Waiter'),site:'scarlet',kind:'sequence',pay:9,
    tasks:[
      task('Tavolo 2 ordina un espresso e un’acqua. Cosa porti?','Table 2 orders an espresso and water. What do you bring?',[['Cappuccino','Cappuccino'],['Espresso e acqua','Espresso and water'],['Tè e focaccia','Tea and focaccia']],1),
      task('Il tavolo 4 chiede il conto. Cosa fai?','Table 4 asks for the bill. What next?',[['Prepara il conto','Prepare the bill'],['Porta un altro caffè','Bring another coffee'],['Ritira l’ordine','Take the order']],0),
      task('Il tavolo 1 è libero. Prepara il servizio.','Table 1 is free. Prepare it for guests.',[['Lascia i piatti usati','Leave used plates'],['Porta il conto','Bring the bill'],['Pulisci e apparecchia','Clean and set the table']],2)
    ]},
  postino:{name:L('Postino','Postal worker'),site:'catalog-posta',kind:'route',pay:10,
    route:L('Consegna le lettere ai civici 1, 2 e 3 in ordine.','Deliver letters to addresses 1, 2 and 3 in order.')},
  barista:{name:L('Barista','Barista'),site:'incontro',kind:'sequence',pay:9,
    tasks:[
      task('Primo passo per l’espresso','First step for an espresso',[['Monta il latte','Steam the milk'],['Macina e dosa il caffè','Grind and dose the coffee'],['Aggiungi cacao','Add cocoa']],1),
      task('Il cappuccino richiede ora…','The cappuccino now needs…',[['Latte montato','Steamed milk'],['Acqua fredda','Cold water'],['Sciroppo','Syrup']],0),
      task('Servi il cappuccino','Serve the cappuccino',[['Nel bicchiere vuoto','In an empty glass'],['Con la schiuma sopra l’espresso','With foam over the espresso'],['Prima del caffè','Before the coffee']],1)
    ]},
  fotografo:{name:L('Fotografo','Photographer'),site:'teatro',kind:'photo',pay:12,
    route:L('Inquadra l’ingresso del Teatro Magnani dalla postazione e scatta.','Frame the Teatro Magnani entrance from the board and take a photo.')},
  tassista:{name:L('Tassista','Taxi driver'),site:'stazione',kind:'route',pay:12,
    route:L('Raggiungi il passeggero alla fermata 1, poi portalo alla destinazione 2.','Reach the passenger at stop 1, then drive to destination 2.')},
  fornaio:{name:L('Fornaio','Baker'),site:'madeleine',kind:'sequence',pay:10,
    tasks:[
      task('Prepara l’impasto della focaccia','Prepare the focaccia dough',[['Farina, acqua e lievito','Flour, water and yeast'],['Crema e cacao','Cream and cocoa'],['Solo olio','Oil alone']],0),
      task('L’impasto ha riposato. Cosa fai?','The dough has rested. What next?',[['Servilo crudo','Serve it raw'],['Stendilo e fai le fossette','Stretch it and press dimples'],['Aggiungi il caffè','Add coffee']],1),
      task('Completa prima del forno','Finish before baking',[['Olio e sale','Oil and salt'],['Latte montato','Steamed milk'],['Zucchero a velo','Icing sugar']],0)
    ]},
  fioraio:{name:L('Fioraio','Florist'),site:'catalog-fioraio',kind:'sequence',pay:10,
    tasks:[
      task('La cliente vuole un mazzo di rose rosse. Scegli il fiore principale.','The customer wants red roses. Choose the main flower.',[['Girasoli','Sunflowers'],['Rose rosse','Red roses'],['Iris','Irises']],1),
      task('Aggiungi il verde al mazzo','Add greenery to the bouquet',[['Eucalipto','Eucalyptus'],['Nastro soltanto','Ribbon only'],['Carta di giornale','Newsprint']],0),
      task('Completa la confezione','Finish the wrapping',[['Lascia tutto sciolto','Leave it loose'],['Avvolgi e lega con un nastro','Wrap and tie with ribbon'],['Immergi la carta','Soak the paper']],1)
    ]},
  giornalista:{name:L('Giornalista','Journalist'),site:'catalog-edicola',kind:'interview',pay:11,
    tasks:[
      task('Ada racconta della piazza. Quale domanda apre il racconto?','Ada talks about the square. Which question opens the story?',[['È vero, sì o no?','Is that true, yes or no?'],['Qual è il suo ricordo più vivido?','What is your most vivid memory?'],['Possiamo saltare?','Can we skip this?']],1),
      task('Un abitante cita una data incerta. Come verifichi?','A resident gives an uncertain date. How do you verify it?',[['La inventi','Invent it'],['La ometti senza chiedere','Omit it without asking'],['Chiedi una fonte o un secondo riscontro','Ask for a source or second confirmation']],2),
      task('Prima di pubblicare una citazione…','Before publishing a quotation…',[['Conferma le parole con la persona','Confirm the words with the speaker'],['Cambiala per renderla più lunga','Change it to be longer'],['Attribuiscila a un altro','Attribute it to someone else']],0)
    ]},
  musicista:{name:L('Musicista','Musician'),site:'catalog-dischi',kind:'rhythm',pay:11,
    route:L('Ripeti le quattro note illuminate, poi la seconda frase musicale.','Repeat the four illuminated notes, then the second phrase.')},
  giardiniere:{name:L('Giardiniere','Gardener'),site:'sanpietro',kind:'sequence',pay:10,
    tasks:[
      task('L’aiuola A è secca, B è già bagnata. Da dove inizi?','Bed A is dry, B is wet. Where do you start?',[['Aiuola B','Bed B'],['Aiuola A','Bed A'],['Nessuna','Neither']],1),
      task('Un albero ha terra asciutta alla base. Come lo curi?','A tree has dry soil at its base. How do you care for it?',[['Annaffia lentamente alla radice','Water slowly at the roots'],['Bagna solo le foglie','Wet only the leaves'],['Scava tra le radici','Dig through the roots']],0),
      task('Le piante sono annaffiate. Completa il giro.','The plants are watered. Finish the round.',[['Calpesta l’aiuola','Trample the bed'],['Allaga il sentiero','Flood the path'],['Raccogli i rifiuti dal prato','Collect litter from the lawn']],2)
    ]},
  fattorino:{name:L('Fattorino in bicicletta','Bicycle courier'),site:'centro',kind:'route',pay:11,
    route:L('Ritira il pacco alla fermata 1 e consegnalo alla fermata 2.','Collect the parcel at stop 1 and deliver it to stop 2.')},
  guida:{name:L('Guida turistica','Tour guide'),site:'duomo',kind:'route',pay:12,
    route:L('Accompagna i visitatori alle tre tappe numerate del tour.','Guide visitors through the three numbered tour stops.')}
} satisfies Record<string,{name:Localized;site:InteriorId;kind:JobKind;pay:number;tasks?:Task[];route?:Localized}>;
export type JobId=keyof typeof jobs;
export const jobIds=Object.keys(jobs) as JobId[];
export const jobCatalog:Record<JobId,{name:Localized;site:InteriorId;kind:JobKind;pay:number;tasks?:Task[];route?:Localized}>=jobs;
export const isJob=(v:unknown):v is JobId=>typeof v==='string' && Object.hasOwn(jobs,v);
