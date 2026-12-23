# 🕳️ BUCIO — *divora tutto*

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-22

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Sei un **buco nero low-poly** caduto dal cielo su **Portomarina**, una
cittadina italiana schiacciata tra la collina e il mare. Hai 120 secondi per
divorarla: gelati, vespette, ombrelloni, barche, turisti, palazzi… e i tuoi
quattro rivali.

Installabile, offline, su desktop e telefono. **Sette ambientazioni**, tutte
modellate in **Blender 5.3** (7 kit di tema + il kit delle gemme: 201 oggetti
cotti, con attrazioni animate e backup procedurale), **tre modalità**, otto
potenziamenti, skin del buco, XP e livelli, sfide giornaliere, meteo e
animazioni; tutto l'audio è sintetizzato.

Gioca online: <https://lucagandolfi77.github.io/portfolio/games/bucio/>

> 📈 **Prossimo passo:** piano per aggiungere account, login e classifiche →
> [PLAN-ACCOUNTS-LIVELLI.md](PLAN-ACCOUNTS-LIVELLI.md) (la Fase 3 lato client —
> XP, livelli, skin e sfide giornaliere — è già dentro la v0.2.0).

---

## Gioca

```bash
npm install
npm run dev      # http://localhost:5173
```

Build di produzione (PWA completa, pronta da pubblicare):

```bash
npm run build    # -> dist/
npm run preview  # verifica la build, incluso il service worker
```

La cartella `dist/` è statica: si può servire da qualsiasi hosting
(GitHub Pages, Netlify, Cloudflare Pages, un banalissimo `python -m http.server`).

## Comandi

| Azione | Tastiera | Mouse | Touch | Gamepad |
|---|---|---|---|---|
| Muovi | `WASD` / frecce | punta e tiri | joystick | stick sinistro |
| Ondata di gravità | `Spazio` | — | tasto ◉ | `A` |
| Pausa | `P` / `Esc` | — | — | — |
| Muto | `M` | — | — | — |

Parametro utile per provare la grafica: `?q=low`, `?q=med`, `?q=high`.
Per scegliere al volo modalità e tema: `?m=citta|continente|oro`, `?t=portomarina|…`.

## Le tre modalità

Si scelgono dal menu (e restano scelte: `?m=continente` o `?m=oro` per provarle al volo).

| | 🏙️ Città | 🌍 Continente | 🪙 Corsa all'Oro |
|---|---|---|---|
| Mappa | 108 di semi-lato | **194** — quasi doppia, ~4600 oggetti | 108 di semi-lato, densità +15% |
| Durata | 120 s | 180 s | 100 s |
| Morso a un rivale | perde il 38% della massa e scappa | **è eliminato per sempre** | perde il 38% della massa e scappa |
| Chi viene morso | torna subito in partita | sparisce dalla mappa e dalla classifica dei vivi | torna subito in partita |
| Fine | allo scadere del tempo | allo scadere **o** quando rimane un buco solo | allo scadere del tempo |
| Oro | 500 punti, ogni 22 s | 500 punti, ogni 40 s | **750 punti, ogni 10 s, in coppia** (primo a 6 s) |
| Potenziamenti | ogni 15 s | ogni 26 s | ogni 11 s |

In Continente i rivali sono anche più coraggiosi: ti vengono a cercare invece di
aspettarti, e con un po' di vantaggio in meno (il 15% di massa invece del 30%)
puoi divorarli — perché in un continente inseguire un rivale deve valere la
corsa. Se ti prendono, la partita finisce lì.

Nella **Corsa all'Oro** l'oro esce presto e in coppia, dura 12 secondi e vale
750 punti: è una corsa ai tesori con potenziamenti a raffica, pensata per
partite brevi e per chi vuole punti grossi in classifica.

## Le ambientazioni

| | Scenario | Oggetti |
|---|---|---|
| 🏖️ | **Portomarina**, città di mare | palazzi con persiane, chiesa, faro, barche, ombrelloni, motorini |
| 🌵 | **Polvere Rossa**, canyon del Far West | saloon, mesas, carovane, cactus, torre dell'acqua |
| 🎿 | **Nevegal**, paese d'alta quota | chalet, igloo, sciovia, pini innevati, pupazzi di neve |
| 🌸 | **Giardino delle Nuvole**, isola sospesa | ciliegi, torii, mulino, serra, mongolfiere |
| 🌃 | **Notte Neon**, metropoli alle 3 | grattacieli con finestre accese, taxi, insegne al neon |
| 🍇 | **Colline del Vino**, borgo tra i filari *(nuovo)* | casali, torre con orologio, filari, cipressi, ulivi, trattori, pecore, botti |
| 🌙 | **Base Lunare**, colonia nel cratere *(nuovo)* | cupole, moduli, razzo con torre, rover, lander, astronauti; la Terra in cielo |

Ogni scenario ha anche la sua **attrazione animata** modellata in Blender e
fatta girare a runtime attorno al proprio perno: la ruota panoramica di
Portomarina, la torre del vento di Polvere Rossa, il campanile con orologio di
Nevegal, il carosello del Giardino, l'insegna al neon di Notte Neon, il mulino
a vento delle Colline del Vino e il radar rotante della Base Lunare. In più
volano i **palloncini** (tranne che sulla Luna) e ogni ambiente ha il suo
**meteo**: pulviscolo caldo, polvere del canyon, neve, petali, scintille neon,
lucciole e polvere lunare.

## Il kit di Blender

Ogni ambientazione ha il suo file `public/models/kit-<tema>.glb`, più
`kit-powers.glb` per le gemme dei potenziamenti, scaricati solo quando servono
(gli altri arrivano dopo, in sottofondo, e il service worker li tiene offline).
I modelli sono scritti da codice:

- `blender/build_kit.py` — primitive, assemblaggio, cottura ed export; i 39
  oggetti di Portomarina, il supporto ai `Rig` con parti animate e il kit
  speciale `__powers`;
- `blender/props_themes.py` — Polvere Rossa, Nevegal, Giardino, Notte Neon;
- `blender/props_new.py` — Colline del Vino e Base Lunare;
- `blender/props_show.py` — le 7 attrazioni animate, i palloncini e le 8 gemme
  dei potenziamenti (fulmine, magnete, stella, cubo, scudo, corona, fiocco,
  clessidra).

Ogni oggetto ha spigoli smussati, normali morbide fino a 38° e **occlusione
ambientale cotta in Cycles** (con il terreno sotto, così poggia a terra),
moltiplicata nei colori della palette **di quel tema**: gli oggetti comuni a
più scenari (turisti, lampioni, panchine…) vengono cotti una volta per tema.
Lampade, neon e finestre accese portano una maschera di luce propria nel
canale alfa del colore, che il materiale del gioco trasforma in emissione.

Le **parti animate** sono nodi separati chiamati `<oggetto>__<parte>` (es.
`ruota-panoramica__ruota`): l'export contiene la geometria locale e il perno,
e `PropWorld` crea un `InstancedMesh` per parte che ruota attorno al perno
insieme alla matrice dell'istanza. Le pale, le ruote e le lancette girano
davvero, non sono un'animazione finta.

```bash
npm run kit   # Blender 4.2+ (cerca $BLENDER, poi PATH, poi installazioni standard) + gltfpack
KIT_THEMES=luna,vigneto npm run kit   # solo alcuni scenari
```

`npm run kit` (`scripts/kit.mjs`, funziona anche su Windows) scrive prima
`blender/manifest.json` (palette e oggetti di ogni tema, letti dal codice del
gioco), poi lancia Blender e infine comprime ogni `blender/kit-<tema>.raw.glb`
con gltfpack (meshopt).

### Il backup

Ogni modello Blender ha una gemella procedurale (`props.js`,
`props-extra.js`, `props-new.js`, `props-show.js`) con lo stesso ingombro `r`,
la stessa origine e lo stesso fronte. Se un kit non arriva entro 4 secondi o
non si carica, quello scenario parte con le geometrie procedurali; se il kit
arriva dopo, nel menu il mondo si rifà con i modelli scolpiti. Le gemme dei
potenziamenti hanno lo stesso comportamento (gemme procedurali se
`kit-powers.glb` manca). Il test E2E blocca apposta i kit e verifica che si
giochi lo stesso, e `npm test` controlla che ogni oggetto di ogni scenario
abbia il suo modello Blender.

## Come funziona

- **Divori tutto ciò che è più piccolo di te.** Ogni oggetto ha una massa: più
  ne mangi, più cresci, e la camera si allontana mostrando sempre più paese.
- **Cresci con rendimenti decrescenti** (`r = 1.15 · massa^0.42`) e arrivi a
  un tetto di ~15 m: oltre non cresci più, ma continui a mangiare (a metà
  punti, perché a quel punto la partita si decide fra rivali).
- **I quattro rivali** hanno un cervello a stati (caccia / fuga / caccia-rivali
  / vagabondaggio), memoria del bersaglio e un'interfaccia di pancia: dopo
  aver divorato qualcuno non ti ricacca subito.
- **Se sei più grosso** puoi mangiare un buco rivale e fregagli metà dei
  punti; se ti morde perdi il 34% della massa e viene respinto.
- **Combo**: divorare di fila entro 1,5 secondi fa salire la combo; da x5 in
  su ogni passo dà il 2% di punti in più (fino a +52%). La barretta sotto il
  numero mostra quanto resta prima che la catena si spezzi.
- **Otto potenziamenti** in gemme scolpite: Turbo, Magnetismo, Punti dorati,
  Inghio, Scudo, Colpo di fortuna, **Gelo** (congela i rivali per 4 s) e
  **Tempo extra** (+8 s alla partita). Le gemme orbitano, pulsano e hanno il
  loro fascio di luce; la minimappa le segna con il loro colore.
- **L'Oro** (gelato gigante, statua del Nettuno, bus turistico) vale 500 punti
  (750 nella Corsa all'Oro) e sparisce dopo 16 secondi (12 nella Corsa).
  La **minimappa** in alto a destra mostra i rivali (grandi quanto sono),
  l'Oro che lampeggia e i potenziamenti attivi.
- **Il buco è vivo**: due archi di accrescimento girano in senso opposto
  attorno all'orizzonte, il bordo oscilla, il buco fa un "boccone" quando
  inghiotte, l'alone si accende con i livelli, lo scudo è una bolla reticolata
  e il Gelo lo copre di ghiaccio. La skin scelta cambia bordo, vortice e dischi.
- La città **si ricostruisce** da sola: quello che divori torna dopo qualche
  secondo, quindi la partita non si sposa mai.
- La camera allarga il campo visivo col Turbo e stringe di scatto sui colpi
  (`kick`), mentre il meteo e le attrazioni animate danno vita al resto.

### Le sei fasi

| Livello | Da | Cosa sblocchi |
|---|---|---|
| 1 · Ossetto | 0 m | sei appena caduto dal cielo |
| 2 · Fame | 2.3 m | +20% punti |
| 3 · Attrazione | 4.2 m | risucchi roba quasi troppo grande |
| 4 · Boccone | 6.6 m | divorare i rivali vale il triplo |
| 5 · Ondata | 9.6 m | onda di gravità (`Spazio`) |
| 6 · Singolarità | 12.6 m | +50% punti, raggio maggiore e ondata devastante |

## Progressione, skin e sfide

- **XP e livelli**: a fine partita guadagni `punti/10 + raggio + 25 se nuovo
  record`, più il bonus delle sfide. La curva è `100 + (L-1)·45` XP per salire
  di livello; il profilo vive in `localStorage` (`bucio.profile.v1`) e funziona
  offline. In menu trovi livello, barra XP e statistiche totali.
- **Sei skin del buco** che si sbloccano col livello: Classico, Oro (Liv. 2),
  Nebulosa (Liv. 4), Smeraldo (Liv. 6), Fuoco (Liv. 9), Singolarità (Liv. 12).
- **Tre sfide giornaliere** generate in modo deterministico dalla data
  (`bucio.daily.v1`), scelte tra otto tipi (oggetti divorati, punti, combo,
  rivali, oro, potenziamenti, crescita, vittorie). Il menu mostra i progressi,
  i risultati mostrano XP, livello e sfide completate; le sfide già chiuse non
  danno XP due volte.
- Tutto è testato in `npm test` senza browser (con un piccolo shim di
  `localStorage`).

## Struttura

```
src/
├─ main.js            bootstrap, stato di gioco, loop
├─ pwa.js             service worker, prompt d'installazione, wake lock
├─ styles.css         tutta la UI (HUD, menu, risultati)
├─ core/
│  ├─ engine.js       renderer, preset di qualità, loop
│  ├─ input.js        tastiera, mouse, touch, gamepad
│  ├─ audio.js        effetti sonori sintetizzati (WebAudio)
│  └─ utils.js        RNG deterministico, matematica, storage
├─ world/
│  ├─ layout.js       la mappa di Portomarina: riva, strade, piazza, confini
│  ├─ terrain.js      terreno, spiaggia, mare, schiuma, marciapiedi
│  ├─ sky.js          cupola a gradiente, nuvole, luci
│  ├─ palette.js      colori e materiali condivisi
│  ├─ geometry.js     primitive low-poly e fusione delle geometrie
│  ├─ props.js        catalogo di 35 oggetti (motorini, palazzi, barche…)
│  ├─ props-new.js    Colline del Vino e Base Lunare (backup procedurale)
│  ├─ props-show.js   attrazioni animate e palloncini (backup procedurale)
│  ├─ weather.js      meteo leggero per ogni tema (un solo Points)
│  ├─ kit.js          carica i kit di Blender, incl. parti animate e gemme
│  └─ propworld.js    InstancedMesh, parti rotanti, griglia, respawn
├─ game/
│  ├─ modes.js        modalità: dimensione mondo, durata, regole, oro
│  ├─ hole.js         il buco: crescita, input, onde, skin, dischi, scudo
│  ├─ ai.js           cervello dei rivali
│  ├─ director.js     timer, regole, scontri, oro, potenziamenti, classifica
│  ├─ powerups.js     8 potenziamenti, gemme Blender e fallback
│  ├─ progression.js  XP, livelli, skin, sfide giornaliere (locale)
│  ├─ camera.js       inseguimento, zoom, FOV turbo, colpi di camera
│  └─ effects.js      particelle, coriandoli, onde d'urto, numeri
└─ ui/                hud.js · screens.js · joystick.js · minimap.js
blender/              build_kit.py · props_themes.py · props_new.py · props_show.py
scripts/              kit.mjs · kit-manifest.mjs · pack-kit.mjs · smoke-modes.mjs
```

## Test

```bash
npm test           # smoke test headless (mondo, kit, knockout, partite, potenziamenti, progressione)
npm run typecheck  # TypeScript in checkJs su src/main.js
```

Simula il gioco senza render e verifica che il Continente sia davvero più
grande, che i rivali divorati spariscano, che l'ultimo buco in piedi chiuda la
partita, che la Corsa all'Oro duri 100 secondi con oro doppio da 750 punti,
che Gelo e Tempo extra facciano il loro mestiere, che XP, livelli, skin e
sfide giornaliere siano coerenti, che ogni tema abbia la sua attrazione
animata e il suo meteo e che ogni oggetto (gemme comprese) abbia il modello
Blender.

### Luce, ombre e nuvole

- Le **ombre del sole seguono la camera**: il riquadro d'ombra si centra su
  quello che si vede e si allarga con lo zoom (26–170 m), così le ombre
  restano nitide da piccoli e coprono tutta la città da grandi, in qualunque
  punto della mappa. Il centro scatta di un texel alla volta: niente
  tremolio mentre si scorre.
- Ombre morbide (PCF con disco di Vogel, raggio dalla qualità grafica) e mai
  nere: la luce del cielo resta. Anche gli oggetti ricevono ombra.
- **Le nuvole proiettano ombra a terra** (`src/world/cloudlight.js`): macchie
  morbide che scorrono col vento su terreno, mare, strade e su ogni oggetto,
  procedurale o di Blender. Abbassano solo la luce diretta del sole, come
  sotto una nuvola vera. Ogni scenario dosa la sua (`sky.cloudShadow`): niente
  ombre di nuvole di notte, sulla Luna o sopra il mare di nuvole del Giardino.

### Perché è veloce

- Ogni tipo di oggetto è **una geometria fusa e un `InstancedMesh`**:
  ~1.800 oggetti in ~30 draw call.
- Gli oggetti mangiati non vengono cancellati: si spegne l'istanza e la
  città li ricrea in un altro punto.
- Una **griglia spaziale** ( celle da 12 m ) risponde a "cosa c'è vicino al
  buco?" sia per il giocatore sia per l'IA.
- I palazzi hanno una griglia di occupazione separata: condividere quella di
  sedie e lampioni non lascerebbe spazio per costruire niente.
- Tre preset di qualità (Alta / Media / Bassa) che cambiano densità,
  pixel ratio e ombre.
- Le parti animate delle attrazioni sono pochi `InstancedMesh` in più (2–6
  istanze per attrazione); il meteo è un unico `Points` per tema e le gemme
  dei potenziamenti sono 3 slot fissi.

## PWA

- Service worker con precache e aggiornamento automatico.
- Manifest con icone normali e *maskable*, due screenshot, tema scuro.
- Prompt "Installa BUCIO" (e suggerimento dedicato su iOS).
- Funziona offline, wake lock durante la partita, feedback aptico.

## Personalizzare

- **Mappa**: `src/world/layout.js` (dimensioni, riva, strade, piazza, spawn).
- **Oggetti e pesi**: `src/world/props.js` (`mass` = quanto ingrassa, `count`
  = quanti in città, `zone` = dove compaiono).
- **Difficoltà**: gli `skill` dei rivali sono in `src/main.js`.
- **Colori**: `src/world/palette.js`.
- **Icone e key-art**: `npm run icons` (SVG → PNG con sharp).

## Crediti

Tutto generato da codice: `three.js` per il rendering, Blender (via script)
per il kit di Portomarina, geometrie e suoni scritti a mano. Nessuna
immagine nel gioco, nessun file audio, nessun font esterno.