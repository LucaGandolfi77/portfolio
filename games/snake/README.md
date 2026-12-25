# Snake Cozy — Giardino di Luce

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un serpente pastello in un **diorama 3D** da guardare e scuotere di luce: sette modalità, power-up, eventi, sfida giornaliera e classifica. Tutto nasce dal codice, anche i modelli: il kit del giardino è modellato in **Blender** con uno script riproducibile e reso in **Three.js**. Se WebGL non c'è, il gioco resta su un renderer 2D di riserva.

**Gioca:** <https://lucagandolfi77.github.io/portfolio/games/snake/>

## Il giardino

- **Diorama 3D**: prato a scacchiera 24×24 su un'isola sospesa con cornice in legno, alberi, cespugli, funghi, fiori, sassi e un lanternino caldo. Le lucciole attraversano il bordo, il sole proietta ombre morbide e la testa del serpente è un modello Blender con occhi grandi, guance e un germoglio.
- **Serpente fluido**: il motore simulativo muove il serpente a celle, il renderer interpola ogni segmento tra una cella e l'altra; corpo e macchie dorsali sono `InstancedMesh`, la testa ruota verso la direzione con inerzia.
- **Frutti e power-up**: fragola, mela, ghianda e miele dorato sono modellati in Blender; i power-up sono sfere luminose con icone vettoriali disegnate su canvas (scudo, turbo, magnete, fantasma, crescita, rallenta, teletrasporto).
- **Kit Blender**: `blender/build_models.py` genera da primitive 16 nodi in un unico GLB (33k triangoli, ~650 KB):
  `SnakeHead`, `Strawberry`, `Apple`, `Acorn`, `HoneyDrop`, `Rock`, `Stump`, `Mushroom`, `FlowerPink`, `FlowerCream`, `FlowerLilac`, `GrassTuft`, `Bush`, `Tree`, `Lantern`, `Chaser`.
- **Riserva 2D**: se `render3d.js` o il GLB non si caricano, il canvas continua con il renderer Canvas 2D pastello: stessa logica, stessi comandi.

## Modalità

| Modalità | Regola |
|---|---|
| **Classica** | I bordi si avvolgono: esci da un lato e rientri dall'altro. |
| **Arcade** | I bordi uccidono. |
| **Sprint 60s** | Sessanta secondi per fare più punti possibile. |
| **Metro** | Ogni frutto accelera il serpente fino al limite. |
| **Zen** | Nessuna collisione, nessun evento: solo il piacere di scivolare. |
| **Battle** | Duello di 75 secondi contro la CPU: vince chi mangia di più; se la CPU schianta vinci subito (e viceversa). |
| **Ostacoli** | Cinque livelli di rocce e ceppi: mangia 5 frutti per livello e supera il quinto per vincere. |

## Cosa c'è dentro

- **Power-up** (7): Rallenta, Turbo ×2, Scudo (cariche che assorbono una collisione), Magnete, Crescita, Fantasma, Teletrasporto.
- **Eventi live**: Gold Rush (due frutti dorati da 50 punti), Blackout (si vede solo attorno alla testa), Tremolio (nuove rocce), Inseguitore (spiritello viola che ti bracca).
- **Sfida giornaliera** con seme deterministico dalla data (`?daily=1`), record separato per giorno e obiettivo «Costanza» su 3 giorni diversi.
- **5 skin** (Menta, Mirtillo, Fragola, Miele, Lavanda) sbloccabili con gli XP, **8 obiettivi**, statistiche, classifica locale top 10 per modalità e per giorno.
- **Audio sintetico** in Web Audio: morso, miele dorato, power-up, livello, vittoria/sconfitta, pausa, click. Nessun file audio.
- **PWA offline**: manifest, icone 192/512/maskable, SVG, apple-touch e service worker che precacha tutto (moduli, GLB, Three.js vendorizzato) e serve da cache.
- **Qualità grafica**: Automatica / Alta / Bassa (oppure `?q=low|med|high`). Riconosce SwiftShader/llvmpipe e propone Bassa; niente ombre e DPR 1 in Bassa, ombre 1024 in Media, 2048 e DPR fino a 2 in Alta.
- **Accessibilità e internazionalità**: italiano e inglese, focus trap nei dialoghi, `Escape`, frecce/WASD, D-pad e swipe, riduzione effetti, `prefers-reduced-motion`.

## Comandi

| Azione | Telefono | Computer |
|---|---|---|
| Sterzare | D-pad o trascina sul prato | Frecce o WASD |
| Pausa / riprendi | Pulsante Pausa | Spazio o P |
| Audio | Impostazioni | M |
| Uscire / chiudere un pannello | Menu / tocchi fuori | Esc |
| Riprova dopo la fine | Riprova | Invio |

## Modelli e icone

```bash
# Rigenera il kit GLB (Blender 5.3, headless)
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python blender/build_models.py

# Rigenera SVG e PNG delle icone (Chromium di Playwright)
node tools/quality/generate-snake-icons.mjs
```

Il GLB è deterministico: colori pastello fissi, nessuna texture, nessun asset esterno. Three.js r160 e `GLTFLoader`/`BufferGeometryUtils` sono vendorizzati in `games/_vendor/`.

## Struttura

```
games/snake/
├─ index.html               interfaccia, HUD, dialoghi, import map
├─ style.css                tema "giardino di luce" (crema, salvia, miele)
├─ manifest.webmanifest · sw.js · offline.html
├─ js/
│  ├─ engine.js             simulazione pura: serpente, CPU, cibo, punteggi
│  ├─ modes.js              7 modalità, Battle a tempo, 5 livelli Ostacoli
│  ├─ events.js             power-up, eventi, inseguitore, scudo a cariche
│  ├─ storage.js            salvataggi, XP, skin, obiettivi, classifica
│  ├─ audio.js              sintesi Web Audio
│  ├─ render2d.js           renderer Canvas 2D di riserva
│  ├─ render3d.js           scena Three.js, GLB, luci, ombre, particelle
│  ├─ ui.js                 HUD, pannelli, input, lingue, modali
│  └─ main.js               avvio, 3D progressivo, service worker, API debug
├─ assets/models/garden_kit.glb
├─ blender/build_models.py  kit Blender riproducibile
├─ icons/                   icon.svg + PNG (192, 512, maskable, apple)
└─ test/logic-test.js       26 test Node sul motore
```

## Test

```bash
node games/snake/test/logic-test.js
# Playwright (server qualità sulla radice del repo)
cd tools/quality && npx playwright test e2e/snake.spec.mjs --project=chromium
cd tools/quality && npx playwright test e2e/snake.spec.mjs --project=mobile-chromium
```

I test del motore coprono avvolgimento, collisioni, modalità, Battle (punteggi allo scadere, CPU che mangia e muore), Ostacoli (5 livelli, vittoria, muri che non coprono il serpente), scudo a cariche, miele dorato, eventi e seme giornaliero. La suite Playwright verifica il diorama 3D, il manifest e il service worker, frecce/pausa/audio, Battle, Ostacoli, daily, classifica, lingua/skin/statistiche e i controlli touch.

## Crediti

Codice, modelli Blender, icone, shader e suoni sono originali del progetto. Three.js r160 è distribuito con licenza MIT (vedi `games/_vendor/three-addons/LICENSE-three.txt`). Nessun font, immagine o suono esterno.
