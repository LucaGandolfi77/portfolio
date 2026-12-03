# 🔥 Arena Royale 2+ — Twin Stick Royale

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Twin-stick 3D battle royale: mappa enorme (260×260), **12 armi** e munizioni
da raccogliere, **9 bot** con munizioni limitate e la **tempesta** che si
restringe. PWA per **iPhone/Android**, funziona su **PC**.

> Rispetto all'originale: **AR2+** aggiunge un sacco di "juice" — risoluzione
> adattiva, screen shake, numeri danno, tracer, rinculo, poof di morte,
> confetti, kill streak, statistiche localStorage, pausa, suoni on/off,
> **KONAMI code = MODALITÀ LEGGENDA**, freccia tempesta e altro.

## 🎮 Controlli

| Dispositivo | Movimento | Mira / sparo | Cambio arma |
|---|---|---|---|
| 📱 iPhone/Android | joystick **sinistro** | joystick **destro** (tieni per sparare) | tasto **PUGNI/ARMA** |
| 🖥️ PC | WASD / frecce | **mouse** + click | **Q** |

Si gioca in **orizzontale** su mobile (avviso di rotazione incluso).

## 🕹️ Novità AR2+

- **Risoluzione adattiva**: se gli FPS calano sotto 40, il rendering scala
  automaticamente (ottimizzazione iPhone).
- **Juice**: screen shake, muzzle flash, proiettili-tracer, rinculo,
  numeri di danno fluttuanti (crit gialli), poof di morte, esplosioni.
- **Kill streak**: "⚡ DOPPIO!", "🔥 RAGE!", "👑 GODLIKE!".
- **Statistiche** (localStorage): partite, vittorie, eliminazioni, miglior
  piazzamento, streak max, precisione di tiro.
- **Pausa** (⏸ / Esc / P) + pausa automatica quando la tab è nascosta.
- **Suoni on/off** (persistito) + **haptics** (Android).
- **KONAMI code** (↑↑↓↓←→←→BA) → **👑 MODALITÀ LEGGENDA**: danno ×3 per 20s
  con aura dorata. Digitare **"gg"** → confetti. 🎉
- **Confetti + slow-mo** alla vittoria.
- **Freccia tempesta** quando sei fuori zona + **vignetta** HP basso.
- **Three.js locale** (niente CDN): primo caricamento più veloce e offline
  totale con il service worker.

## 📁 File

```
games/arena-royale-2/
├── index.html        # shell: canvas, HUD, overlay, controlli
├── style.css         # design system arcade, glassmorphism, safe-area
├── js/main.js        # bootstrap, loop e reset partita
├── js/config.js      # costanti, 12 armi, loot tables
├── js/state.js       # stato runtime condiviso
├── js/store.js       # statistiche/impostazioni validate
├── js/i18n.js        # EN/IT
├── js/audio.js       # WebAudio + haptics
├── js/dispose.js     # cleanup GPU (no leak tra partite)
├── js/effects.js     # particelle, confetti, kill feed, feedback
├── js/world.js       # scena, foresta, ostacoli, loot, tempesta visual
├── js/entities.js    # player, bot, movimento e raccolta
├── js/combat.js      # armi, proiettili, danno, esiti partita
├── js/storm.js       # fasi tempesta e danno
├── js/input.js       # joystick, mouse, tastiera, KONAMI
├── js/ui.js          # HUD, minimap, overlay
├── js/vendor/three.module.js  # Three.js locale
├── manifest.json     # PWA (landscape)
├── sw.js             # offline (app shell + three locale)
└── icons/            # icone 192/512 + apple-touch-icon
```

## ✨ Novità 2.3
- Architettura modulare: 14 moduli ES con responsabilità separate.
- Kill feed, indicatore direzionale del danno, pallini munizioni,
  anello countdown tempesta, indicatore FPS/DPR.
- Statistiche corrette (le eliminazioni non vengono più contate due volte
  in caso di vittoria) e cleanup completo della memoria GPU tra partite.
- Confetti dt-based e canvas DPR-aware, interfaccia EN/IT, accessibilità.

## ▶️ Esecuzione

```sh
python3 -m http.server 8080    # poi http://localhost:8080
```

Su iPhone serve HTTPS (GitHub Pages) → "Aggiungi a Home" per la PWA offline.
