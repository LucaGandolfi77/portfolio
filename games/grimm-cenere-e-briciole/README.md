# 🐺 GRIMM: Cenere e Briciole

<!-- versioning:start -->
**Versione:** `1.0.0`<br>
**Stato:** Release<br>
**Ultimo aggiornamento:** 2026-12-08

## Stato del progetto

Versione `1.0.0` completa con modalità **2.5D Diorama**, **3D Profonda** e **2D Classica**, due biomi e due boss, armeria, NPC, minimappa, imprese, 3 slot di salvataggio e localizzazione IT/EN.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Action-RPG **Soulslike 2D** ispirato alle favole oscure dei Fratelli Grimm. Indossi il cappuccio di cenere, attraversi la Foresta Nera, riaccendi la Lanterna e affronti il Grande Lupo Nero sotto la Capanna di Marzapane.

Nessuna build, nessuna dipendenza a runtime: HTML, Canvas 2D, Web Audio e CSS locali.

## Come si gioca

| Azione | Desktop | Touch |
|---|---|---|
| Muovi | WASD / frecce | joystick sinistro |
| Attacco leggero | click sinistro / J | ATT. |
| Attacco pesante | click destro / K | PES. |
| Schivata | Spazio / Shift | SCHIVA |
| Parata / deflessione | Q / L | PARA |
| Fiala di Miele Amaro | E | 🍯 |
| Interagisci | F | F |
| Pausa | Esc / ☰ | ☰ |

La **parata** apre una finestra di deflessione: se colpisci nel momento giusto, blocchi il colpo, stordisci il nemico e interrompi il suo attacco. La schivata concede invincibilità breve. Il vigore si rigenera quando resti fermo.

## Sistemi

- **Foresta a corridoio**: radura della Lanterna a sud, Sentiero dei Rovi al centro, arena del boss a nord, oltre la nebbia.
- **Lanterna di Cenere**: punto di riposo e potenziamento. Ripristina vita, fiale e rigenera i nemici. Con le briciole sali di livello su Vitalità, Vigore o Forza.
- **Briciole**: moneta e punteggio. Alla morte le perdi dove cadi e puoi tornare a recuperarle.
- **Boss a due fasi**: balzi, morso, ululato ad area, scatti d'ombra. Sotto il 50% di vita passa alla Furia Nera.
- **Nemici**: segugio d'ombra, marionetta di legno, corvo delle spine. Ogni tipo ha pattern propri.
- **Salvataggio** in `localStorage`: livello, statistiche, briciole, boss sconfitto, briciole perdute.
- **PWA offline**: service worker versionato con precache completo di CSS, JS, font, sprite e icone.

## Grafica

Gli sprite top-down (Cappuccetto di Cenere, i tre nemici, il Lupo, gli alberi, la Lanterna, la Capanna, le decorazioni) e le icone sono **renderizzati in Blender** con `tools/blender/grimm_assets.py` (dalla root del portfolio):

```bash
blender -b --factory-startup --python tools/blender/grimm_assets.py -- all
```

Il gioco ha un fallback procedurale: se un'immagine manca, il canvas disegna la forma vettoriale equivalente.

## Struttura

```
grimm-cenere-e-briciole/
├── index.html
├── css/
│   ├── fonts.css        @font-face locali
│   ├── tailwind.css     utility compilate (nessuna CDN)
│   └── grimm.css        stile gotico, banner, touch, pannelli
├── fonts/               Cinzel + Cormorant Garamond (OFL)
├── js/
│   ├── core.js          logica pura condivisa (movimento, arena, save)
│   └── game.js          motore, combattimento, rendering, audio
├── assets/              sprite e titolo renderizzati in Blender
├── icons/
├── manifest.webmanifest
├── sw.js
├── tests/core.test.mjs
└── version.json
```

`js/core.js` è puro e testabile in Node; `js/game.js` contiene DOM, canvas e input.

## Sviluppo e test

```bash
# server statico qualsiasi
python3 -m http.server 8000
# apri http://localhost:8000/games/grimm-cenere-e-briciole/

# test della logica pura
node --test games/grimm-cenere-e-briciole/tests/core.test.mjs

# rigenerare il CSS delle utility (solo se modifichi le classi)
npx --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i css/tailwind.input.css -o css/tailwind.css --minify
```

## Crediti

Ideazione e codice: Luca Gandolfi. Ispirato alle fiabe dei Fratelli Grimm (pubblico dominio). Font: Cinzel e Cormorant Garamond, SIL Open Font License.

## Licenza

MIT.
