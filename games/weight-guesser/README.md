# Peso Massimo — Il Gabinetto dei Pesi Impossibili

<!-- versioning:start -->
**Versione:** `1.0.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è una versione completa e stabile: può cambiare, ma i salvataggi e i formati sono considerati affidabili.

## Versione corrente

`1.0.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un carrozzone vittoriano itinerante dove la bilancia non misura la massa: misura **quanto ci credi**. Il vecchio prototipo “weight-guesser” chiedeva di indovinare il peso delle celebrità; qui le celebrità sono state mandate a casa e al loro posto ci sono 29 oggetti che non dovrebbero esistere, ognuno con un peso, un indizio e una piccola storia da museo.

**Gioca:** <https://lucagandolfi77.github.io/portfolio/games/weight-guesser/>

## Cosa c’è

- **6 modalità di gioco** + Il Museo.
- **29 oggetti** illustrati con Blender e pre-renderizzati in WebP trasparente.
- **Un Museo delle Curiosità** che sblocca una scheda per ogni oggetto pesato.
- **9 medaglie**, record personali, striscia giornaliera e duello in due sullo stesso telefono.
- **PWA offline**: manifest, service worker versionato, icone, screenshot installabili.
- **Zero dipendenze runtime**, zero API, zero account: tutto sta in `localStorage`.

## Le modalità

| Modalità | Cosa chiede | Perché è divertente |
|---|---|---|
| **Il Banco di Barker** | 10 stime con slider logaritmico | la classica: precisione, serie e moltiplicatore |
| **La Filastrocca** | ordina 5 oggetti dal più leggero al più pesante | tocca due carte per scambiarle, l’ordine perfetto vale il bonus |
| **L’Equilibrio** | pesa con i contrappesi da 0,1 a 50 kg | niente numeri: aggiungi pesi, guarda il gioco inclinarsi, meno pesi usi più guadagni |
| **Precisione Infinita** | resistere con una tolleranza che si stringe | un errore e il sipario cala; la serie è tutto |
| **Il Duello** | due stime sullo stesso oggetto, passando il telefono | vince chi ci va più vicino, tre round |
| **Pesatura del Giorno** | un oggetto al giorno, identico per tutti | una sola stima, una striscia da non spezzare |
| **Il Museo** | colleziona le schede | peso vero, materiale, epoca e storia di ogni curiosità |

La pesatura usa un intervallo plausibile per ogni oggetto (mai 0–100 kg) e uno slider **logaritmico**: una piuma da 60 g e una scarpa da 28 kg sono entrambe giocabili con la stessa mano.

## Controlli

- **Touch**: trascina lo slider o usa i pulsanti `−` / `+`; nella Filastrocca tocca due carte per scambiarle.
- **Tastiera**: lo slider è un vero `<input type="range">` (frecce, Paggiù/PagSu, Home/End); Tab attraversa tutti i controlli; Esc chiude le finestre.
- **Audio**: carillon generativo in Web Audio, spento dal pulsante in alto. Parte solo dopo un gesto dell’utente, come richiedono i browser.
- **Lingua**: italiano e inglese, con un pulsante `EN` / `IT`.

## Grafica

La direzione è **low-poly da fiera vittoriana**: legno, ottone, velluto rosso, carta crema, lampadine calde. Non c’è un motore 3D a runtime: Blender produce render 2D, il gioco resta un PWA leggero.

La pipeline `blender/build_art.py` costruisce con primitive:

- il **fondale del gabinetto** in due formati (1080×1920 e 1920×1080), con insegna in testo 3D, tende, mensole, bilancia e lampadine;
- i **29 sprite trasparenti** degli oggetti;
- l’**icona quadrata** per la PWA.

```bash
# render (richiede Blender 5.x)
/Volumes/PortableSSD/Programs/Blender.app/Contents/MacOS/Blender \
  --background --factory-startup --python blender/build_art.py

# export in WebP/PNG (cwebp, sips, ffmpeg)
bash blender/export_art.sh
```

Variabili utili: `PM_ONLY=teiera,sfera`, `PM_SKIP_BOOTH=1`, `PM_SAMPLES=16`.

## Struttura

```
index.html              app shell, viste e manifest link
css/style.css           tutta la direzione visiva
js/data.js              oggetti, modalità, medaglie, testi IT/EN
js/engine.js            motore puro: punteggi, seed, intervalli, unità
js/store.js             localStorage versionato, Museo, medaglie, daily
js/app.js               controller delle viste e delle sessioni
js/audio.js             carillon e SFX generati con Web Audio
js/ticket.js            biglietto Canvas 2D condivisibile
js/pwa.js               service worker, install prompt, rete
blender/                scena, 29 oggetti e pipeline di export
test/                   test Node su dati, motore, salvataggi, asset
```

## Sviluppo

```bash
node serve.js           # http://localhost:4173
node --test             # test unitari
node tools/check.mjs    # controllo completo del progetto
```

I test non hanno dipendenze: `node --test` controlla pesi, intervalli, seed, punteggi, equilibrio, striscia giornaliera e coerenza degli asset. Il service worker elenca tutti i file della shell e viene verificato dal controllo.

## Privacy

Nessuna rete, nessun tracking, nessun cookie. Il gioco salva soltanto lingua, audio, Museo, medaglie e record in `localStorage` con la chiave `peso-massimo:v1`. Si può azzerare tutto dal Museo → *Azzera i progressi*.

## Crediti

- Ideazione, design e sviluppo: **Luca Gandolfi**.
- Illustrazioni 3D e fondali: pipeline Blender inclusa nel progetto.
- Font: **Fraunces**, **Oswald**, **Work Sans** (SIL Open Font License 1.1, vedi `fonts/OFL.txt`).
- Musica e suoni: sintetizzati in Web Audio, nessun campione esterno.

## Licenza

MIT. Vedi [LICENSE](./LICENSE).
