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
  /* ---- 0.2: the living world ---- */
  'hub.intro': ['Everything else you can do together is here. New things are tagged.', 'Qui trovi tutto il resto da fare insieme. Le novità hanno un cartellino.'], 'hub.new': ['new', 'nuovo'],
  'hub.title': ['More fun', 'Altro da fare'], 'hub.album': ['Album', 'Album'], 'hub.kitchen': ['Kitchen', 'Cucina'], 'hub.family': ['Family', 'Famiglia'], 'hub.visits': ['Visits', 'Visite'], 'hub.photo': ['Photo', 'Foto'],
  'hub.lullaby': ['Lullaby', 'Ninna nanna'], 'hub.tailor': ['Tailor', 'Sarto'], 'hub.today': ['Today', 'Oggi'], 'hub.profile': ['About me', 'Chi sono'],
  'album.title': ['Album', 'Album'], 'album.stickers': ['Stickers', 'Figurine'], 'album.photos': ['Photos', 'Foto'], 'album.count': ['{n} of {m} stickers', '{n} figurine su {m}'], 'album.loading': ['Looking for photos…', 'Cerco le foto…'],
  'album.nophotos': ['No photos yet. Open More fun, then Photo!', 'Ancora nessuna foto. Apri Altro da fare, poi Foto!'], 'album.photo': ['Photo', 'Foto'],
  'photo.share': ['Share', 'Condividi'], 'photo.save': ['Save', 'Salva'], 'photo.keep': ['Keep in album', 'Tieni nell\'album'], 'photo.full': ['Could not keep it: the album is full or storage is unavailable. Use Save instead.', 'Non riesco a tenerla: l\'album è pieno o la memoria non è disponibile. Usa Salva.'], 'photo.kept': ['Saved in the album', 'Salvata nell\'album'], 'photo.delete': ['Delete', 'Elimina'],
  'photo.hold': ['On iPhone you can also press and hold the picture.', 'Su iPhone puoi anche tenere premuta la foto.'], 'photo.shoot': ['Take photo', 'Scatta'],
  'frame.sticker': ['Sticker', 'Adesivo'], 'frame.polaroid': ['Polaroid', 'Polaroid'], 'frame.hearts': ['Hearts', 'Cuori'], 'frame.stars': ['Stars', 'Stelle'], 'frame.paws': ['Paws', 'Zampette'],
  /* stickers */
  'ach.first_meal': ['First meal', 'Primo pasto'], 'ach.d.first_meal': ['Feed a pet.', 'Dai da mangiare a un animale.'],
  'ach.first_bath': ['Bubble time', 'Ora delle bolle'], 'ach.d.first_bath': ['Give a full bath.', 'Fai un bagnetto completo.'],
  'ach.first_brush': ['Silky coat', 'Pelo di seta'], 'ach.d.first_brush': ['Brush a pet.', 'Spazzola un animale.'],
  'ach.first_cuddle': ['First cuddle', 'Prime coccole'], 'ach.d.first_cuddle': ['Stroke a pet.', 'Accarezza un animale.'],
  'ach.first_trick': ['Clever one', 'Che furbo'], 'ach.d.first_trick': ['Do a trick.', 'Fai un trucco.'],
  'ach.trick_master': ['Trick master', 'Maestro di trucchi'], 'ach.d.trick_master': ['Master one trick (level 5).', 'Padroneggia un trucco (livello 5).'],
  'ach.first_game': ['Game on', 'Si gioca'], 'ach.d.first_game': ['Finish a mini-game.', 'Finisci un minigioco.'],
  'ach.all_games': ['Big top', 'Re del circo'], 'ach.d.all_games': ['Play every mini-game once.', 'Gioca a ogni minigioco almeno una volta.'],
  'ach.three_stars': ['Shining star', 'Stella splendente'], 'ach.d.three_stars': ['Win 3 stars in a game.', 'Vinci 3 stelle in un gioco.'],
  'ach.bond5': ['Best friends', 'Migliori amici'], 'ach.d.bond5': ['Reach bond level 5.', 'Raggiungi il legame livello 5.'],
  'ach.bond10': ['Soul mates', 'Anime gemelle'], 'ach.d.bond10': ['Reach bond level 10.', 'Raggiungi il legame livello 10.'],
  'ach.family': ['Full house', 'Casa piena'], 'ach.d.family': ['Live with 3 pets.', 'Vivi con 3 animali.'],
  'ach.streak7': ['A whole week', 'Una settimana intera'], 'ach.d.streak7': ['Claim the daily gift 7 days in a row.', 'Ritira il regalo 7 giorni di fila.'],
  'ach.weather': ['Weather watcher', 'Osservatore del cielo'], 'ach.d.weather': ['See 3 different kinds of weather.', 'Vedi 3 tipi di meteo diversi.'],
  'ach.night_owl': ['Night owl', 'Gufo notturno'], 'ach.d.night_owl': ['Play at night.', 'Gioca di notte.'],
  'ach.chef': ['Little chef', 'Piccolo chef'], 'ach.d.chef': ['Cook a dish.', 'Cucina un piatto.'],
  'ach.gourmet': ['Gourmet', 'Gourmet'], 'ach.d.gourmet': ['Cook 10 dishes.', 'Cucina 10 piatti.'],
  'ach.egg': ['Surprise!', 'Sorpresa!'], 'ach.d.egg': ['Hatch an egg.', 'Fai schiudere un uovo.'],
  'ach.visitor': ['Good neighbour', 'Buon vicino'], 'ach.d.visitor': ['Host a friend\'s pet.', 'Ospita l\'animale di un amico.'],
  'ach.photographer': ['Say cheese', 'Sorridi!'], 'ach.d.photographer': ['Take a photo.', 'Scatta una foto.'],
  'ach.stylist': ['Fresh look', 'Nuovo look'], 'ach.d.stylist': ['Recolour a coat at the tailor.', 'Cambia il mantello dal sarto.'],
  'ach.angler': ['Angler', 'Pescatore'], 'ach.d.angler': ['Fish 10 fish out of the pond.', 'Pesca 10 pesci dallo stagno.'],
  'ach.treasure': ['Treasure hunter', 'Cacciatore di tesori'], 'ach.d.treasure': ['Find 5 treasures.', 'Trova 5 tesori.'],
  'ach.rhythm': ['In rhythm', 'A tempo'], 'ach.d.rhythm': ['Hit 20 perfect notes.', 'Fai 20 note perfette.'],
  'ach.lullaby': ['Sweet dreams', 'Sogni d\'oro'], 'ach.d.lullaby': ['Play a lullaby for a minute.', 'Ascolta una ninna nanna per un minuto.'],
  'ach.rich': ['Piggy bank', 'Salvadanaio'], 'ach.d.rich': ['Earn 500 coins in games.', 'Guadagna 500 monete giocando.'],
  'ach.decorator': ['Interior designer', 'Arredatore'], 'ach.d.decorator': ['Own 12 home items.', 'Possiedi 12 oggetti per la casa.'],
  'ach.wardrobe': ['Fashion fan', 'Fan della moda'], 'ach.d.wardrobe': ['Own 10 style items.', 'Possiedi 10 accessori.'],
  'ach.trait_set': ['Colourful crew', 'Banda variopinta'], 'ach.d.trait_set': ['Have 4 different traits in your home.', 'Avere 4 caratteri diversi in casa.'],
  /* kitchen */
  'kitchen.title': ['Kitchen', 'Cucina'], 'kitchen.how': ['Games bring ingredients home. Cook a dish, then serve it from the Feed menu: it gives a boost for a while.', 'I giochi portano a casa gli ingredienti. Cucina un piatto e servilo dal menu Cibo: dà un bonus per un po\'.'],
  'kitchen.cook': ['Cook', 'Cucina'], 'kitchen.cooked': ['{dish} is ready!', '{dish} è pronto!'],
  'ing.berry': ['Berries', 'Frutti di bosco'], 'ing.fish': ['Fish', 'Pesce'], 'ing.herb': ['Herbs', 'Erbette'], 'ing.honey': ['Honey', 'Miele'], 'ing.carrot': ['Carrots', 'Carote'],
  'dish.berry_mash': ['Berry mash', 'Purè di bacche'], 'dish.fish_stew': ['Fish stew', 'Zuppa di pesce'], 'dish.honey_cake': ['Honey cake', 'Torta al miele'], 'dish.carrot_crunch': ['Carrot crunch', 'Carote croccanti'], 'dish.herb_tea': ['Herbal tea', 'Tisana alle erbe'], 'dish.berry_pie': ['Berry pie', 'Crostata di bacche'],
  'buff.lucky': ['Lucky', 'Fortunato'], 'buff.d.lucky': ['+25% coins from games', '+25% monete dai giochi'], 'buff.glow': ['Glow', 'Splendore'], 'buff.d.glow': ['Bond grows 50% faster', 'Il legame cresce il 50% più in fretta'],
  'buff.zoom': ['Zoom', 'Scatto'], 'buff.d.zoom': ['Half the energy cost', 'Metà della fatica'], 'buff.calm': ['Calm', 'Calma'], 'buff.d.calm': ['Needs fall much slower', 'I bisogni calano molto più piano'],
  'buff.sparkle': ['Sparkle', 'Scintilla'], 'buff.d.sparkle': ['Cuddles count double', 'Le coccole valgono il doppio'],
  'toast.fedbuff': ['Yum! {icon} {buff}', 'Gnam! {icon} {buff}'],
  /* family and the egg */
  'family.title': ['Family', 'Famiglia'], 'family.how': ['Two pets that are close friends and happy can look after an egg together. A baby with a mix of their looks and traits hatches in about 8 hours. Tap the egg to warm it.', 'Due animali molto amici e felici possono accudire un uovo insieme. In circa 8 ore nasce un cucciolo con un mix di aspetto e caratteri. Tocca l\'uovo per scaldarlo.'],
  'family.need2': ['You need at least two pets at home.', 'Servono almeno due animali in casa.'], 'family.pick': ['Choose two different pets.', 'Scegli due animali diversi.'],
  'family.ok': ['Ready for an egg!', 'Pronti per un uovo!'], 'family.start': ['Start an egg', 'Inizia un uovo'], 'family.started': ['A little egg appears in the basket!', 'Nel cesto compare un uovetto!'],
  'family.r.bond': ['Both need bond level {n}.', 'Servono due animali con legame livello {n}.'], 'family.r.happy': ['Both must be happy first.', 'Prima devono essere felici entrambi.'], 'family.r.full': ['Your home is full: there is no room for a baby.', 'La casa è piena: non c\'è posto per un cucciolo.'], 'family.r.cooldown': ['The basket needs a rest. Try again later.', 'Il cesto ha bisogno di riposo. Riprova più tardi.'],
  'family.parents': ['Parents: {a} and {b}', 'Genitori: {a} e {b}'], 'family.ready': ['The egg is hatching!', 'L\'uovo si sta schiudendo!'], 'family.left': ['Hatches in about {t}', 'Si schiude tra circa {t}'],
  'family.hatch': ['Hatch it!', 'Fallo schiudere!'], 'family.warm': ['Warm it up ({n} left)', 'Scaldalo ({n} rimasti)'], 'family.warmed': ['So cosy! The egg wiggles.', 'Che calduccio! L\'uovo si muove.'], 'family.nowarm': ['The egg is warm enough now.', 'L\'uovo è già abbastanza caldo.'],
  'hatch.hatching': ['Something is hatching!', 'Sta nascendo qualcosa!'], 'hatch.open': ['Look!', 'Guarda!'], 'hatch.title': ['A baby is born!', 'È nato un cucciolo!'], 'hatch.adopt': ['Welcome home', 'Benvenuto a casa'],
  'time.hm': ['{h} h {m} min', '{h} h {m} min'],
  /* visits */
  'visits.title': ['Visits', 'Visite'], 'visits.here': ['{name} is visiting', '{name} è in visita'], 'visits.bye': ['Say goodbye', 'Saluta'],
  'visits.mycode': ['My pet\'s code', 'Il codice del mio animale'], 'visits.mycodehelp': ['Send this text to a friend. When they paste it into their game, {name} pops over for a visit.', 'Manda questo testo a un amico. Quando lo incolla nel suo gioco, {name} va a trovarlo.'],
  'visits.copy': ['Copy', 'Copia'], 'visits.copied': ['Copied!', 'Copiato!'], 'visits.copyfail': ['Could not copy. Select the text yourself.', 'Non riesco a copiare. Seleziona il testo a mano.'],
  'visits.invite': ['Invite a friend\'s pet', 'Invita l\'animale di un amico'], 'visits.invitehelp': ['Paste the code your friend sent you. Nothing goes over the internet: the code is the pet.', 'Incolla il codice che ti ha mandato l\'amico. Niente passa da internet: il codice è l\'animale.'],
  'visits.paste': ['Friend code', 'Codice dell\'amico'], 'visits.pastebtn': ['Paste', 'Incolla'], 'visits.go': ['Invite', 'Invita'], 'visits.friends': ['Friends', 'Amici'], 'visits.again': ['Invite again', 'Invita ancora'],
  'visits.bad': ['That code does not look right.', 'Questo codice non sembra giusto.'], 'visits.back': ['{name} is back for another play!', '{name} è tornato a giocare!'], 'visits.arrived': ['{name} came to play! +{n} coins', '{name} è venuto a giocare! +{n} monete'], 'visits.left': ['{name} waves goodbye.', '{name} saluta e va via.'],
  /* lullaby */
  'lullaby.title': ['Lullaby', 'Ninna nanna'], 'lullaby.how': ['A soft tune and a quiet moon. Your pets fall asleep, and the screen stays on until the music ends.', 'Una melodia dolce e una luna tranquilla. Gli animali si addormentano e lo schermo resta acceso finché la musica finisce.'],
  'lullaby.min': ['{n} minutes', '{n} minuti'], 'lullaby.sleep': ['Sweet dreams…', 'Sogni d\'oro…'], 'lullaby.end': ['Wake up', 'Sveglia'], 'lullaby.done': ['Good night!', 'Buonanotte!'], 'lullaby.stop': ['Lullaby stopped', 'Ninna nanna interrotta'],
  /* tailor */
  'tailor.title': ['Tailor · {name}', 'Sarto · {name}'], 'tailor.how': ['Try colours and patterns, then pay {n} coins to keep the new look.', 'Prova colori e disegni, poi paga {n} monete per tenere il nuovo look.'],
  'tailor.pattern': ['Pattern', 'Disegno'], 'tailor.base': ['Main colour', 'Colore principale'], 'tailor.patch': ['Markings', 'Macchie'], 'tailor.cream': ['Tummy and paws', 'Pancia e zampe'],
  'tailor.reset': ['Natural', 'Naturale'], 'tailor.apply': ['Keep it ({n} 🪙)', 'Tienilo ({n} 🪙)'], 'tailor.done': ['What a look!', 'Che stile!'],
  'pattern.0': ['Plain', 'Tinta unita'], 'pattern.1': ['Stripes', 'Righe'], 'pattern.2': ['Patches', 'Chiazze'], 'pattern.3': ['Points', 'Punte'], 'pattern.4': ['Spots', 'Pois'], 'pattern.5': ['Tuxedo', 'Smoking'], 'pattern.6': ['Saddle', 'Sella'], 'pattern.7': ['Freckles', 'Lentiggini'],
  /* today */
  'today.title': ['Today', 'Oggi'], 'today.week': ['This week', 'Questa settimana'],
  'event.market': ['Market Sunday', 'Domenica al mercatino'], 'event.d.market': ['Everything in the shop is 15% off today.', 'Oggi tutto il negozio è scontato del 15%.'],
  'event.pond': ['Pond Monday', 'Lunedì allo stagno'], 'event.d.pond': ['Pond fishing pays 50% more coins.', 'La pesca allo stagno rende il 50% di monete in più.'],
  'event.agility': ['Agility class', 'Lezione di agility'], 'event.d.agility': ['The agility course pays 50% more coins.', 'Il percorso agility rende il 50% di monete in più.'],
  'event.treasure': ['Treasure Wednesday', 'Mercoledì del tesoro'], 'event.d.treasure': ['The treasure hunt pays 50% more coins.', 'La caccia al tesoro rende il 50% di monete in più.'],
  'event.bubbles': ['Bubble Thursday', 'Giovedì di bolle'], 'event.d.bubbles': ['A bath today doubles the bond it gives.', 'Oggi un bagnetto fa crescere il legame il doppio.'],
  'event.concert': ['Concert Friday', 'Venerdì in concerto'], 'event.d.concert': ['The concert pays 50% more coins.', 'Il concerto rende il 50% di monete in più.'],
  'event.party': ['Park party', 'Festa al parco'], 'event.d.party': ['Walks and frisbee pay 50% more coins.', 'Passeggiate e frisbee rendono il 50% di monete in più.'],
  'season.spring': ['Spring', 'Primavera'], 'season.d.spring': ['Blossoms and a flower collar in the shop.', 'Fiori sugli alberi e un collare fiorito in negozio.'],
  'season.summer': ['Summer', 'Estate'], 'season.d.summer': ['Sunny garlands, a sun hat and a shell necklace in the shop.', 'Ghirlande allegre, un cappello da sole e una collana di conchiglie in negozio.'],
  'season.autumn': ['Autumn', 'Autunno'], 'season.d.autumn': ['Falling leaves in the park and a leaf crown in the shop.', 'Foglie che cadono nel parco e una corona di foglie in negozio.'],
  'season.winter': ['Winter', 'Inverno'], 'season.d.winter': ['Snow in the park, twinkle lights and cosy knitwear in the shop.', 'Neve nel parco, lucine e maglieria in negozio.'],
  'day.0': ['Sunday', 'Domenica'], 'day.1': ['Monday', 'Lunedì'], 'day.2': ['Tuesday', 'Martedì'], 'day.3': ['Wednesday', 'Mercoledì'], 'day.4': ['Thursday', 'Giovedì'], 'day.5': ['Friday', 'Venerdì'], 'day.6': ['Saturday', 'Sabato'],
  'shop.market': ['Sale today: 15% off!', 'Saldi oggi: sconto del 15%!'], 'today.holiday': ['A holiday is on: it replaces the weekday event.', 'È in corso una festa: prende il posto dell\'evento del giorno.'],
  'event.halloween': ['Spooky week', 'Settimana dei brividi'], 'event.d.halloween': ['Treasure hunt and hide and seek pay 50% more coins. Pumpkin hat in the shop.', 'Caccia al tesoro e nascondino rendono il 50% di monete in più. Cappello di zucca in negozio.'],
  'event.xmas': ['Winter holidays', 'Feste d\'inverno'], 'event.d.xmas': ['Every game pays 25% more and the shop is 15% off. Santa hat in the shop.', 'Ogni gioco rende il 25% in più e il negozio è scontato del 15%. Cappello da Babbo Natale in negozio.'],
  'event.easter': ['Egg week', 'Settimana delle uova'], 'event.d.easter': ['Treasure hunt, hide and seek and pond fishing pay 50% more coins. Bunny ears in the shop.', 'Caccia al tesoro, nascondino e pesca rendono il 50% di monete in più. Orecchie da coniglio in negozio.'],
  'item.hat_pumpkin': ['Pumpkin hat', 'Cappello di zucca'], 'item.hat_santa': ['Santa hat', 'Cappello da Babbo Natale'], 'item.hat_bunny': ['Bunny ears', 'Orecchie da coniglio'], 'shop.season': ['On sale in {s} only.', 'In vendita solo in {s}.'],
  /* profile and traits */
  'profile.title': ['About {name}', 'Chi è {name}'], 'profile.traits': ['Traits', 'Carattere'], 'profile.stats': ['So far', 'Finora'], 'profile.line': ['{fed} meals, {bath} baths, {brush} brushings, {tricks} tricks learned, {games} games and walks.', '{fed} pasti, {bath} bagnetti, {brush} spazzolate, {tricks} trucchi imparati, {games} giochi e passeggiate.'],
  'trait.foodie': ['Foodie', 'Goloso'], 'trait.d.foodie': ['Gets hungry faster, adores meals, and sniffs out treasure.', 'Ha fame più in fretta, adora i pasti e fiuta i tesori.'],
  'trait.timid': ['Shy', 'Timido'], 'trait.d.timid': ['Loves gentle cuddles and is great at hide and seek.', 'Ama le coccole delicate ed è bravissimo a nascondino.'],
  'trait.athlete': ['Sporty', 'Sportivo'], 'trait.d.athlete': ['Shines at running games and tires less.', 'Brilla nei giochi di corsa e si stanca meno.'],
  'trait.sleepy': ['Dozy', 'Dormiglione'], 'trait.d.sleepy': ['Keeps its energy longer, but is slower in races.', 'Conserva l\'energia più a lungo, ma è più lento nelle gare.'],
  'trait.dancer': ['Performer', 'Artista'], 'trait.d.dancer': ['Gets bored sooner, loves the concert and learns tricks faster.', 'Si annoia prima, ama il concerto e impara i trucchi più in fretta.'],
  'song.lullaby': ['Pet Concert: Lullaby', 'Concerto: Ninna nanna'], 'song.polka': ['Pet Concert: Polka', 'Concerto: Polka'], 'song.galop': ['Pet Concert: Galop', 'Concerto: Galoppo'],
  'set.relaxed': ['Relaxed timing (concert)', 'Tempi rilassati (concerto)'], 'set.bigtext': ['Clearer, bigger text', 'Testo più grande e leggibile'], 'set.latency': ['Concert timing shift', 'Correzione tempi concerto'],
  'wear.face': ['Face', 'Viso'], 'set.haptics': ['Vibration', 'Vibrazione'],
  'item.hat_woolly': ['Woolly hat', 'Berretto di lana'], 'item.collar_scarf': ['Cosy scarf', 'Sciarpa morbida'], 'item.collar_blossom': ['Blossom collar', 'Collare fiorito'], 'item.hat_sunny': ['Sun hat', 'Cappello da sole'], 'item.collar_shell': ['Shell necklace', 'Collana di conchiglie'], 'item.hat_leaf': ['Leaf crown', 'Corona di foglie'],
  'item.hat_glasses': ['Round glasses', 'Occhiali tondi'], 'item.face_heart': ['Heart glasses', 'Occhiali a cuore'], 'item.face_stache': ['Moustache', 'Baffi'],
  /* new mini-games */
  'game.pond': ['Pond Fishing', 'Pesca allo stagno'], 'game.how.pond': ['Tap something floating: your pet swims out and brings it back. Rubber ducks are worth more!', 'Tocca qualcosa che galleggia: il tuo animale nuota a prenderlo e lo riporta. Le paperelle valgono di più!'],
  'game.concert': ['Pet Concert', 'Concerto'], 'game.how.concert': ['Tap the lane when a note reaches the circle. Your pet sings every note!', 'Tocca la corsia quando una nota arriva sul cerchio. il tuo animale canta ogni nota!'],
  'game.scent': ['Treasure Hunt', 'Caccia al tesoro'], 'game.how.scent': ['Tap the grass to send your pet sniffing. Paws turn warmer when you are close. Find the treasure!', 'Tocca l\'erba per far fiutare il tuo animale. Le impronte si scaldano quando sei vicino. Trova il tesoro!'],
  'game.perfect': ['Perfect!', 'Perfetto!'], 'game.ok': ['OK', 'Ok'], 'game.warm': ['warm', 'tiepido'], 'game.hot': ['hot!', 'caldo!'],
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
