# Audit — Cena della Ditta 2026 (v2.2.0 → 3.0.0)

Data: 2026-12-19. Base: `origin/main` @ `f02c714b` (CDD 2.2.0).

## Cos'è

Hub PWA di minigiochi a tema cena aziendale natalizia ("Red Curtain Edition"):
cinque minigiochi su Canvas 2D (runner, lancio piatti, riffa, outfit, DJ ritmico),
teatro 3D Three.js dietro l'hub (GLB generato in Blender), sprite WebP renderizzati
in Blender, audio sintetizzato WebAudio, salvataggio `localStorage` (`cdd.save.v2`),
sfida giornaliera, card PNG condivisibili, IT/EN, service worker versionato.

## Architettura attuale

| Modulo | Ruolo |
| --- | --- |
| `app.js` | router hub ↔ gioco, game loop `requestAnimationFrame`, input globale, pausa |
| `state.js` | elenco `GAMES`, soglie medaglie, salvataggio, sfida della serata, rango |
| `ui.js` | dizionario IT/EN, hub DOM, HUD, pannelli (risultati, info, pagella, outfit) |
| `render.js` / `effects.js` | helper Canvas 2D e particelle/shake/flash |
| `audio.js` | sintetizzatore WebAudio: SFX, tre loop musicali, clock del beat |
| `stage3d.js` | teatro 3D (GLB) con fallback 2D automatico |
| `share.js` | card PNG 1080×1350 |
| `games/*.js` | un modulo per minigioco con contratto `start/update/draw/key/action/pointer*/destroy` |

Il contratto dei minigiochi è pulito e già indipendente dall'hub.

## Problemi trovati

### Bug

1. **Fine partita con `setTimeout`** (tutti e cinque i giochi): il risultato arriva
   dopo 0,5–1 s di tempo reale anche se nel frattempo il giocatore ha messo in
   pausa → il pannello risultati si sovrappone alla pausa e l'audio resta sospeso.
2. **Elenco giochi duplicato in 6 punti** (`index.html` statico, `FACTORY` e
   `MUSIC_FOR_GAME` in `app.js`, `defaults()` in `state.js`, `showControls` e
   contatori `/5` in `ui.js`): aggiungere un gioco richiede modifiche sparse e
   facili da dimenticare.
3. `🏅 n/5`, `perfects/8` e simili sono numeri fissi nel codice.

### UX

- Nessun tutorial: le istruzioni stanno in una riga di testo che sparisce dopo
  3 s; su telefono si scopre il comando giocando.
- Audio solo on/off: nessun volume separato per musica ed effetti, niente
  vibrazione, nessun interruttore "riduci movimento" oltre alla preferenza di
  sistema.
- Con cinque giochi la rigiocabilità è limitata; la sfida della serata chiede
  sempre gli stessi cinque.
- Telefono orizzontale: l'hub scorre molto (titolo enorme) e i controlli del
  runner coprono il fondo della pista.

### Mobile

- Portrait 375×812: hub leggibile, controlli da 44 px, ok.
- Landscape 844×390: titolo e banner occupano tutto lo schermo (le schede iniziano sotto la piega) e nel runner i pulsanti ◀ SALTA ▶ coprono il personaggio.

## Scelta architetturale

**Niente riscrittura completa.** Il contratto dei minigiochi, l'accessibilità dei
dialoghi, la sfida giornaliera, la condivisione e la cache offline funzionano e
sono coperti da test (12 e2e × 2 progetti, 9 unit). Riscrivere li butterebbe via
senza sbloccare nulla.

Si fa invece un **refactor guidato da un registro**:

- `games/registry.js` diventa l'unica sorgente dei minigiochi (id, titolo, soglie,
  controlli, musica, factory, istruzioni). Hub, HUD, controlli, pagella, salvataggi
  e service worker leggono da lì.
- `api.finish(result, delay)` sostituisce i `setTimeout`: il ritardo scorre nel
  game loop e si ferma in pausa.
- Nuovi servizi piccoli: `settings.js` (volumi, vibrazione, movimento ridotto),
  `haptics` dentro `settings.js`, tutorial "Come si gioca" alla prima partita.

## Piano 3.0.0

1. Registro + correzione del bug di fine partita (verde con 5 giochi).
2. Nuovi asset Blender (`tools/blender/cdd_extras.py`): sfondi e sprite per i
   nuovi giochi, senza toccare quelli esistenti.
3. Quattro nuovi minigiochi originali: **BRINDISI** (versa lo spumante fino alla
   riga), **SCAMBIO DI REGALI** (memory), **FOTO DI GRUPPO** (riflessi: scatta
   quando tutti sorridono), **TORTELLI AL VOLO** (prendi e impila con il vassoio).
4. UX: tutorial per gioco, impostazioni audio/vibrazione/movimento, sfida della
   serata = "5 giochi diversi oggi", hub a griglia densa, layout landscape.
