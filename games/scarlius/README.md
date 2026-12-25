# SCARLIUS — La Notte di Fidenza 🍺

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-18

## Stato del progetto

Avventura grafica **punta-e-clicca** (stile Monkey Island / Thimbleweed Park moderno) in una notte folle dentro lo **Scarlius**, storico bar di **Fidenza**. Stanze, personaggi e oggetti sono modellati e renderizzati in **Blender** come diorami 2.5D; la logica resta in **Phaser 3**, con PWA offline, tap a una mano, inventario a comparsa, testi IT/EN e l'espansione **L'Enigma del Duomo** con cinque indovinelli.

## La storia

Fidenza, provincia di Parma. Mezzanotte. Tra il Duomo e la Via Emilia, lo Scarlius tiene le luci accese per chi non ha finito la serata. Thomas lucida bicchieri con l'ansia da prestazione, Luca lancia bottiglie, Davide guarda highlights di una partita che non finisce mai ed Ercole canta dalla doccia. Nel cortile dietro il bancone hanno steso la sabbia: stasera si chiama **La Playa del Scarlius** — il mare non c'è, ma non serve.

L'obiettivo: sbloccare i bisogni di tutti e accendere il leggendario **Free Beer Party**.

## Come si gioca

1. **Sala Principale** — parla con **Thomas** e raccogli i **5 bicchieri vuoti** luccicanti. In cambio ricevi la **Chiave Dorata del Bagno**.
2. **Bancone** — **Luca**, il Re del Flair, ti sfida a **Flair Master Touch**. Vinci e ottieni lo **Scarlius Inferno**.
3. **Sala** — usa lo Scarlius Inferno su **Davide**, il proprietario in coma davanti agli highlights. Risvegliato, ti sfida a **Trash Can Basketball**: 3 canestri di fila per i **Fusti di Birra**.
4. **Bagno** — entra con la chiave: **Ercole**, il DJ mitologico, fa la doccia cantando. Sincronizza il suo deck (**DJ Deck Sync**) e, con i fusti approvati… **FREE BEER FOR EVERYONE!**
5. **La Playa del Scarlius** — epilogo nel cortile: Ercole alla console, Davide che passa i fusti, Luca che lancia bottiglie illuminate, Thomas che finalmente si rilassa.
6. **L'Enigma del Duomo (bonus)** — nella Sala, tocca la targa dorata e risolvi **5 indovinelli** su Fidenza, il Duomo e il caos da bar: guadagni la **Targa del Duomo** nello zaino e una battuta in più nel finale. Si può giocare in qualunque momento, anche dopo il finale.

## L'Enigma del Duomo

- **Dove**: targa «🏛️ L'Enigma del Duomo» sulla parete della Sala (anche nel fallback 2D).
- **Cosa**: 5 indovinelli a scelta multipla (storia di Fidenza, Via Francigena, Scarlius Inferno, Fibonacci, il classico indovinello del gallo), con suggerimento sugli errori e spiegazione alla risposta giusta.
- **Premio**: `Targa del Duomo` nell'inventario, contatore nello zaino, stato `riddlesDone` nel salvataggio e una card dedicata nel finale. La targa permette di rigiocare gli indovinelli.
- **Accessibilità**: il testo di ogni domanda viene annunciato nella regione `aria-live`; `prefers-reduced-motion` disattiva le scosse, `prefers-contrast: more` rafforza bordi e contrasto; il canvas riceve `aria-label` localizzato.

## Asset Blender

- `assets/rooms/` — 4 diorami (Sala, Bancone, Bagno, Playa) con fondale e primo piano per il parallax.
- `assets/chars/` — Thomas, Luca, Davide ed Ercole con clip `idle`, `talk`, `react`, `signature`.
- `assets/portraits/` — busti 3D con quattro espressioni per i dialoghi.
- `assets/props/` — bicchiere, chiave, Scarlius Inferno, fusti, bottiglia, palla, console.
- `assets/manifest.json` — elenco usato dal service worker per l'offline.

Tutto viene renderizzato da Blender con materiali low-poly e luci neon calde, niente texture esterne.

```bash
node scripts/build-assets.mjs          # Blender headless + manifest + check
node scripts/build-assets.mjs --check  # solo verifica
```

## Struttura del codice

- `js/data.js` — stato, salvataggi v2, quest e tutti i testi IT/EN.
- `js/assets.js` — manifest runtime e chiavi delle animazioni.
- `js/preload.js` — PreloadScene con barra di caricamento e creazione animazioni.
- `js/main.js` — configurazione Phaser 720×1280 e BootScene.
- `js/rooms.js` — stanze, parallax, personaggi animati, hotspot e inventario.
- `js/dialogue.js` — dialoghi a scelta multipla con ritratti, typewriter e trascrizione accessibile.
- `js/minigames.js` — i 3 minigiochi touch.
- `js/riddles.js` — la scena Phaser de L'Enigma del Duomo (dati IT/EN in `SC.RIDDLES`).
- `js/audio.js` — sintetizzatore WebAudio.
- `blender/` — `common.py`, `build_rooms.py`, `build_characters.py`, `build_props.py`.

## Tecnica

- Phaser 3 vendored localmente, offline-first.
- WebP Blender renders, 95 file, circa 1.7 MB.
- Auto-save in localStorage con migrazione dal salvataggio v1.
- iPhone: tap-to-interact, safe-area, niente zoom, target ≥ 40px.
- `prefers-reduced-motion` rispettato.
