# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [1.2.0] - 2026-12-22

### Added
- Modalità **Re della spiaggia** (set a 5 contro coppie sempre più forti) e **Sfida del giorno** (uguale per tutti, con punteggio da condividere).
- **Slancio** e schiacciata di fuoco; alzata larga con lo swipe; lato del muro da indovinare; uno stile di gioco per ogni atleta della CPU.
- Segni sulla sabbia per la mira e per il punto di caduta, scia, impronte, coriandoli, primo piano dopo il punto, spiaggia viva dietro i menu, ritratti degli atleti, indicazione «presto» o «tardi».

### Changed
- Atleti, pallone e tre spiagge rimodellati; mare, cielo, sabbia, rete, luci e pubblico animato nuovi.
- Qualità iniziale media sui telefoni (prima bassa su molti iPhone); qualità bassa più leggera.

### Fixed
- Un tocco in ritardo ma valido poteva perdersi perché la palla cadeva prima della fine della finestra: ora la palla rallenta e il tocco conta. Le partite sono più facili di prima.
- Colori dei modelli convertiti due volte, quindi troppo scuri.

## [1.1.0] - 2026-12-22

### Added
- Scelta del compagno: una riga «Compagno» nella schermata di scelta elenca gli atleti sbloccati diversi da te. Vale per partita rapida, Tour e allenamento; se il compagno salvato non è più valido, si usa il primo sbloccato, come prima.
- Statistiche di fine partita: ace, muri, tocchi perfetti ed errori (rete, antenna, fuori) della partita appena giocata.

### Changed
- La statistica Salto ora conta: ogni punto di Salto sopra 3 allunga di 0,15 m la portata del muro (Salto 4 e 5). Salto 3 non cambia nulla.
- Ombra a macchia sotto ogni atleta nelle qualità media e bassa; in alta resta l'ombra reale.
- Qualità media a 1,5x invece di 1x. Non misurata su un telefono reale: il regolatore automatico continua a scendere se gli fps calano.

### Fixed
- Il giudizio del tocco restava sullo schermo con l'animazione disattivata (per «Riduci movimento» o per l'impostazione del sistema).

## [1.0.1] - 2026-12-22

### Added
- Test e2e con tocchi veri (`tools/quality/e2e/spike-sands-touch.spec.mjs`): il campo riceve i tocchi, e un tocco durante l'allenamento viene registrato.

### Changed
- Su telefono i pulsanti Inizia e Indietro restano sempre visibili in fondo alla scelta dell'atleta e al Tour; i pulsanti sono alti almeno 44 px (40 px in orizzontale basso).
- Il suggerimento si alza sopra le frecce dello swipe; i margini tengono conto del notch in orizzontale.

### Fixed
- Il campo non riceveva nessun tocco su telefono e iPhone (né clic col mouse): il livello dei tocchi aveva `aria-hidden`, e la regola condivisa di accessibilità lo rendeva insensibile. Ora ogni tocco arriva al gioco.
- Menu in verticale: la scelta dell'atleta non è più tagliata in alto (titolo e primi atleti raggiungibili).
- Il riquadro centrale del punteggio non compare più vuoto nelle partite a un set.
- In rotazione il campo si adatta subito e il messaggio «gira il telefono» sparisce.
- L'audio riparte dopo un'interruzione di iOS e alla ripresa dalla pausa.
- Perdita del contesto grafico: il gioco non resta più nero dopo il ripristino.
- Su iOS la pressione lunga non apre più la lente né il menu.

## [1.0.0] - 2026-12-04

### Added
- Tasti riassegnabili (Impostazioni → Tasti, `js/keymap.js`): tocco, sinistra, destra, su e pausa; salvati e ripristinabili.
- Accessibilità: anello ad alto contrasto (segue `prefers-contrast`), tempismo facilitato (finestre +25%), didascalie dei suoni, modalità mancini e annuncio del punteggio per i lettori di schermo.
- Test: governatore di qualità (`perf.test.mjs`), tasti (`keymap.test.mjs`), verifica offline e PWA (budget della cache a 12 MB, una sola versione ovunque, chiavi EN/IT, manifest); e2e di assegnazione tasti, accessibilità e avvio offline.

### Changed
- A qualità bassa si spengono anche le luci puntuali della spiaggia di notte.
- Schermate compatte per telefoni in orizzontale basso (scelta atleta senza scorrimento) e pulsante Tutorial in evidenza finché non è completato.
- Stato del progetto: stabile.

### Fixed
- Inquadratura della battuta: il campo intero resta visibile con l'atleta al servizio.
- Con *Riduci movimento* lo zoom della camera ora si adatta comunque, senza scosse.

## [0.4.0] - 2026-12-04

### Added
- Tour delle spiagge: sei tappe da giocare in ordine (`js/tour.js`), ognuna un «al meglio dei 3 set» a 7 punti (set decisivo a 11) su una delle tre spiagge, con CPU Esordiente, Pro o Leggenda e avversari diversi. Vincere una tappa apre la successiva e dà un premio.
- Sblocchi: i quattro atleti bloccati (Rina, Teo, Lulu, Marlo) e tre divise (Sole, Menta, Viola) si ottengono vincendo le tappe del Tour; scelta di atleta e divisa dalla schermata del Tour e dalla partita rapida. La divisa colora le maglie della propria squadra.
- Trofei (`js/achievements.js`): dieci obiettivi (prima vittoria, ace, 10 ace, 5 muri perfetti, 100 tocchi perfetti, battere la CPU Leggenda, vittoria senza subire più di 3 punti nell'ultimo set, tutorial, 3 tappe, Tour completo) con avanzamento e avviso a comparsa; schermata dei trofei.
- Crediti (da Impostazioni) e salvataggio dei progressi nel browser (tappe vinte, trofei, contatori, divisa).
- Test: catena e ricompense del Tour, regole della tappa, trofei e contatori; e2e della schermata del Tour, dei trofei e dei crediti e di una tappa vinta con salvataggio dopo il ricaricamento.

### Changed
- Il pulsante principale del titolo è ora *Tour delle spiagge*; *Partita rapida*, *Tutorial*, *Allenamento bagher*, *Trofei* e *Impostazioni* sono sotto.
- Nel «al meglio dei 3» il set decisivo si gioca a `min(15, punti del set + 4)` (a 15 come prima per i set a 21).

### Fixed

## [0.3.0] - 2026-12-04

### Added
- Tre livelli per la CPU (Esordiente, Pro, Leggenda) scelti nella schermata della partita: cambiano precisione del tempismo, riflessi, velocità, lettura del campo aperto, probabilità di muro e (solo Leggenda) battuta in salto (`js/ai.js`).
- Muro: il muratore salta insieme all'attacco avversario; in difesa compare un anello a rete e un tocco a tempo decide il risultato: *Perfetto* = muro a terra (di solito punto), *Buono* = palla che torna e si può giocare, *Debole* = palla rallentata che cade sul tuo campo, *Mancato* = la palla passa. Un pallonetto non si muratura. La CPU murata in base al livello (`js/rally.js`, `netCross` in `js/ball.js`).
- Battuta in salto: scorri in alto prima del lancio (o freccia su + Spazio); più veloce e piatta ma con più errori (`serve_jump` in `js/shots.js`).
- Tutorial guidato (ricezione, alzata, attacco, battuta, muro) contro la CPU Esordiente con finestre di tempismo più larghe (`js/tutorial.js`), con segno di spunta sul titolo a fine corso.
- Suono: sottofondo di mare e vento, boato del pubblico sui punti, colpo del muro e fruscio della battuta in salto (tutto sintetizzato, nessun file audio).
- Camera: primo piano sul battitore durante il lancio, leggero allontanamento all'attacco, zoom e rallentatore brevissimo su schiacciata o muro perfetti; disattivati con *Riduci movimento*.
- Test: livelli, muro, battuta in salto, equità per livello, lunghezza degli scambi, tutorial; e2e per livello, tutorial, battuta in salto e anello del muro.

### Changed
- In difesa un atleta sta a rete (muratore) e l'altro in fondo al campo; lo scambio medio è di circa 5 tocchi.
- Il muro non conta come tocco: dopo un muro la squadra ha di nuovo tre tocchi.
- Il pulsante *Partita rapida* parte con il livello Pro (equivale alla CPU delle versioni precedenti).
- Rimossa dal piano la barra di potenza per la battuta: la battuta in salto la sostituisce.

## [0.2.0] - 2026-12-04

### Added
- Partita rapida 2 contro 2: battuta, ricezione, alzata e attacco con tre tocchi al massimo, punti a rally, set a 11 o 21 (15 nel terzo set del «al meglio dei 3»), vantaggio di due punti, cambio campo ogni 7 punti (4 nei set a 11, 5 nel set decisivo) e rotazione dei battitori (`js/rules.js`).
- Motore di gioco puro e deterministico (`js/rally.js`, `js/match.js`): ogni tocco è pianificato in anticipo dalla fisica della palla, le animazioni partono al frame di contatto misurato in Blender; chi è troppo lontano dal pallone «prende aria».
- Direzione dell'attacco con lo swipe (sinistra, su, destra; swipe corto = pallonetto), traiettorie per battuta, bagher, alzata, schiacciata e pallonetto (`js/shots.js`); la CPU di base legge il campo aperto (`js/ai.js`).
- Tre spiagge selezionabili (Punta Corallo, Baia Ambra, Laguna Luna), durata della partita, tabellone con punti, set e pallino della battuta, messaggi per fuori, rete, antenna, doppio tocco e quattro tocchi; record delle partite vinte.
- La camera ruota di 180° attorno alla rete quando le squadre cambiano campo.
- Test su regole, tiri, IA, rally simulati, partite complete ed equità (un giocatore «perfetto» vince, uno che sbaglia sempre perde); test e2e della partita.

### Changed
- La partita rapida è il pulsante principale; l'allenamento bagher resta, con il proprio codice.
- Luce emisferica più forte sugli atleti; corsa più veloce.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-04

### Added
- Scheletro del gioco: PWA (manifest in orizzontale, service worker versionato, icone), titolo, scelta dell'atleta, impostazioni (qualità con modalità automatica, volume, riduci movimento), pausa, EN/IT.
- Sei atleti originali generati con Blender (`blender/make_players.py`): un rig condiviso di 18 ossa, due materiali (pelle e divisa colorabile per squadra) e 17 animazioni; per ogni tocco il punto di contatto con la palla è misurato in Blender e salvato nel modello.
- Pallone (`make_ball.py`) e tre spiagge (`make_court.py`: giorno, tramonto, notte) con campo 8 × 16 m, rete a 2,43 m, antenne, tribune e pubblico.
- Fisica della palla con attrito dell'aria, rete (nastro, maglia, palla che scavalca), antenne e sabbia (`js/ball.js`); tempismo con cerchio che si chiude e quattro fasce di qualità (`js/timing.js`); corsa automatica e scelta tra bagher e tuffo (`js/positioning.js`).
- Allenamento bagher: l'allenatore manda 10 palloni sempre più difficili, il compagno alza, punteggio, serie, stelle e record salvato.
- Test: fisica, tempismo, gesti, posizionamento, allenamento, stringhe, modelli GLB e cache offline.
