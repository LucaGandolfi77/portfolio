# Campanile

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un gioco di calcio originale. Alleni la squadra di un paese inventato, scegli il
piano di gioco e giochi con un dito le azioni che decidono la partita. La
campana grande di Borgorivo tace da trent'anni: suonerà solo per una promozione.

Campionato, paesi, stemmi, maglie, stadi, giocatori e storie sono inventati. Non
ci sono club, calciatori, sponsor o marchi reali. (La cartella e l'id
conservano il nome storico `seriea-simulator` perché i link continuino a
funzionare.)

## Come si gioca

- **Il piano decide quali azioni nascono.** Cinque piani (palleggio, pressing,
  ripartenza, lanci, fasce): ognuno ne batte due e soffre gli altri due.
  Mentalità, intensità, modulo, cambi e discorso all'intervallo si decidono
  durante la partita.
- **Il pollice decide come finiscono.** Trascina per passare o avanzare,
  trascina fino alla porta per aprire la lente e scegliere l'angolo; in difesa
  trascina per correre, tocca per il contrasto, trascina per tuffarti. Con il
  dito giù il tempo rallenta, finché dura la lucidità.
- **La carriera**: due leghe da otto squadre, 14 giornate più una coppa a 16,
  due promozioni e due retrocessioni, allenamento, crescita ed età, mercato,
  morale, squalifiche, infortuni e 15 storie con scelte.
- Quattro livelli. Cambiano le scelte degli avversari, il tempo per pensare e
  l'aiuto alla mira, mai le probabilità. Persona, avversario e vice usano gli
  stessi comandi e le stesse regole.
- Il denaro del gioco si guadagna solo giocando. Niente scommesse, pacchetti,
  acquisti o pubblicità.

Da tastiera: frecce per tracciare la linea, spazio o Invio per lasciarla andare.

## Dati e offline

La carriera si salva da sola nel browser (`seriea_save`, con numero di versione
e migrazioni) e si può copiare o incollare come testo dalle impostazioni. Dopo
la prima apertura il gioco funziona senza rete. Nessun dato lascia il
dispositivo.

## Struttura

- `js/engine/`: regole, azioni, scelte del computer, partita. Senza schermo e
  con seme: la stessa partita si può rigiocare in Node.
- `js/season/`: calendario, classifica, stagione, mercato, salvataggi.
- `js/match/`: la partita sullo schermo. `js/render/`: Three.js, telecamere, meteo.
- `js/ui/`: pagine, vetro, lingue. `js/audio/`: suoni generati, nessun file audio.
- `js/data/`: paesi, nomi, testi, storie.
- `assets/`: modelli e fondali creati in Blender per questo gioco.

Three.js (licenza MIT) è quello condiviso in `games/_vendor`. La tecnica della
rifrazione viene da `projects/file-manager/js/lens.js`; Safari e Firefox, che
non la supportano, usano un bordo disegnato con l'immagine di sfondo.

## Prove

```bash
node --test projects/seriea-simulator/tests/*.test.mjs
```

Gli strumenti in `tools/` simulano molte partite (`matches.mjs`), carriere
(`seasons.mjs`), un pollice (`thumb.mjs`) e una stagione intera dentro un vero
browser (`season-e2e.mjs`). I risultati sono in [docs/PROGRESS.md](./docs/PROGRESS.md).
