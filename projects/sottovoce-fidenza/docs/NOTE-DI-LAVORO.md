# Note di lavoro

Per riprendere il lavoro dopo una pausa. Ultimo aggiornamento: 24 dicembre 2026.

## A che punto è

Tutto il giro è percorribile: centro, stazione, Via Emilia, Stirone, campi. Mappa, luci, stagioni, tempo, cartoline,
giri accompagnati, due lingue, uso senza rete. Le prove stanno in `test/` e in `tools/quality/e2e/sottovoce-fidenza.spec.mjs`.

## Come si lavora

- Dati: `node scripts/build-data.mjs` (legge `projects/fidenza-3d` e le altre fonti già nel repo, non le modifica).
- Modelli: `cd blender && blender -b --factory-startup -P landmarks.py -- duomo` (anche `life.py -- people`, `bike.py`).
- Superfici: `node scripts/build-textures.mjs`. three.js ridotto: `MODULES=… node scripts/vendor.mjs`.
- `window.sottovoce` nella pagina dà lo stato (`.s`) e sposta la bici (`.put`, `.mood`, `.ride`).
- Indirizzi di prova: `?p=porta&s=winter&t=morning&w=fog&lang=en`.

## Convenzioni

Metri; x est, z sud; direzione 0 = nord, in senso orario. Nei vertici `aDat` = superficie, seme, luce, parte del corpo.
Formato `.svm` descritto in `blender/kit.py` e `js/render/models.js`.

## Idee aperte

- Il rilievo del terreno: non c'è nei dati del repo. Servirebbe una fonte aperta, da scaricare con il consenso dell'utente.
- Colori veri delle case principali: li può indicare solo chi conosce le strade.
- Provare su un iPhone vero: fluidità, calore, audio, inclinazione.

## Mezzi, visuale, locali (0.2.0)

- `js/sim/modes.js` ha i numeri di ogni mezzo, `ride.js` li muove (ruote, passi, volo). `js/render/body.js` calcola le
  giunture della figura; quelle dei passanti sono nella parte `PEOPLE` di `shade.js`. `test/gait.test.mjs` impedisce che
  il passo torni al contrario.
- Le figure sono modellate rivolte a -y e girate da `forward()` in `blender/life.py`. Mezzi e figura: `blender/mezzi.py`.
- I locali veri stanno in `town.json` (`v`), scritti da `build-data.mjs` dai dati OSM già nel repo (1 dicembre 2026).
  Nessuna storia inventata deve parlare di loro.
- Indirizzi di prova: `?m=jet&v=third`.

## Auto guidabili (2 gennaio 2027, non pubblicate)

- `js/sim/drive.js`: `SPEC` (numeri per forma, lunghezze uguali a `traffic.svm`: lo controlla un test), `drive()` (un passo), `room()`
  (velocità che lascia spazio per fermarsi davanti alle persone), `Garage` (trova, prende e lascia le auto di `furnish.js`).
- L'auto non sta in `MODES`/`ORDER`: `bike.mode` diventa `'car'`, mentre `store.mode` resta il mezzo di prima. Così il salvataggio non
  cambia e chi riapre il gioco non riparte in auto.
- `v` è la velocità in avanti, `slip` quella di lato. Le gomme la consumano fino a `grip`; il freno a mano abbassa il limite.
- Gli ostacoli con `who` sono persone, quelli con `a` auto in moto. Le persone non spingono l'auto: si scansano in `Life.#aside()`.
- La tua auto è disegnata da `props.js` insieme alle altre, non da `rider.js`, che tiene solo la telecamera.
- `tilt` e `nose` (rollio e beccheggio) passano a `shade.js` in `aAlt`, parte `BODY`: si inclina solo la carrozzeria, non le ruote.
- `js/render/trail.js`: segni (40 s) e sbuffi, due riserve fisse riscritte in tondo. Nulla viene disegnato se non c'è nulla da mostrare.
- In `cars.py` lo specchietto sinistro esce con il numero di parte sbagliato (255); `mount()` lo rimette a 0.
- Gli altri mezzi non cambiano.

## Lavoretti

- `js/sim/jobs.js`: regole senza grafica. `way()` è la strada fra due punti qualsiasi, `course()` una gara con le sue porte, `Jobs` lo stato.
  I passi (`step`): `pick`, `drop`, `line`, `count`, `run`, `done`; `goal` è dove andare adesso. Chi fa il taxi senza auto ha per `goal` l'auto più vicina.
- Le mete stanno solo nel pezzo più grande della rete per auto (`#net`): oltre la ferrovia ce n'è un altro, e il sottopasso non c'è.
- Medaglie: `GOLD` è la velocità media dell'oro per mezzo, tarata su un guidatore automatico che prende l'argento. Cambiarla svuota di senso i record.
- `js/render/beacon.js` disegna colonna, cerchio e frecce; `life.call()` mette chi aspetta il taxi. Partire da un altro luogo lascia il lavoro.
- Nel salvataggio: `purse` (euro) e `best` (`gara.mezzo`: secondi).

## Autoradio

- `js/data/radio.js`: nomi e ordine delle stazioni. `js/audio/tunes.js`: brani scritti come testo (nota:durata in ottavi) e accordi, più gli strumenti.
  Per una stazione nuova: una voce in entrambi, la funzione in `PLAY` e il genere in `strings.js` nelle due lingue.
- Ogni stazione ha due brani (`plays`) che si alternano, ciascuno con il suo finale. Si calcolano nel worker quando servono (0,2-0,5 s su PC) e durano
  61-85 s, cioè 6-8 MB: in memoria ne resta uno, due solo negli ultimi 9 secondi.
- `onAir()` decide dall'orologio che cosa suona e da che punto; `Sound.radio()` lo segue, anche dopo una pausa. Fuori dall'auto è più ovattata.
- Le mani non cadono mai esatte sul tempo (`loose`), ma sempre allo stesso modo. Bassi tenuti bassi apposta: un telefono non li riproduce e coprono la melodia.
- `test/radio.test.mjs` controlla battute piene, note sugli accordi, livelli e finali. Il gusto va giudicato a orecchio.

## Vigili

- `js/sim/watch.js`: regole e guida, senza grafica. `heat` va da 0 a 3,9 e il livello è la parte intera. Sale con velocità (oltre 56 km/h in città,
  97 fuori), urti e persone fatte scansare; solo in auto. Scende da solo se non c'è un inseguimento.
- Multa: un'auto entro 9,5 m che ti vede, e tu fermo per 1,6 s. Fuga: 8 s senza essere visto. Finché non ti hanno visto la prima volta ti cercano per 50 s.
  Chi non è visto può correre senza allungare la fuga.
- Le auto usano la stessa fisica di chi gioca (`Ride`, berlina bianca) e la strada di `way()`. All'arrivo si scarta una via troppo stretta (`#fits`).
- `js/render/siren.js`: barra e bagliore, due chiamate di disegno e solo quando ci sono. Il lampeggio è a 1,7 Hz per lampada.
- In gara (`jobs.on === 'race'`) o con `store.watch` spento non succede nulla.

## Bottega

- `js/data/shop.js`: merce, prezzi e regole (`choose`, `worn`, `tidy`). Un lavoretto rende 10-20 €. Nulla cambia velocità o tenuta.
- `look()` in `main.js` applica tutto. La giacca passa da `Rider.dress()`; `Rider.lacquer()` ridipinge i vertici di smalto riconoscendoli dal colore
  originale: se in Blender cambia lo smalto di bici o motorino, vanno cambiati i due colori di riferimento lì dentro.
- La vernice si applica all'auto quando sali; `own` sull'auto parcheggiata e `bike.factory` ricordano il colore di fabbrica.
- Nel salvataggio: `own` (comprati) e `wear` (in uso).

## Minimappa

- `js/app/mini.js`: la città è disegnata una volta sola da `Folded.ground()` su una tela da 2240×1160 (circa 10 MB), poi solo spostata e girata.
  Con «Movimento ridotto» resta con il nord in alto. Non prende tocchi: lì sotto si guida.

## Strade ed erba

- Due superfici alla stessa quota e con immagine diversa sfarfallano. In `ground.js` asfalto e strisce prendono l'immagine dalla posizione
  nel mondo, così dove si sovrappongono sono uguali; i marciapiedi di strade vicine hanno quote diverse (`steps()`); le curve sono
  tagliate ad angolo. Lo controlla `test/ground.test.mjs`.
- I ciuffi: `props.grass()` li propone intorno alla telecamera, la parte `TUFT` di `shade.js` tiene solo quelli dove il terreno è davvero
  disegnato a prato. `ground()` lì dentro ripete i bordi ondulati di `GROUND_FRAG`: se cambiano, vanno cambiati insieme.

## Riflessi, usura, ombre a terra

Tutto spento con la grafica bassa (`tier` 0), che resta com'era.

- `js/render/mirror.js`: case e strade viste dal giocatore su quattro lati (nord, est, sud, ovest) in una striscia di 4 riquadri da 128 px
  (192 con la grafica alta), un lato ogni quattro fotogrammi e solo se ti sposti. Il cielo resta calcolato. `around()` in `shade.js`
  la legge, sfocata sulle cose meno lucide, entro 44 m. Persone, alberi e auto non ci sono: costerebbero troppo.
  I colori nella striscia hanno già il tono finale: `around()` lo toglie prima di usarli.
- Usura in `GROUND_FRAG`: macchie, crepe, rattoppi, tombini. Dipende solo dalla posizione nel mondo, così i pezzi di strada sovrapposti
  restano uguali e non sfarfallano. I tombini controllano `uSurf` per non finire sull'erba.
- `js/render/contact.js`: un solo disegno per tutte le ombre a terra, entro 46 m. Misure in `SIZE`; le auto usano `SPEC`.

## Notte

- Il chiaro di luna è una riga in `lit()` (`moon`), vale per tutti i livelli grafici e non proietta ombre. Cresce con `uNight` tra .45 e 1,
  così un mezzogiorno di pioggia (`uNight` .2) non cambia.
- `js/render/glow.js`: un solo disegno additivo per tutti gli aloni. Le posizioni delle lampadine ripetono quelle dei modelli `lantern` e `lamp`
  in `blender/life.py`: se cambiano lì, vanno cambiate qui. Fari e stop si vedono solo dal loro lato.
- La luce dei locali sul selciato è una lampada in più per ognuno, aggiunta in `main.js` a `setLamps()`.

## Persone e auto

- `blender/sculpt.py`: forme come campi di distanza, poi maglia ridotta e riportata sulla forma esatta; ombra e normali sono nei vertici.
  Ogni modello ha la sua versione leggera `<nome>_far`, usata oltre 13 m (persone) e 18 m (auto).
- Le giunture sono una sola regola, `limbs()` in `shade.js`, per passanti e figura: pesi secondo l'altezza a riposo. Se cambiano le
  altezze in `figures.py` (anca .93, ginocchio .50, caviglia .08, spalla 1.37, gomito 1.11) vanno cambiate lì, in `body.js` e nei test.
  La parte 15 (zaino, borsa, ombrello) segue il busto. `sole()` tiene a terra il piede più basso.
- Codici di tinta nei vertici: 255 cappotto o vernice, 241 gambe, 242 pelle, 243 capelli, 244 secondo capo, 247 stop, 248 fari.
  I colori di ciascuno vengono da `Life.dress()`.
- Auto: una carrozzeria e una ruota sola, montata quattro volte da `mount()` al caricamento. Dietro i vetri non c'è geometria:
  `inside()` nel fragment shader disegna sedili, volante e guidatore.
- La mappa delle ombre va preparata nel costruttore di `engine.js` anche quando non serve: senza, chi apre il gioco di notte o con
  la pioggia vede solo il cielo.

## Stato al 24 dicembre 2026

Versione 0.1.0 online (LucaGandolfi77/portfolio#30). Versione 0.2.0 pronta sul ramo `claude/sottovoce-mezzi`, da pubblicare
solo con un nuovo consenso. Restano: titolo definitivo, prova su un iPhone vero, ascolto dei suoni da parte di una persona.
