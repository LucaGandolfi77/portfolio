# Miraggio Hotel — piano di rifacimento (0.1.0 → 0.2.0)

## Cosa ho trovato giocando la 0.1.0 (iPhone 390×844 e desktop 1366×900)

**Da tenere (è il cuore):** la trama in 8 capitoli con chiavi, blackout e 3 finali; i 12 ospiti
con voce propria (Lola e il suo *ding*, Pino e la valigia dal 2003, Tino il gabbiano capo, Sergio,
Stella…); i personaggi chibi renderizzati in Blender a strati ricolorabili; il guardaroba; la camera
da arredare con i codici di condivisione.

**Bug e problemi misurati**
- Su iPhone il dock esce dallo schermo: *Look* e *Chat* (x = 452 e 390 px) non si vedono e non si
  toccano senza uno scroll orizzontale nascosto.
- Il fumetto del tutorial appare già sulla schermata iniziale e copre i controlli; toast, eventi e
  capitolo si sovrappongono (fino a 4 messaggi insieme).
- 404 a ogni ingresso: `rooms/undefined.webp`.
- La stanza occupa un terzo dello schermo verticale; sopra ci sono 10+ pulsanti.
- Una sola chiacchierata porta Lola a "Gold" e "famiglia del Miraggio": affinità gonfiata.
- 12 delle 23 stanze sono ricolorazioni (dimensioni dark/neon/steam).
- I personaggi guardano in una sola direzione; niente nuotare o servire; mobili = emoji o oggetti
  su un piedistallo nero.
- Sicurezza: nel Room Builder emoji e nomi dei codici importati finiscono in `innerHTML` senza escape.
- Con CPU rallentata 6× il frame mediano è 33 ms anche se `draw()` costa 1,7 ms: pesano DOM, blur
  e particelle CSS.
- Load: 1,65 MB, 8 script; `core.js` 317 KB con ~30 sistemi nello stesso file.

**Sistemi sottili e scollegati:** misteri, pet e allevamento, tycoon, music studio, sfilate, ruota
della fortuna, slot a puntata, società segreta, dimensioni, fantasmi, stelle Hall of Fame, titoli,
figurine, caccia al tesoro, chat finta tra schede. Nessuno di questi alimenta la storia;
quasi tutti danno solo monete.

**Somiglianze da togliere:** "in stile Habbo" (README e catalogo), il rispetto quotidiano ×3,
il *motto*, la scheda utente `habboCard`, la "stanza della settimana", `habbo-test.mjs`.

## Direzione di gioco: profondità, non quantità

Il Miraggio è un hotel che appare a chi ne ha bisogno, e si **ricostruisce attraverso gli ospiti**.
- **Desideri.** Ogni ospite ha 2–3 desideri (dati, non codice). Esaudirli cambia l'hotel: luci in
  piscina, il giardino fiorisce, la cucina riapre, il telescopio in terrazza, la palla a specchi.
  I capitoli della storia chiedono chiavi che arrivano dai desideri, non dalle liste di cose da fare.
- **Ospiti vivi.** Giornata in 4 fasi (mattina, pomeriggio, sera, notte; 6 minuti reali l'una, si
  può riposare in camera per andare avanti). Ognuno ha un orario (dove sta, cosa fa: serve al bar,
  nuota, balla, dorme), un umore, gusti scoperti parlando, e una **memoria** di cosa hai fatto
  (regali, scelte, promesse) che torna nei dialoghi. Le scelte nelle scene contano: cambiano
  battute, desideri disponibili e le opzioni del finale.
- **Primi 10 minuti.** Arrivo di notte, il tuo nome è già nel Registro, Lola ti dà la chiave della
  camera; tre passi guidati (cammina, parla, scegli); il primo desiderio (Pino) si esaudisce subito e
  cambia l'atrio davanti a te.
- **Ritorno.** Desideri e capitoli in sospeso; un momento quotidiano per ospite; l'hotel cambia di
  sera e di notte. Nessuna punizione per i giorni saltati, nessuna serie da mantenere.
- **Fine vera e gioco libero.** I 3 finali restano; dopo, l'hotel continua con gli ospiti che hanno
  nuove abitudini e desideri del dopo.
- **Diario e mappa.** Obiettivo attuale sempre visibile in una riga; diario con desideri, ospiti
  (gusti, ricordi) e una mappa dell'hotel con dove si trova ognuno ora.
- **Minigiochi:** ne tengo 3, rifiniti e legati agli ospiti e ai desideri: *Memoria* (Leo),
  *Gabbiani* (Tino), *Ritmo* (Max). Tolgo slot a puntata, carnival (doppione) e caccia al tesoro.
- **Economia:** monete solo giocando (minigiochi, desideri, prima chiacchierata del giorno), mai
  comprate. Si spendono in vestiti, mobili e piccoli regali per gli ospiti. I mobili non producono
  monete: rendono la camera accogliente e certi ospiti vengono a trovarti se c'è ciò che amano.
- **Onestà:** gli ospiti sono personaggi, e il gioco lo dice. Tolta la chat finta tra schede.

**Taglio:** dimensioni, pet/allevamento, tycoon, music studio, sfilate, ruota, slot, società segreta,
fantasmi, Hall of Fame, titoli (diventano *Ricordi*), figurine, rispetto, motto, stanza della settimana.

## Grafica: 2.5D pre-renderizzata in Blender (non 3D in tempo reale)

| | Blender pre-render (scelto) | three.js |
|---|---|---|
| Peso | ~40–120 KB a stanza, caricata solo quando serve | +670 KB di libreria + modelli |
| Costo frame | `drawImage` di ~30 sprite (~2 ms con CPU 6×) | shading per pixel a DPR 3 |
| Luce | luce vera cotta (giorno e notte), ombre morbide | ombre in tempo reale costose |
| Rischi | pose e direzioni da renderizzare | rig, skinning e vestiti su tutte le pose |

Stanze come diorami (pavimento, pareti, finestre) con versione di giorno e di notte; mobili come
sprite separati con la stessa camera, ordinati in profondità con le persone e **usati** (ci si
siede, si serve, si nuota); personaggi a strati con 2 viste ×specchio = 4 direzioni, camminata,
seduto, ballo, nuoto, servire, emote; strati vestiti con holdout così calzano in ogni posa. Script
`blender -b` riproducibili in `tools/blender/`, atlas WebP, risoluzione 2× per schermi densi.

## Architettura

ES module senza framework: `js/content/` (stanze, ospiti, desideri, storia, oggetti, testi IT/EN),
`js/sim/` (stato, salvataggio e migrazione, orologio, ospiti, storia, economia: niente DOM),
`js/render/` (canvas, sprite, profondità, luci), `js/ui/` (HUD, fogli, dialoghi), `js/main.js`.
Test in Node per simulazione, migrazione e codici; Playwright per le partite complete.
Per passi, gioco giocabile dopo ognuno.

**Salvataggi:** chiave 0.1.0 `miraggio_save_v1`, letta solo da questo gioco (il Pass ignora le
chiavi `miraggio_*`). Nuova chiave `miraggio_save_v2`; la vecchia resta intatta come backup e
la migrazione è testata sulle 3 fixture reali in `test/fixtures/`. I codici stanza 0.1.0 continuano
ad aprirsi; testi e codici importati non diventano mai HTML.

## Mobile e budget
Verticale prima, safe area, target ≥ 44 px, una mano (dock 5 voci in basso), tastiera che non copre
la chat, zoom non bloccato nei testi, audio sbloccato al tocco, pausa e salvataggio in background,
offline dopo il primo avvio, `prefers-reduced-motion`, qualità automatica.
Budget: avvio ≤ 900 KB, ogni stanza ≤ 250 KB, heap ≤ 60 MB, frame ≤ 8 ms di CPU con CPU 4×.
Musica e suoni originali per stanza (sintesi WebAudio). Italiano completo, inglese aggiunto.

## Progresso
Vedi `docs/PROGRESS.md`.
