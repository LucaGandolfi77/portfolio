/* Every word of the game, in Italian and English. */
export const TEXT = {
  it: {
    steps: ['Impasto', 'Sfoglia', 'Ripieno', 'Taglio', 'Cottura', 'A tavola'],
    book: 'Quaderno di ricette', settings: 'Impostazioni', sound: 'Suoni', close: 'Chiudi',
    table: 'Tavolo di cucina. Le frecce muovono la mano, la barra spaziatrice preme.',
    help: 'Dammi una mano', helping: 'Ecco, così…', again: 'Cucina ancora', wait: 'Aspetta un momento…',
    stir: ['Mescola farina e uova', 'Gira piano con il dito, dal centro verso il bordo.'],
    knead: ['Lavora la pasta', 'Spingila con il palmo e lasciala tornare.'],
    roll: ['Tira la sfoglia', 'Passa il mattarello avanti e indietro, finché si allarga.'],
    fill: ['Posa il ripieno', 'Tieni premuto su ogni cerchio e lascia cadere la noce.'],
    fold: ['Copri con il lembo', 'Prendi il bordo in alto e portalo verso di te.'],
    stamp: ['Taglia con lo stampo', 'Premi su ogni gobbetta.'],
    wheel: ['Passa la rotella', 'Scendi con il dito accanto a ogni tortello.'],
    pour: { broth: ['Versa nel brodo', 'Porta il tagliere sopra la pentola.'], water: ['Versa nell’acqua', 'Porta il tagliere sopra la pentola.'] },
    sink: ['Lasciali andare', 'Affondano, poi risalgono. Se vuoi, mescola piano.'],
    early: ['Ancora un momento', 'Sono sul fondo. Tra poco vengono su da soli.'],
    float: ['Sono a galla', 'Quando vuoi, raccoglili con la schiumarola.'],
    grate: ['Una grattugiata', 'Muovi il formaggio avanti e indietro sul piatto.'],
    supper: ['Buon appetito', ''], drawn: 'Tocca il piatto per mangiare, il vetro appannato per disegnare.',
    empty: ['Piatto pulito', 'Fuori nevica, qui si sta bene. Resta quanto vuoi.'],
    cooked: { firm: 'Belli sodi, tengono il morso.', right: 'Morbidi al punto giusto.', soft: 'Tenerissimi, come per i bambini.' },
    cloth: 'Tovaglia', plate: 'Piatto', pot: 'Pentola', clothName: { quadri: 'a quadri', righe: 'a righe', pois: 'a puntini' }, plateName: { filo: 'con il filo blu', salvia: 'verde salvia', terra: 'di terracotta' }, potName: { rame: 'di rame', smalto: 'smaltata blu', latte: 'smaltata chiara' },
    cook: 'Cuciniamo', resume: 'Torna al tavolo', switchTo: 'Comincia questa', needs: 'Occorrente', home: 'In famiglia', never: 'Pagina ancora pulita.',
    times: (n) => (n === 1 ? 'Fatti una volta' : `Fatti ${n} volte`), memory: (d, c, p) => `L’ultima: ${d}, tovaglia ${c}, piatto ${p}.`,
    lang: 'Lingua', big: 'Testo grande', calm: 'Meno movimento', restart: 'Ricomincia questa ricetta', sure: 'Tocca ancora per ricominciare da capo', about: 'Gioco originale di Luca Gandolfi. Oggetti modellati in Blender, 3D con three.js (licenza MIT).', fail: 'Qui il 3D non parte. Prova ad aggiornare il browser o ad aprire il gioco su un altro dispositivo.',
    recipes: {
      parma: { name: 'Anolini in brodo', place: 'Parma', intro: 'Tondi, piccoli, da cucchiaio. A Parma li chiamano anche galleggianti, perché ricordano dei piccoli salvagenti.', list: '4 persone: 300 g di farina e 3 uova; 200 g di Parmigiano Reggiano, 100 g di pangrattato, 1 uovo, noce moscata; 2 litri di brodo di carne.', home: 'Il pangrattato si bagna con il sugo dello stracotto oppure con il solo brodo. Molte case tengono fuori la carne, altre ne tritano un poco. Il bordo può essere liscio o dentellato.' },
      piacenza: { name: 'Anvëin', place: 'Piacenza', intro: 'Gli anolini di Piacenza, più piccoli e spesso a mezzaluna, con lo stracotto nel ripieno.', list: '6 persone: 300 g di farina e 3 uova; 200 g di stracotto tritato fine, 200 g di Grana Padano, 100 g di pangrattato, 1 uovo, noce moscata; 2 litri di brodo.', home: 'In Val d’Arda si fanno tondi e senza carne, solo formaggio e pane. Il brodo «di terza» mette insieme manzo, cappone o gallina, e maiale.' },
      erbetta: { name: 'Tortelli d’erbetta', place: 'Parma', intro: 'Ricotta e bietole, burro e Parmigiano. Tradizione vuole che si mangino all’aperto la sera del 23 giugno, vigilia di San Giovanni, aspettando la rugiada.', list: '4 persone: 200 g di farina e 2 uova; 150 g di ricotta, 150 g di bietole lessate e strizzate, 70 g di Parmigiano Reggiano, noce moscata; burro per condire.', home: 'L’erbetta è la bietola da taglio, non lo spinacio. C’è chi aggiunge un uovo al ripieno e chi no, chi profuma il burro con la salvia e chi non vuole sentirne parlare.' }
    }
  },
  en: {
    steps: ['Dough', 'Sheet', 'Filling', 'Cutting', 'Cooking', 'At the table'],
    book: 'Recipe notebook', settings: 'Settings', sound: 'Sound', close: 'Close',
    table: 'Kitchen table. The arrow keys move your hand, the space bar presses.',
    help: 'Lend me a hand', helping: 'There, like this…', again: 'Cook again', wait: 'One moment…',
    stir: ['Mix flour and eggs', 'Stir slowly with a finger, from the middle outwards.'],
    knead: ['Work the dough', 'Push it with your palm and let it come back.'],
    roll: ['Roll the sheet', 'Take the pin back and forth until the dough spreads.'],
    fill: ['Drop the filling', 'Hold on each circle and let a spoonful fall.'],
    fold: ['Fold it over', 'Take the far edge and bring it towards you.'],
    stamp: ['Cut with the stamp', 'Press on each little hill.'],
    wheel: ['Run the wheel', 'Slide a finger down beside each parcel.'],
    pour: { broth: ['Into the broth', 'Carry the board over the pot.'], water: ['Into the water', 'Carry the board over the pot.'] },
    sink: ['Let them go', 'They sink, then rise. Stir gently if you like.'],
    early: ['A moment more', 'They are at the bottom. They will come up by themselves.'],
    float: ['They are floating', 'Whenever you like, gather them with the skimmer.'],
    grate: ['A little cheese', 'Move the cheese back and forth over the plate.'],
    supper: ['Enjoy your meal', ''], drawn: 'Tap the plate to eat, the misty window to draw.',
    empty: ['Clean plate', 'Snow outside, warm in here. Stay as long as you like.'],
    cooked: { firm: 'Nice and firm, with some bite.', right: 'Tender, just so.', soft: 'Very soft, the way children like them.' },
    cloth: 'Cloth', plate: 'Plate', pot: 'Pot', clothName: { quadri: 'checked', righe: 'striped', pois: 'dotted' }, plateName: { filo: 'blue rim', salvia: 'sage green', terra: 'terracotta' }, potName: { rame: 'copper', smalto: 'blue enamel', latte: 'white enamel' },
    cook: 'Let’s cook', resume: 'Back to the table', switchTo: 'Start this one', needs: 'You need', home: 'From house to house', never: 'This page is still clean.',
    times: (n) => (n === 1 ? 'Made once' : `Made ${n} times`), memory: (d, c, p) => `Last time: ${d}, ${c} cloth, ${p} plate.`,
    lang: 'Language', big: 'Larger text', calm: 'Less motion', restart: 'Start this recipe over', sure: 'Tap again to start from scratch', about: 'An original game by Luca Gandolfi. Objects modelled in Blender, 3D with three.js (MIT licence).', fail: '3D does not start here. Try updating the browser or opening the game on another device.',
    recipes: {
      parma: { name: 'Anolini in broth', place: 'Parma', intro: 'Round, small, made for the spoon. In Parma they are also called floaters, because they look like little life rings.', list: 'Serves 4: 300 g flour and 3 eggs; 200 g Parmigiano Reggiano, 100 g breadcrumbs, 1 egg, nutmeg; 2 litres of meat broth.', home: 'The breadcrumbs are wetted with the juices of a long beef stew, or with broth alone. Many homes leave the meat out, others mince a little in. The edge may be smooth or notched.' },
      piacenza: { name: 'Anvëin', place: 'Piacenza', intro: 'The anolini of Piacenza: smaller, often half-moons, with stewed beef in the filling.', list: 'Serves 6: 300 g flour and 3 eggs; 200 g finely chopped beef stew, 200 g Grana Padano, 100 g breadcrumbs, 1 egg, nutmeg; 2 litres of broth.', home: 'In the Arda valley they are round and meatless, just cheese and bread. The broth “in three” brings together beef, capon or hen, and pork.' },
      erbetta: { name: 'Tortelli d’erbetta', place: 'Parma', intro: 'Ricotta and chard, butter and Parmigiano. By tradition they are eaten outdoors on the evening of 23 June, the eve of Saint John, waiting for the dew.', list: 'Serves 4: 200 g flour and 2 eggs; 150 g ricotta, 150 g chard, boiled and squeezed, 70 g Parmigiano Reggiano, nutmeg; butter to dress.', home: 'Erbetta is leaf chard, not spinach. Some add an egg to the filling, some do not; some scent the butter with sage, and some will not hear of it.' }
    }
  }
};
