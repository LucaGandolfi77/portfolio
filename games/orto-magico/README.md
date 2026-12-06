# 🌿 Orto Magico

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Giardino idle con una storia da svelare: pianta, annaffia, raccogli e accompagna il Cuore dell'Orto attraverso 6 capitoli. Include 6 modalità, stagioni, meteo, spiriti, semi mutanti, scelte narrative permanenti e interfaccia **liquid glass**. Funziona come PWA statica su GitHub Pages, senza server.

**Live:** <https://lucagandolfi77.github.io/portfolio/games/orto-magico/>

> Il vecchio piano di deploy/market è conservato in `DEPLOYMENT-PLAN.md`. La cartella `www/` e il progetto Capacitor non sono stati modificati.

## Modalità

| Modalità | Obiettivo |
| --- | --- |
| 🌱 Giardino | Coltivazione libera con raccolto automatico opzionale |
| 🍃 Stagioni | Primavera/Estate/Autunno/Inverno con moltiplicatori di crescita e acqua |
| ⏱️ Sfida 60s | Raccogli 6 piante prima dello scadere del tempo |
| 📅 Quotidiana | Seed del giorno, obiettivo 5 raccolti e streak |
| 🧘 Zen | Crescita più lenta, ritmo rilassato |
| 🏡 Serra Mutanti | Sblocca Frutta Stella e Rosa Arcobaleno con la Serra |

## Storia

La campagna **Il Cuore dell'Orto** attraversa 6 capitoli (La Voce nel Seme, Radici Profonde, ... fino al Cuore). Ogni capitolo ha obiettivi propri, una ricompensa e una scelta con un dono permanente (crescita, monete, risparmio d'acqua, mutanti). Nel quinto capitolo si incontra Bruma: la scelta tra affrontarla o sigillarla cambia la difficoltà (la nebbia può spegnere un filare). I progressi restano nello stesso salvataggio.

## Feature

- **17 varietà** di semi, di cui 2 mutanti; album botanico con storie.
- **Campagna narrativa** in 6 capitoli con spiriti, scelte permanenti, diario e nebbia di Bruma.
- **Stagioni** e **meteo** (sole/pioggia/nuvoloso/notte) che modificano crescita e consumo d'acqua, con sfondi stagionali illustrati.
- **Spiriti** (Fata, Gnomo, Gufo, Serra, Bruma, Cuore) con potenziamenti passivi attivabili.
- **13 potenziamenti**, 7 obiettivi con ricompense, livelli XP, raccolto e ripiantagione automatici, annaffia-tutto e raccogli-tutto.
- **Offline earnings** con riepilogo al ritorno e tetto ore potenziabile.
- **Audio WebAudio**, haptics, notifiche e result card PNG condivisibile.
- UI **liquid glass** con aurora, card orto traslucide, bottom sheet, safe-area iPhone e reduced-motion.
- **Grafica renderizzata in Blender**: 17 piante, 4 sfondi stagionali, 6 ritratti degli spiriti e icone PWA (script in `tools/blender/orto_magico_assets.py`).

## Architettura

```text
games/orto-magico/
├─ index.html / style.css / README.md / DEPLOYMENT-PLAN.md
├─ js/
│  ├─ config.js     # registry semi, upgrade, obiettivi, stagioni, meteo, spiriti
│  ├─ story.js      # PURO: capitoli, scelte, doni, nebbia, riepilogo
│  ├─ garden.js     # PURO: crescita, acqua, raccolto, offline, negozio
│  ├─ modes.js      # PURO: stagioni, daily, time attack, serra
│  ├─ progress.js   # PURO: album, record, streak
│  ├─ share.js / audio.js / ui.js / main.js
├─ assets/generated/ # piante, scene stagionali, ritratti spiriti (render Blender)
├─ tests/garden.test.mjs
└─ manifest.webmanifest / sw.js / icons/
```

Lo stato resta in `localStorage` (`orto-magico-state-v2`) ed è retrocompatibile con il vecchio salvataggio: i campi nuovi vengono normalizzati all'apertura.

## GitHub Pages e PWA

Tutti i percorsi sono relativi; il service worker precarica shell, moduli, manifest, icone e asset grafici, gestisce install/aggiornamento e permette il gioco offline. Il root service worker del portfolio conserva la cache `pf-orto-magico-*`.

## Test

```bash
python3 -m http.server 8080
# http://localhost:8080/games/orto-magico/

node --test games/orto-magico/tests/*.test.mjs
node --check games/orto-magico/js/main.js
```
