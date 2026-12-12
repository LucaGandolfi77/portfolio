/* Pocket Tails: all text, English first and Italian second, in one table: key -> [en, it]. It is turned into the nested dictionary the
   shared i18n kit expects. {name}-style placeholders are filled by t(key, {name}). */
import { createI18n } from '../../_kit/i18n.js';

export const TABLE = {
  /* app */
  'title': ['Pocket Tails', 'Pocket Tails'],
  'tagline': ['Adopt. Care. Play.', 'Adotta. Coccola. Gioca.'],
  'loading': ['Fluffing the pillows…', 'Sprimacciando i cuscini…'],
  'continue': ['Continue', 'Continua'], 'newgame': ['Adopt a friend', 'Adotta un amico'], 'start': ['Start', 'Inizia'],
  'rotate': ['Please turn your phone upright', 'Gira il telefono in verticale'],
  'offline': ['Works offline', 'Funziona offline'],
  'install': ['Add to Home Screen for the full-screen experience: Share, then "Add to Home Screen".', 'Per giocare a schermo intero: Condividi, poi «Aggiungi alla schermata Home».'],
  'nogl': ['This device cannot show 3D graphics. Try another browser.', 'Questo dispositivo non mostra la grafica 3D. Prova un altro browser.'],
  'back': ['Back', 'Indietro'], 'ok': ['OK', 'OK'], 'close': ['Close', 'Chiudi'], 'cancel': ['Cancel', 'Annulla'], 'yes': ['Yes', 'Sì'], 'no': ['No', 'No'], 'again': ['Again', 'Ancora'], 'done': ['Done', 'Fatto'],
  /* shelter */
  'shelter.title': ['The Little Shelter', 'Il Piccolo Rifugio'],
  'shelter.sub': ['Who will come home with you?', 'Chi verrà a casa con te?'],
  'shelter.dog': ['Puppy', 'Cucciolo'], 'shelter.cat': ['Kitten', 'Gattino'],
  'shelter.name': ['Name', 'Nome'], 'shelter.namehint': ['Pick a name', 'Scegli un nome'],
  'shelter.adopt': ['Adopt', 'Adotta'], 'shelter.coat': ['Coat colour', 'Colore del mantello'], 'shelter.patch': ['Markings', 'Macchie'],
  'shelter.breed': ['Breed', 'Razza'], 'shelter.full': ['Your home is full (4 pets).', 'La casa è piena (4 animali).'], 'shelter.welcome': ['{name} is home!', '{name} è a casa!'],
  /* species / moods / needs */
  'species.dog': ['Dog', 'Cane'], 'species.cat': ['Cat', 'Gatto'],
  'need.hunger': ['Food', 'Cibo'], 'need.thirst': ['Water', 'Acqua'], 'need.clean': ['Clean', 'Pulito'], 'need.energy': ['Energy', 'Energia'], 'need.fun': ['Fun', 'Gioco'],
  'mood.ecstatic': ['over the moon', 'al settimo cielo'], 'mood.happy': ['happy', 'felice'], 'mood.content': ['content', 'tranquillo'], 'mood.wants': ['wants something', 'vuole qualcosa'],
  'mood.sulky': ['a bit sulky', 'un po\' imbronciato'], 'mood.sleepy': ['sleepy', 'assonnato'], 'mood.asleep': ['asleep', 'dorme'],
  'bond.label': ['Bond', 'Legame'], 'level': ['Level {n}', 'Livello {n}'], 'bond.up': ['{name} trusts you more! Bond level {n}', '{name} si fida di più! Legame livello {n}'],
  /* tools */
  'tool.pet': ['Cuddle', 'Coccole'], 'tool.feed': ['Feed', 'Cibo'], 'tool.water': ['Water', 'Acqua'], 'tool.brush': ['Brush', 'Spazzola'], 'tool.bath': ['Bath', 'Bagnetto'],
  'tool.train': ['Train', 'Allena'], 'tool.play': ['Play', 'Gioca'], 'tool.sleep': ['Sleep', 'Nanna'], 'tool.wake': ['Wake', 'Sveglia'], 'tool.walk': ['Walk', 'Passeggiata'],
  'tool.shop': ['Shop', 'Negozio'], 'tool.home': ['Decor', 'Casa'], 'tool.wear': ['Style', 'Look'], 'tool.menu': ['Menu', 'Menu'], 'tool.toy': ['Toy', 'Giochi'],
  'hint.pet': ['Stroke your pet with a finger. Ears and chin are favourites!', 'Accarezza con un dito. Orecchie e mento sono i preferiti!'],
  'hint.pet2': ['Hold on the tummy when you are close friends.', 'Tieni premuto sulla pancia quando siete amici.'],
  'hint.brush': ['Brush along the fur.', 'Spazzola lungo il pelo.'], 'hint.lather': ['Rub to make bubbles!', 'Strofina per fare le bolle!'], 'hint.rinse': ['Now rub again to rinse.', 'Ora strofina di nuovo per sciacquare.'],
  'hint.train': ['Draw a trick on the screen, then give a treat!', 'Disegna un trucco sullo schermo, poi dai un premio!'], 'hint.toy': ['Tap the floor to throw the toy.', 'Tocca il pavimento per lanciare il gioco.'],
  'hint.call': ['Tap the floor to call your pet.', 'Tocca il pavimento per chiamare il tuo amico.'],
  'toast.fed': ['Yum!', 'Gnam!'], 'toast.full': ['{name} is full.', '{name} è sazio.'], 'toast.drank': ['Slurp!', 'Glug!'], 'toast.nothirst': ['{name} is not thirsty.', '{name} non ha sete.'],
  'toast.clean': ['Squeaky clean!', 'Pulitissimo!'], 'toast.asleep': ['Shh, {name} is sleeping.', 'Shh, {name} dorme.'], 'toast.tired': ['{name} is too tired for that.', '{name} è troppo stanco.'],
  'toast.nofood': ['No more of that. Visit the shop!', 'Finito! Passa dal negozio.'], 'toast.notreat': ['No treats left!', 'Niente premi!'],
  'toast.coins': ['+{n} coins', '+{n} monete'], 'toast.saved': ['Saved', 'Salvato'], 'toast.nope': ['Not enough coins', 'Monete insufficienti'], 'toast.bought': ['Bought!', 'Comprato!'], 'toast.owned': ['You already own it', 'Ce l\'hai già'],
  /* food */
  'food.title': ['Dinner time', 'È ora di mangiare'], 'food.kibble': ['Kibble', 'Crocchette'], 'food.biscuit': ['Biscuits', 'Biscotti'], 'food.chicken': ['Chicken bites', 'Bocconcini di pollo'], 'food.tuna': ['Tuna flakes', 'Scaglie di tonno'], 'food.cake': ['Pet cake', 'Torta per pet'],
  'food.treat': ['Training treats', 'Premietti'], 'food.free': ['free', 'gratis'], 'food.left': ['×{n}', '×{n}'],
  /* training */
  'train.title': ['Tricks', 'Trucchi'], 'train.draw': ['Draw: {g}', 'Disegna: {g}'], 'train.locked': ['Needs bond level {n}', 'Serve legame livello {n}'],
  'train.treat': ['Treat!', 'Premio!'], 'train.click': ['Click!', 'Click!'], 'train.good': ['Good {name}!', 'Bravo {name}!'], 'train.oops': ['{name} is still learning…', '{name} sta ancora imparando…'],
  'train.levelup': ['{trick} level {n}!', '{trick} livello {n}!'], 'train.hold': ['Draw a trick, or tap the 🦴 to reward.', 'Disegna un trucco, o tocca il 🦴 per premiare.'], 'train.sulk': ['{name} is not in the mood.', '{name} non è ddell\'umore.'],
  'train.mastered': ['Mastered', 'Maestro'],
  'g.up': ['swipe up', 'scorri su'], 'g.down': ['swipe down', 'scorri giù'], 'g.left': ['swipe left', 'scorri a sinistra'], 'g.right': ['swipe right', 'scorri a destra'], 'g.circle': ['draw a circle', 'disegna un cerchio'], 'g.zigzag': ['zigzag', 'zigzag'],
  'trick.sit': ['Sit', 'Seduto'], 'trick.paw': ['Shake paw', 'Dai la zampa'], 'trick.spin': ['Spin', 'Gira'], 'trick.roll': ['Roll over', 'Rotola'], 'trick.dead': ['Play dead', 'Fai il morto'],
  'trick.highfive': ['High five', 'Batti il cinque'], 'trick.jump': ['Jump', 'Salta'], 'trick.fetch': ['Fetch', 'Riporta'],
  /* play */
  'play.title': ['Playtime', 'Ora di giocare'], 'play.toys': ['Toys', 'Giochi'], 'play.games': ['Games', 'Minigiochi'],
  'game.frisbee': ['Frisbee Fetch', 'Frisbee'], 'game.laser': ['Dot Chase', 'Caccia al puntino'], 'game.agility': ['Agility Course', 'Percorso agility'], 'game.hide': ['Hide & Seek', 'Nascondino'], 'game.walk': ['Park Walk', 'Passeggiata al parco'],
  'game.how.frisbee': ['Swipe up to throw. Catches in mid-air score double!', 'Scorri in su per lanciare. Prese al volo valgono doppio!'],
  'game.how.laser': ['Drag the red dot. Keep it moving, then stop to let your cat pounce!', 'Trascina il puntino rosso. Muovilo, poi fermati: il gatto salta!'],
  'game.how.agility': ['Swipe sideways to change lane, up to jump, down to crawl.', 'Scorri di lato per cambiare corsia, su per saltare, giù per strisciare.'],
  'game.how.hide': ['{name} is hiding! Tap the spots to find them.', '{name} si nasconde! Tocca i posti per trovarlo.'],
  'game.how.walk': ['Swipe to steer, jump puddles, tap friends to say hi.', 'Scorri per sterzare, salta le pozzanghere, tocca gli amici per salutare.'],
  'game.for.dog': ['best with dogs', 'ideale per cani'], 'game.for.cat': ['best with cats', 'ideale per gatti'], 'game.for.both': ['for everyone', 'per tutti'],
  'game.go': ['Go!', 'Via!'], 'game.score': ['Score', 'Punti'], 'game.time': ['Time', 'Tempo'], 'game.throws': ['Throws', 'Lanci'], 'game.round': ['Round {n}/{m}', 'Turno {n}/{m}'],
  'game.result': ['Well played!', 'Ben giocato!'], 'game.best': ['New best!', 'Nuovo record!'], 'game.coins': ['+{n} coins', '+{n} monete'], 'game.stars': ['{n} stars', '{n} stelle'],
  'game.air': ['Air catch!', 'Presa al volo!'], 'game.catch': ['Caught!', 'Preso!'], 'game.miss': ['Missed', 'Mancato'], 'game.got': ['Got it!', 'Preso!'], 'game.found': ['Found!', 'Trovato!'], 'game.cold': ['Not here…', 'Qui no…'],
  'game.clean': ['Clean!', 'Pulito!'], 'game.stumble': ['Oops!', 'Ops!'], 'game.friend': ['New friend!', 'Nuovo amico!'], 'game.finish': ['Finish!', 'Traguardo!'], 'game.lives': ['Lives', 'Vite'],
  'game.tired': ['{name} is too tired to play.', '{name} è troppo stanco per giocare.'],
  'game.wrongpet': ['{name} would rather do something else, but joins in!', '{name} preferirebbe altro, ma partecipa!'],
  /* shop */
  'shop.title': ['Shop', 'Negozio'], 'shop.food': ['Food', 'Cibo'], 'shop.toys': ['Toys', 'Giochi'], 'shop.wear': ['Style', 'Look'], 'shop.home': ['Home', 'Casa'],
  'shop.buy': ['Buy', 'Compra'], 'shop.owned': ['Owned', 'Posseduto'], 'shop.pack': ['pack of {n}', 'confezione da {n}'],
  /* decor / wardrobe */
  'decor.title': ['Decorate', 'Arreda'], 'wear.title': ['Style {name}', 'Look di {name}'], 'wear.collar': ['Collar', 'Collare'], 'wear.hat': ['Hat', 'Cappello'], 'wear.none': ['None', 'Niente'], 'wear.dye': ['Coat colour', 'Colore'],
  'slot.wall': ['Walls', 'Pareti'], 'slot.floor': ['Floor', 'Pavimento'], 'slot.rug': ['Rug', 'Tappeto'], 'slot.bed': ['Bed', 'Cuccia'], 'slot.post': ['Scratcher', 'Tiragraffi'], 'slot.plant': ['Plant', 'Pianta'], 'slot.lamp': ['Lamp', 'Lampada'], 'slot.art': ['Picture', 'Quadro'], 'slot.shelf': ['Shelf', 'Mensola'], 'slot.box': ['Box', 'Scatola'],
  'decor.none': ['Empty', 'Vuoto'],
  /* items */
  'item.ball': ['Bouncy ball', 'Pallina'], 'item.bone': ['Chew bone', 'Osso da mordere'], 'item.plush': ['Plush friend', 'Peluche'], 'item.mouse': ['Toy mouse', 'Topolino'], 'item.feather': ['Feather wand', 'Bacchetta con piuma'], 'item.frisbee': ['Frisbee', 'Frisbee'], 'item.squeaky': ['Squeaky chick', 'Pulcino che pigola'],
  'item.collar_red': ['Red collar', 'Collare rosso'], 'item.collar_mint': ['Mint collar', 'Collare menta'], 'item.collar_sky': ['Sky collar', 'Collare cielo'], 'item.collar_bell': ['Bell collar', 'Collare con campanella'], 'item.collar_star': ['Star collar', 'Collare stellato'], 'item.bandana': ['Bandana', 'Bandana'],
  'item.hat_party': ['Party hat', 'Cappellino da festa'], 'item.hat_crown': ['Little crown', 'Coroncina'], 'item.hat_bow': ['Bow', 'Fiocco'], 'item.hat_flower': ['Flower', 'Fiore'], 'item.hat_beret': ['Beret', 'Basco'], 'item.hat_glasses': ['Sunglasses', 'Occhiali da sole'],
  'item.wall_peach': ['Peach', 'Pesca'], 'item.wall_mint': ['Mint', 'Menta'], 'item.wall_sky': ['Sky', 'Cielo'], 'item.wall_lilac': ['Lilac', 'Lilla'], 'item.wall_butter': ['Butter', 'Burro'],
  'item.floor_oak': ['Oak', 'Rovere'], 'item.floor_pine': ['Pine', 'Pino'], 'item.floor_slate': ['Slate', 'Ardesia'], 'item.floor_rose': ['Rose', 'Rosa'],
  'item.rug_round': ['Round rug', 'Tappeto rotondo'], 'item.rug_stripe': ['Striped rug', 'Tappeto a righe'], 'item.rug_leaf': ['Leaf rug', 'Tappeto foglia'],
  'item.bed_dog': ['Dog bed', 'Cuccia per cani'], 'item.bed_cat': ['Cat basket', 'Cesto per gatti'], 'item.bed_cloud': ['Cloud bed', 'Letto nuvola'],
  'item.post_sisal': ['Scratching post', 'Tiragraffi'], 'item.post_tree': ['Cat tree', 'Albero per gatti'], 'item.plant_fern': ['Fern', 'Felce'], 'item.plant_cactus': ['Cactus', 'Cactus'], 'item.lamp_moon': ['Moon lamp', 'Lampada luna'],
  'item.art_paws': ['Paw print', 'Impronte'], 'item.art_fish': ['Fish picture', 'Quadro col pesce'], 'item.shelf_books': ['Bookshelf', 'Mensola coi libri'], 'item.box_cardboard': ['Cardboard box', 'Scatola di cartone'], 'item.box_tunnel': ['Play tunnel', 'Tunnel da gioco'],
  'item.treat': ['Training treats', 'Premietti'],
  /* breeds */
  'breed.honeycrumb': ['Honeycrumb', 'Honeycrumb'], 'breed.cloudpuff': ['Cloudpuff', 'Cloudpuff'], 'breed.domino': ['Domino', 'Domino'], 'breed.bramble': ['Bramble', 'Bramble'], 'breed.mochi': ['Mochi', 'Mochi'], 'breed.waffle': ['Waffle', 'Waffle'], 'breed.storm': ['Stormcoat', 'Stormcoat'], 'breed.cocoa': ['Cocoa', 'Cocoa'],
  'breed.marmalade': ['Marmalade', 'Marmalade'], 'breed.tux': ['Tuxedo', 'Smoking'], 'breed.patches': ['Patchwork', 'Patchwork'], 'breed.mist': ['Mist', 'Mist'], 'breed.sesame': ['Sesame', 'Sesame'], 'breed.snowdrop': ['Snowdrop', 'Bucaneve'], 'breed.midnight': ['Midnight', 'Mezzanotte'], 'breed.clover': ['Clover', 'Trifoglio'],
  'breed.d.honeycrumb': ['Golden, floppy-eared and endlessly friendly.', 'Dorato, orecchie morbide e amicizia infinita.'], 'breed.d.cloudpuff': ['A curly white cloud on four paws.', 'Una nuvola bianca e riccia su quattro zampe.'],
  'breed.d.domino': ['Spotted, silly and quick.', 'Pezzato, buffo e veloce.'], 'breed.d.bramble': ['Scruffy terrier with big opinions.', 'Terrier spettinato con grandi idee.'],
  'breed.d.mochi': ['Round, squishy and very sleepy.', 'Tondo, morbido e sempre assonnato.'], 'breed.d.waffle': ['Tiny legs, huge ears, big heart.', 'Zampine corte, orecchie enormi, cuore grande.'],
  'breed.d.storm': ['Tall and fluffy with a masked face.', 'Alto e soffice, col muso mascherato.'], 'breed.d.cocoa': ['Chocolate brown and gentle.', 'Marrone cioccolato e dolce.'],
  'breed.d.marmalade': ['Orange tabby who loves sunbeams.', 'Tigrato arancione che ama il sole.'], 'breed.d.tux': ['Dressed for dinner, every day.', 'Sempre vestito per la cena.'],
  'breed.d.patches': ['A patchwork of orange and black.', 'Un patchwork di arancio e nero.'], 'breed.d.mist': ['Soft grey with a velvet purr.', 'Grigio morbido, fusa di velluto.'],
  'breed.d.sesame': ['Slender, vocal and curious.', 'Snello, chiacchierone e curioso.'], 'breed.d.snowdrop': ['A fluffy white snowball.', 'Una soffice palla di neve.'],
  'breed.d.midnight': ['Sleek black with sparkling eyes.', 'Nero lucido, occhi scintillanti.'], 'breed.d.clover': ['Silver freckles and folded ears.', 'Lentiggini d\'argento e orecchie piegate.'],
  /* daily, welcome back */
  'daily.title': ['Daily gift', 'Regalo del giorno'], 'daily.streak': ['Day {n} of 7', 'Giorno {n} di 7'], 'daily.claim': ['Claim', 'Ritira'], 'daily.treats': ['+{n} treats', '+{n} premietti'],
  'welcome.title': ['Welcome back!', 'Bentornato!'], 'welcome.away': ['You were away for about {h} h.', 'Sei stato via circa {h} h.'], 'welcome.gift': ['They found {n} coins for you!', 'Hanno trovato {n} monete per te!'],
  'welcome.napped': ['{name} napped and is a little hungrier.', '{name} ha fatto un pisolino e ha un po\' più fame.'], 'welcome.missed': ['{name} missed you!', '{name} sentiva la tua mancanza!'],
  /* settings */
  'set.title': ['Settings', 'Impostazioni'], 'set.sound': ['Sound effects', 'Effetti sonori'], 'set.music': ['Music', 'Musica'], 'set.quality': ['Graphics', 'Grafica'], 'set.q.auto': ['Auto', 'Auto'], 'set.q.low': ['Low', 'Bassa'], 'set.q.medium': ['Medium', 'Media'], 'set.q.high': ['High', 'Alta'],
  'set.lang': ['Language', 'Lingua'], 'set.motion': ['Reduce motion', 'Riduci movimento'], 'set.hints': ['Show hints', 'Mostra suggerimenti'], 'set.reset': ['Erase everything', 'Cancella tutto'], 'set.resetq': ['Erase all pets and progress? This cannot be undone.', 'Cancellare animali e progressi? Non si può annullare.'],
  'set.about': ['Pocket Tails is an original game. All pets, art and sounds are made for it.', 'Pocket Tails è un gioco originale. Animali, grafica e suoni sono stati creati per lui.'],
  'set.storage': ['Your progress is saved on this device.', 'I progressi sono salvati su questo dispositivo.'],
  /* misc */
  'weather.clear': ['Sunny', 'Sereno'], 'weather.cloudy': ['Cloudy', 'Nuvoloso'], 'weather.rain': ['Rainy', 'Pioggia'], 'weather.snow': ['Snowy', 'Neve'], 'weather.fog': ['Foggy', 'Nebbia'],
  'phase.morning': ['Morning', 'Mattina'], 'phase.day': ['Day', 'Giorno'], 'phase.evening': ['Evening', 'Sera'], 'phase.night': ['Night', 'Notte'],
  'pets.switch': ['Switch pet', 'Cambia animale'], 'pets.add': ['Adopt another', 'Adotta un altro'],
  'walk.rain': ['Rainy walks are puddle fun!', 'Con la pioggia, che bello saltare nelle pozzanghere!'], 'walk.home': ['Back home', 'Torna a casa'],
  'friend.hi': ['{a} met {b}!', '{a} ha incontrato {b}!'],
};

function nest(index) {
  const out = {};
  for (const [key, pair] of Object.entries(TABLE)) {
    const parts = key.split('.'); let o = out;
    for (let i = 0; i < parts.length - 1; i++) { if (typeof o[parts[i]] !== 'object') o[parts[i]] = o[parts[i]] === undefined ? {} : { _: o[parts[i]] }; o = o[parts[i]]; }
    const last = parts[parts.length - 1];
    if (typeof o[last] === 'object') o[last]._ = pair[index]; else o[last] = pair[index];
  }
  return out;
}
/* Keys that are both a leaf and a prefix (like "shelter.name" vs nothing, or "breed.d") are avoided in the table; nest() would turn the leaf into {_:..}. */
const flatCheck = Object.keys(TABLE);
for (const k of flatCheck) for (const j of flatCheck) if (j !== k && j.startsWith(k + '.')) throw new Error('i18n key clash: ' + k + ' / ' + j);

export const i18n = createI18n({ en: nest(0), it: nest(1) }, 'en');
export const t = (key, vars) => i18n.t(key, vars);
export const getLang = () => i18n.getLang();
export const setLang = (l) => i18n.setLang(l);
/** Applies data-i18n (text) and data-i18n-aria (aria-label) attributes under root. */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.setAttribute('placeholder', t(el.dataset.i18nPh)); });
  document.documentElement.lang = getLang();
}
