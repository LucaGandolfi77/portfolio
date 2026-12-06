# ⚔️ RPG Adventure: Realm Quest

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

Action RPG **mobile-first** e **senza build**, pubblicabile direttamente su GitHub Pages. Nessun CDN, nessuna dipendenza npm: solo ES module, Canvas 2D e WebAudio. L’art (sfondi delle zone e sprite di eroe, nemici e NPC) è dipinta in Blender; se un asset manca, il renderer torna automaticamente alle forme procedurali.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/games/rpg-game/index.html
```

Su GitHub Pages l'URL è `https://lucagandolfi77.github.io/portfolio/games/rpg-game/index.html`. Tutti i percorsi sono relativi, quindi funziona anche in sottocartella e offline dopo il primo caricamento.

## Controlli

| Azione | Desktop | Mobile / gamepad |
|---|---|---|
| Movimento | WASD / frecce | joystick sinistro / stick sinistro |
| Attacco (combo 3 colpi) | Spazio | pulsante ⚔️ / A |
| Interagisci / parla | E | 💬 / X |
| Schiva | Tab | 💨 / B |
| Skill 1–4 | 1, 2, 3, 4 | barra skill in basso |
| Pausa | Esc / P | pulsante ⏸ |

Tre colpi ravvicinati formano una combo con danni crescenti (10 → 16 → 26) più l'attacco dell'equipaggiamento. Lo schiva ha un breve recupero e le skill consumano mana, che si rigenera nel tempo: lo Scudo assorbe il 60% dei danni, lo Scatto rende invulnerabili, la Curazione recupera vita.

## Funzionalità

- **3 zone** collegate da portali: Bosco Smeraldo, Dune Assolate, Cripta Antica. Ognuna con sfondo Blender, palette, nemici, NPC e ondate di respawn proprie.
- **Combattimento**: combo a 3 colpi, 4 skill con mana rigenerante e cooldown (palla di fuoco, scudo, scatto, curazione), invulnerabilità dopo il danno, schiva con recupero, telegraph prima dei colpi nemici, knockback, numeri di danno e particelle.
- **Nemici élite**: più grandi e pericolosi, con aura dorata e ricompense triplicate; compaiono con le ondate e nella cripta.
- **Progressione**: XP, level up con aumento di vita/mana/attacco, 3 quest con ricompense, oro, drop di oggetti ed economia del negozio.
- **Inventario**: 8 oggetti, equipaggiamento in 4 slot, pozioni, negozio NPC, vendita a metà prezzo, drop e swap automatico dell'oggetto sostituito.
- **Morte non punitiva**: si torna in gioco con metà vita, mana pieno e i progressi intatti, perdendo solo il 10% dell'oro.
- **Salvataggio versionato** in `localStorage`, validato e normalizzato all'avvio (clamp di numeri, inventario, equipaggiamento, quest e posizione); salvataggio automatico ogni 5 secondi e su `pagehide`.
- **Mobile**: joystick virtuale con pointer capture, pulsanti touch ≥44px, DPR limitato a 2, layout a una colonna, safe-area, pausa automatica quando la pagina è nascosta.
- **Liquid glass**: layer CSS universale + rifrazione SVG solo Chromium (feature detection), EN/IT, tema chiaro/scuro, reduced motion, FPS opzionale.
- **PWA offline**: manifest con icone e service worker versionato con precache completo, inclusi gli asset Blender.

## Architettura

```
games/rpg-game/
├── index.html · css/app.css · manifest · icon.svg · icons/ · sw.js
├── assets/             sfondi delle 3 zone + sprite (WebP, generati in Blender)
├── js/
│   ├── config.js       zone, nemici, item, skill, quest, stringhe EN/IT
│   ├── i18n.js · storage.js · audio.js · glass.js
│   ├── core/
│   │   ├── entities.js     RNG deterministico, spawn, separazione, movement, clamp
│   │   ├── combat.js       combo, danni, scudo, mira, skill, dodge
│   │   └── progression.js  XP, inventario, vendita, quest, cooldown, validazione save
│   ├── input.js        tastiera + joystick touch + gamepad
│   ├── render.js       Canvas 2D con sprite Blender e fallback procedurale
│   ├── ui.js           HUD, inventario, quest, negozio, modali, toast
│   └── main.js         loop, worker-free, orchestrazione
└── test/logic-test.mjs
```

I moduli in `js/core/` sono puri e testabili in Node.

L’art è generata da `tools/blender/rpg_game_assets.py` (dalla root del portfolio):

```bash
blender -b --factory-startup --python tools/blender/rpg_game_assets.py -- all
```

## Test

```bash
node games/rpg-game/test/logic-test.mjs
```

Copre progressione, inventario, vendita, quest, combat math, scudo, mira, spawn deterministico, separazione nemici, normalizzazione save, respawn, struttura PWA e assenza di CDN.

## Note

- La vecchia versione React/TypeScript/Phaser (`rpg_game/` a root) è stata spostata qui e riscritta senza build per GitHub Pages. `games/rpg/` (l'altro RPG del portfolio) resta invariato.
- Gli sprite sono ancorati al riquadro opaco dell’immagine (calcolato a runtime), quindi il padding del render non sposta i personaggi rispetto ai piedi.
- La modalità debug (`index.html?debug=1`) espone `window.__rpg` per i playtest automatici; non è attiva nell’uso normale.
- Gli effetti sonori sono generati via WebAudio: nessun file audio da scaricare e nessun autoplay prima dell'interazione.
- Il mondo è 820×560 unità; il canvas usa un layout "contain" con DPR limitato per mantenere 60 fps su smartphone.
