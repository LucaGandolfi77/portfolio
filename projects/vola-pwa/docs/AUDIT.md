# Vola! 3D — audit dello stato 0.1.0 (prima del lavoro)

Nota scritta leggendo tutto il codice (`index.html`, `style.css`, `js/main.js` 1022 righe, `sw.js`, `manifest.json`) e giocando la 0.1.0 nel browser a 375×812 (telefono) e su desktop. «Osservato» = visto girare; «dal codice» = letto ma non provato con una videocamera vera.

## Che gioco è

Un uccello low-poly in volo libero su un mondo 3D (Three.js r160 da CDN). Lo si guida **solo con le braccia** davanti alla videocamera frontale: MediaPipe PoseLandmarker (da CDN + modello `.task` da Google Storage) legge spalle/polsi. Braccia su/giù = quota, di lato = gira, una su e una giù = virata (roll), braccia vicine = picchiata. Si raccolgono anelli (100 × combo), si evita il suolo (game over), 8 trofei, record in `localStorage`. Schermo diviso: videocamera sopra (44%), mondo sotto.

## Cosa funziona (osservato)

- Il modello AI si scarica in ~2 s e il pulsante «Tocca per iniziare» si abilita.
- Con una videocamera disponibile il gioco parte, il mondo si vede, HUD e trofei compaiono.
- La mappatura dei gesti è pensata con cura (specchio come nella preview), con opzioni per invertire gli assi.
- Il PWA si installa (manifest, icone, service worker registrato).

## Cosa è grezzo

- **Grafica**: l'uccello è una «pera» di sfere (corpo, testa, 2 ali a trapezio piatte), nessuna ombra, nessun effetto all'anello raccolto salvo uno sprite; terreno a colori di vertice senza occlusione ambientale; alberi = coni; nuvole = sfere; il terreno a quota di spawn appare grigio/bianco per via della nebbia (osservato: pochissimo contrasto).
- **Feedback**: nessun suono (zero audio), nessuna particella, nessuna ombra a terra per capire l'altezza, nessuna indicazione di dove sono gli anelli (14 sparsi su 1700 m: si vagabonda).
- **Flusso**: nessuna pausa, nessun conteggio all'avvio, game over solo con un pulsante.
- **Difficoltà**: piatta. Si parte a 160 m, il suolo è lontano, l'unico pericolo è schiantarsi da soli.
- **Layout**: la videocamera occupa il 44% dello schermo anche quando non serve; HUD con testi da 10–12 px; suggerimenti a 10 px.
- **Codice**: un solo file da 1000 righe con DOM, fisica, rendering, AI e salvataggi mescolati; nessun test; allocazioni per frame (`new Vector3` in `updateBird`/`updateCamera`, un `SpriteMaterial` per ogni anello raccolto).

## Cosa è rotto

1. **Senza videocamera il gioco è inutilizzabile** (osservato): se il permesso è negato, la webcam manca o il modello non si scarica, c'è solo «Videocamera negata o assente» e nient'altro. Il testo promette «funziona anche da PC» ma non esistono tastiera né tocco.
2. **Il trofeo «ALTA QUOTA» si sblocca alla nascita** (osservato): si spawna a 160 m e la soglia è 150 m.
3. **Le statistiche non vengono salvate**: `stats` (distanza, anelli, picchiate, tempo totale) vive solo in memoria, quindi i trofei cumulativi («Percorri 3000 m», «Raccogli 20 anelli», «Gioca 5 partite») ripartono da zero a ogni sessione. Solo l'elenco dei trofei sbloccati e il record sono in `localStorage`.
4. **Se si perde la posa i comandi restano incastrati** (dal codice): `updateControl` esce senza azzerare `ctrl`, quindi l'uccello continua a salire/virare con l'ultimo valore.
5. `stats.runs` viene incrementato sia all'avvio sia in `resetGame` (la prima partita conta doppio nelle sessioni successive al riavvio senza ricarica).
6. L'etichetta «braccia: 1» è sempre 1 o «—», indipendentemente dal numero di braccia viste.
7. Il rilevamento gira a ogni frame del video sul thread principale (pesante su telefono) senza limiti di frequenza.
8. Se la scheda va in background il loop continua e al ritorno non c'è pausa.

## Accessibilità / meta

- Viewport con `maximum-scale=1, user-scalable=no` (blocca lo zoom, segnalato dall'audit del repo).
- `<meta name="mobile-web-app-capable">` duplicato; manca il link canonical; la registrazione del service worker è in un modulo e non rilevata dall'audit.
- Nessun supporto `prefers-reduced-motion`, nessun `aria-*` sui pannelli, bottoni piccoli (< 44 px).

## PWA / offline

- Il service worker precarica solo la shell; **three.js, MediaPipe e il modello AI vengono dalla rete** (CDN). Il codice del SW prevede di mettere in cache `three.module.js` e il modello `.task`, ma il wasm e il bundle di MediaPipe non vengono mai messi in cache: offline il gioco non parte nemmeno se visitato prima.
- Cache nominata col blocco `__BUILD_ID__` del repo: corretto. L'icona 512 è usata come «maskable» senza margine di sicurezza.

## Salvataggi

`vola_opts_v1`, `vola_trophies_v1`, `vola_best_v1` in `localStorage` (try/catch presente). Nessuna versione di schema, nessun salvataggio delle statistiche.

## Prestazioni (dal codice)

DPR limitato a 1.75 (bene); terreno 96×96 con ombreggiatura piatta; alberi/sassi InstancedMesh (bene); 12 nuvole da 3-5 sfere ciascuna = ~50 draw call; un SpriteMaterial per ogni pop; allocazioni per frame come sopra. La parte pesante è MediaPipe a ogni frame.

![prima, 375×812](screenshots/before-mobile.jpg)
