import type { EncounterId } from './encounters';

export type EncounterAction='talk'|'signal'|'rhythm'|'photo'|'timing';
// Each choice retains its own outcome. Actions are optional when a conversation resolves the encounter.
const actions:Record<EncounterId,readonly [EncounterAction,EncounterAction]>={
  coro:['rhythm','signal'],pacchi:['talk','talk'],verso:['signal','talk'],
  filippo:['signal','talk'],piano:['rhythm','talk'],banco:['timing','talk'],
  atlante:['talk','photo'],skate:['photo','talk'],cori:['rhythm','talk'],
  anatre:['timing','photo'],sentiero:['timing','signal'],festa:['talk','signal']
};
const outcomes:Record<EncounterId,readonly [string,string]>={
  coro:['Il coro parte sulla tua sigla.','La campana dà il tempo al coro.'],
  pacchi:['Le etichette tornano sui pacchi giusti.','Il negoziante riconosce le due consegne.'],
  verso:['Il verso viene riconosciuto nella registrazione.','Il viaggiatore racconta da dove arriva il verso.'],
  filippo:['Filippo approva il tuo gracidio in diretta.','Filippo ringrazia il suo nuovo presentatore.'],
  piano:['Il pianista trova il tuo accompagnamento.','Gli spettatori si avvicinano al piano.'],
  banco:['Il banco si ferma prima della discesa.','Il mercato blocca il banco in fuga.'],
  atlante:['L’atlante aiuta a riconoscere il verso.','La fotografia dello Stirone entra nel ricordo.'],
  skate:['Il gruppo ottiene una ripresa da terra.','Il gruppo prepara una ripresa dal balcone.'],
  cori:['Le tribune seguono il tuo tempo.','Le tribune si rispondono senza sovrapporsi.'],
  anatre:['Le anatre attraversano e il trattore riparte.','La fila di anatre viene fotografata.'],
  sentiero:['Gli spettatori ritrovano il percorso illuminato.','I suoni guidano gli spettatori fuori dal bosco.'],
  festa:['Il vincitore viene trovato tra le giostre.','Filippo riconosce il gracidio in diretta.']
};
export function encounterAction(id:EncounterId,index:number):EncounterAction {
  return actions[id][index] ?? 'talk';
}
export function encounterOutcome(id:EncounterId,index:number):string {
  return outcomes[id][index] ?? '';
}
