# Soundscape Studio 3D — Ambient Atelier

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-30

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Atelier ambientale **local-first**: sei layer sonori generati dal vivo con la **Web Audio API** (nessun file audio, nessuna rete), un **diorama 3D costruito con Blender 5.3.1** e renderizzato con **Three.js locale**, mixer multilivello, timer Pomodoro, mix salvabili e interfaccia **Liquid Glass** completa con Project Shell, tema chiaro/scuro, **IT/EN** e **PWA offline**.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/soundscape-studio/
```

1. All’avvio il **Giardino di vetro** carica tutti e sei i layer in equilibrio; premi **Riproduci mix** (o `Spazio`) per attivare l’audio procedurale.
2. Nel **Banco mixer** attiva/disattiva i layer (Pioggia, Foresta, Mare, Fuoco, Notte, Ruscello) e regolane il volume: ogni layer acceso accende la sua zona nel diorama 3D.
3. Scegli un’**atmosfera curata** (8 preset) o regola **Master & tono** (volume, bassi, treble, pan stereo) e osserva la sfera sonora e le zone reagire.
4. Salva il tuo mix con un nome (fino a 12), riprendilo o eliminalo con conferma; tutto resta nel browser.
5. Avvia il **timer Pomodoro** (5/15/25/50 min) con anello di progresso, pausa/riprendi e chime di fine sessione.
6. Clicca direttamente una zona del diorama per attivarne/disattivarne il layer; trascina per orbitare, usa rotella/pinch o i pulsanti per lo zoom, `Home` per resettare la vista.

## Layer e preset

- **6 layer** (`js/config.js`): `rain`, `forest`, `ocean`, `fire`, `night`, `stream`, ciascuno con zona GLB, icona SVG, colore e descrizione bilingue.
- **8 preset curati**: Giardino di vetro (tutti i layer bilanciati), Pioggia calma, Foresta al mattino, Onde del mare, Bivacco, Notte stellata, Ruscello nel bosco, Temporale.
- **Mix personalizzati**: snapshot di layer, volumi, master, bassi, treble e pan; salvati in `pf.soundscape.state` (max 12).

## Audio procedurale (`js/mixer.js`)

- Catena: grafi dei layer → bus → lowshelf (bassi, ±12 dB) → highshelf (acuti, ±12 dB) → StereoPanner → master → AnalyserNode → uscita.
- `AudioContext` creato in modo lazy al primo gesto utente; se l’audio non è disponibile l’interfaccia e il giardino visivo continuano a funzionare con energia sintetica.
- Sintesi per layer:
  - **Pioggia**: rumore bianco filtrato + rumore brown di fondo + gocce risonanti casuali;
  - **Foresta**: rumore rosa con LFO di vento + fruscio + cinguettii programmati;
  - **Mare**: rumore brown con LFO lento su guadagno e filtro + schiuma;
  - **Fuoco**: rumore brown caldo + crepitii a burst filtrati + pop occasionali;
  - **Notte**: vento basso + grilli pulsati in brevi sequenze;
  - **Ruscello**: rumore bianco in doppio bandpass + bolle e scintillii.
- Effetti one-shot instradati sul guadagno del layer (rispettano volume, mute e pan); stop/pausa con rampe fluide; chime di fine timer a tre note.

## Diorama 3D con Blender

- `blender/build_models.py` (Blender 5.3.1) costruisce proceduralmente `models/soundscape.glb`:
  - isola flottante (`Island_Top`, `Island_Mid`, `Island_Keel`, `Island_Moss`, `Island_GlassRim`) con muschio e macchie;
  - `ZoneRain` (nuvola, 18 gocce, pozzanghera e 2 increspature), `ZoneForest` (2 pini, albero rotondo, cespugli), `ZoneOcean` (vasca, 3 onde, scogli, barca a vela), `ZoneFire` (7 pietre, 3 tronchi, fiamma esterna/interna, bagliore, 3 sbuffi di fumo), `ZoneNight` (luna, alone, 10 stelle, 14 lucciole), `ZoneStream` (nastro d’acqua, 4 pietre, schiuma);
  - `OrbRig` con `Orb_Glass`, `Orb_Core`, `Orb_Base` e 3 anelli orbitali `Orb_Ring_0..2`.
  - 102 mesh, 28 materiali (emissivi/vetro/acqua), nessuna texture esterna, GLB ~300 KB.
- Render `blender/renders/hero.png` e `icon.png`; `tools/make_icons.py` genera `assets/hero.webp`, icone PWA 192/512/maskable, apple-touch 180, OG image 1200×630 e `icon.svg` vettoriale.
- `js/renderer3d.js` (`DioramaScene`) carica il GLB con Three.js locale (`vendor/`):
  - mostra/nasconde le zone in base ai layer attivi e anima gocce, nuvola, onde, barca, pini, fiamme, fumo, lucciole, stelle, luna, schiuma e ruscello con intensità legata al volume;
  - `OrbRig` pulsa e ruota gli anelli in base all’energia audio (o sintetica), segue il pan stereo e reagisce a tema/riduzione movimento;
  - orbita drag/pinch/rotella/frecce/Home/`+`/`-`, zoom e reset, click sulle zone per togglare il layer, raycast, resize, dispose e `prefers-reduced-motion`.
- **Fallback 2D**: senza WebGL lo stage mostra `assets/hero.webp` con il visualizzatore Canvas 2D `js/visual2d.js` (onde, gocce, lucciole, braci, ruscello e sfera pulsante) pilotato dagli stessi layer e livelli; audio, mixer, timer e mix salvati restano completi.

## Interfaccia Liquid Glass

- **Project Shell** con titolo, navigazione, preferiti, condivisione, lingua EN/IT (`data-languages="en,it"`) e tema chiaro/scuro sincronizzati.
- Palette “glass conservatory”: smeraldo/teal/ambra, aurora soffice, pannelli vetro con bordo prismatico, sheen al puntatore, rifrazione SVG progressiva su Chromium desktop, stage scuro emerald con luce radiale.
- Iconografia SVG locale (sprite in `index.html`: logo, 6 layer, controlli, timer, preferiti, salvataggi, zoom, reset, tutorial).
- **Stage 3D** con badge “Blender 3D · 6 ambient layers”, zoom/reset, hint.
- **Transport** con Play/Pausa, Stop, Salva mix e hint del mixer.
- **Mixer board** a 6 card con switch, slider volume, percentuale e barre animate; **Master & tono** con volume, bassi, acuti, pan e meter di uscita; **timer Pomodoro** con anello e durate; **Atmosfere** con 8 preset; **I miei mix** con carica/elimina.
- **Modali accessibili** (Come funziona, Salva mix con validazione nome, Conferma eliminazione) con focus trap, Escape, click backdrop e ripristino focus; toast.
- Scorciatoie: `Spazio` play/pausa, `S` stop, `T` start/pausa timer, `Home` reset vista, frecce orbita sul canvas.
- Responsive 320→desktop, target touch ≥ 44 px, nessun overflow, `prefers-reduced-motion`.

## Dati locali

- Chiave `pf.soundscape.state` (versione 1): `{ version, settings: { master, bass, treble, pan, timerMinutes, layers }, mixes: [...] }`.
- Normalizzazione tollerante: volumi 0..1, EQ ±12 dB, pan −1..1, durate timer 5/15/25/50, layer validati, mix con id univoci, nomi ripuliti (max 40 caratteri), limite 12 mix.
- Migrazione tollerante da stati legacy/parziali; lingua da `pf.lang`/`site_lang`/`pf.soundscape.lang` con fallback a `navigator.language`.

## PWA offline

- `manifest.webmanifest` con icone proprie, `display: standalone`, `start_url`/`scope` relativi.
- `sw.js` versionato (`soundscape-studio`, `0.2.0`) con `BASE` relativo, precache di shell, CSS, 11 moduli JS, Three.js locale, GLB, WebP, icone, OG e shared; strategia network-first con fallback cache e cleanup circoscritto (`soundscape-studio-*`, legacy `soundscape-studio-v1`).

## Test

```bash
# unit test Node (config, modello, timer, storage, i18n, struttura/GLB/PWA)
node --test projects/soundscape-studio/tests/*.test.mjs
node scripts/run-tests.mjs projects/soundscape-studio

# E2E Playwright (desktop + mobile: 3D, mixer, preset, timer, persistenza, fallback, offline)
cd tools/quality
npx playwright test e2e/soundscape-studio.spec.mjs --reporter=line --trace=off
```

## Struttura

```text
projects/soundscape-studio/
├── index.html · manifest.webmanifest · sw.js · icon.svg · version.json
├── css/app.css
├── js/
│   ├── config.js       6 layer, 8 preset, durate timer, dizionari EN/IT
│   ├── i18n.js         sync Project Shell, locale, applyStatic
│   ├── icons.js        helper SVG sprite
│   ├── model.js        logica pura: mix, preset, timer, energia sintetica
│   ├── storage.js      pf.soundscape.state, normalizzazione, mix salvati
│   ├── mixer.js        motore Web Audio procedurale a 6 layer + analyser
│   ├── renderer3d.js   DioramaScene Three.js, GLB, animazioni, camera, click zone
│   ├── visual2d.js     visualizzatore Canvas 2D di fallback
│   ├── glass.js        sheen e rifrazione SVG
│   ├── ui.js           card mixer, preset, mix, timer, modali, toast
│   └── main.js         orchestrazione, loop, audio, scena, API debug
├── blender/
│   ├── build_models.py generatore GLB + render hero/icon
│   └── renders/        hero.png, icon.png
├── models/soundscape.glb
├── assets/hero.webp
├── icons/              icone PWA, apple-touch, og-image.png
├── tools/make_icons.py
├── vendor/             three.module.js, three-addons, LICENSE-three.txt
└── tests/              model, storage, i18n, structure
```

## Crediti e licenza

- Diorama 3D e render generati proceduralmente con Blender 5.3.1.
- Three.js incluso localmente (licenza MIT in `vendor/LICENSE-three.txt`).
- Suono interamente sintetizzato con la Web Audio API del browser; nessun font, file audio o asset remoto.
