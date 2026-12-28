# OPIS' — Inventario

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Rough cut<br>
**Ultimo aggiornamento:** 2026-12-27

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un cortometraggio animato in 3D che si guarda nel browser, installabile come app e utilizzabile offline dopo il primo caricamento.

## Come si apre

Online sul portfolio. In locale, avvia un server statico in questa cartella:

```bash
python3 -m http.server 8765
```

Poi apri http://localhost:8765/ . Il film non va aperto come file (`file://`): il browser non carica i modelli 3D e il service worker non si registra fuori da `http(s)://`.

## Cosa c'è

- `index.html`: lettore con schermata iniziale, sottotitoli in italiano, in inglese o spenti, audio sintetizzato, selettore scene, barra di avanzamento, schermo intero. Spazio = pausa, frecce = 5 secondi indietro/avanti.
- `js/film.js`: la timeline, inquadratura per inquadratura: set, camera, luce, pose, sguardi, movimenti, battute nelle due lingue, suoni e ciò che la matita scrive.
- `js/engine.js`: motore three.js. Costruisce lo scheletro dai nomi delle parti e da `js/rigs.js`, porta le mani sul foglio e sul tavolo (cinematica inversa), muove occhi e palpebre, anima la camera.
- `js/sheet.js`: il foglio scritto a mano, con un alfabeto cirillico a tratto singolo disegnato per il film.
- `js/sound.js`: suoni generati in tempo reale (WebAudio, nessun file audio).
- `js/main.js`: lettore, tempi dei sottotitoli, posizione e lingua salvate in `localStorage`.
- `vendor/`: three.js r160 e GLTFLoader, copiati dalla cartella `games/_vendor/` del repository (licenza MIT, `vendor/three-addons/LICENSE-three.txt`). Nessun download.
- `models/`: set, oggetti (`props`) e personaggi esportati con Sculta.
- `manifest.webmanifest`, `sw.js`, `icons/`: installazione e cache offline. Il service worker usa la rete quando è disponibile e la cache altrimenti.

## Limiti

- Personaggi a parti rigide: niente espressioni del volto né lip-sync. La bocca si muove a ritmo fisso mentre il personaggio parla.
- Nessuna voce: i dialoghi sono solo sottotitoli.
- Il russo del foglio e le traduzioni non sono stati rivisti da un madrelingua.
- La durata è di 13 minuti e 36 secondi, uguale nelle due lingue.
