import { L, type JobId } from './catalog';
import type { Localized } from '../data/types';
interface Bench { tools:Record<string,Localized>; rounds:{order:Localized;steps:string[];table?:number}[] }
const words=(data:Record<string,[string,string]>):Record<string,Localized> =>
  Object.fromEntries(Object.entries(data).map(([k,[it,en]])=>[k,L(it,en)]));
export const workbenches:Partial<Record<JobId,Bench>>={
  cameriere:{
    tools:words({espresso:['Espresso','Espresso'],acqua:['Acqua','Water'],tè:['Tè','Tea'],focaccia:['Focaccia','Focaccia'],cappuccino:['Cappuccino','Cappuccino']}),
    rounds:[
      {order:L('Tavolo 2 · espresso e acqua','Table 2 · espresso and water'),steps:['espresso','acqua'],table:2},
      {order:L('Tavolo 1 · cappuccino e focaccia','Table 1 · cappuccino and focaccia'),steps:['cappuccino','focaccia'],table:1},
      {order:L('Tavolo 3 · tè e acqua','Table 3 · tea and water'),steps:['tè','acqua'],table:3}
    ]
  },
  barista:{
    tools:words({dose:['Dosa il caffè','Dose coffee'],estrai:['Estrai espresso','Pull espresso'],latte:['Monta il latte','Steam milk'],versa:['Versa la schiuma','Pour foam'],cacao:['Aggiungi cacao','Add cocoa']}),
    rounds:[
      {order:L('Espresso','Espresso'),steps:['dose','estrai']},
      {order:L('Cappuccino','Cappuccino'),steps:['dose','estrai','latte','versa']},
      {order:L('Cappuccino al cacao','Cocoa cappuccino'),steps:['dose','estrai','latte','versa','cacao']}
    ]
  },
  fornaio:{
    tools:words({impasto:['Impasta','Mix dough'],riposo:['Lascia lievitare','Let rise'],stendi:['Stendi','Stretch'],olio:['Olio e sale','Oil and salt'],forno:['Inforna','Bake'],crema:['Aggiungi crema','Add cream']}),
    rounds:[
      {order:L('Pane del borgo','Town bread'),steps:['impasto','riposo','forno']},
      {order:L('Focaccia','Focaccia'),steps:['impasto','riposo','stendi','olio','forno']},
      {order:L('Focaccia appena sfornata','Fresh focaccia'),steps:['impasto','riposo','stendi','olio','forno']}
    ]
  },
  fioraio:{
    tools:words({rose:['Rose rosse','Red roses'],girasoli:['Girasoli','Sunflowers'],iris:['Iris','Irises'],verde:['Eucalipto','Eucalyptus'],nastro:['Nastro','Ribbon'],carta:['Carta','Wrapping paper']}),
    rounds:[
      {order:L('Rose rosse, verde e nastro','Red roses, greenery and ribbon'),steps:['rose','verde','carta','nastro']},
      {order:L('Girasoli con verde e nastro','Sunflowers with greenery and ribbon'),steps:['girasoli','verde','carta','nastro']},
      {order:L('Iris incartati con nastro','Wrapped irises with ribbon'),steps:['iris','carta','nastro']}
    ]
  },
  giardiniere:{
    tools:words({acqua:['Annaffia alla radice','Water at roots'],suolo:['Controlla il terreno','Check soil'],pota:['Pota i rami secchi','Prune dead branches'],rifiuti:['Raccogli i rifiuti','Collect litter'],allaga:['Allaga il prato','Flood the lawn']}),
    rounds:[
      {order:L('Aiuola secca · controlla e annaffia','Dry flower bed · check and water'),steps:['suolo','acqua']},
      {order:L('Albero con rami secchi · controlla e pota','Tree with dead branches · check and prune'),steps:['suolo','pota']},
      {order:L('Prato con rifiuti · pulisci e controlla','Litter on lawn · clean and check'),steps:['rifiuti','suolo']}
    ]
  }
};
