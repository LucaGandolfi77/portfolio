export const encounters = [
  {id:'coro',place:'piazza-duomo',title:'La nota del coro',text:'Il coro cerca la nota iniziale.',choices:['Suggerisci la sigla','Cita la campana']},
  {id:'pacchi',place:'via-emilia',title:'Pacchi sotto i portici',text:'Due pacchi hanno scambiato le etichette.',choices:['Leggi gli indirizzi','Chiedi al negoziante']},
  {id:'verso',place:'stazione',title:'Un verso sul binario',text:'Un viaggiatore ha registrato un verso misterioso.',choices:['Confronta la registrazione','Chiedi al viaggiatore']},
  {id:'filippo',place:'scarlet',title:'Filippo in diretta',text:'Filippo cerca un annunciatore per la sua puntata.',choices:['Imita il gracidio','Presenta Filippo']},
  {id:'piano',place:'teatro',title:'Prova in strada',text:'Un pianista vuole provare davanti al pubblico.',choices:['Accompagna il pianista','Invita gli spettatori']},
  {id:'banco',place:'garibaldi',title:'Il banco in fuga',text:'Il vento spinge un banco a rotelle.',choices:['Fermalo a piedi','Avvisa il mercato']},
  {id:'atlante',place:'stirone',title:'Il verso dello Stirone',text:'Il registratore ha catturato un verso misterioso.',choices:['Consulta l’atlante','Fai una foto naturalistica']},
  {id:'skate',place:'azalee',title:'Il videoclip',text:'Un gruppo cerca un operatore per il videoclip.',choices:['Riprendi da terra','Suggerisci il balcone']},
  {id:'cori',place:'stadio',title:'Due cori',text:'Le due tribune si coprono a vicenda.',choices:['Dirigi a tempo','Alterna le tribune']},
  {id:'anatre',place:'istituto-agrario',title:'Il corteo delle anatre',text:'Un trattore aspetta che passi una fila di anatre.',choices:['Apri la strada','Fotografa la fila']},
  {id:'sentiero',place:'pioppi',title:'Il sentiero della sera',text:'Gli spettatori cercano il percorso nel bosco.',choices:['Indica le luci','Segui i suoni']},
  {id:'festa',place:'fair',title:'Il vincitore',text:'Filippo deve annunciare il vincitore alla festa.',choices:['Cercalo tra le giostre','Imita il gracidio']}
] as const;
export type EncounterId=typeof encounters[number]['id'];
