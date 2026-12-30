# I Due Lumi — Lanterne di Vetro

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

I Due Lumi è un’avventura pixel-art narrativa a 240×160: Milo, una lanterna d’ambra, attraversa un bosco oscuro per ritrovare il fratello Tito e risvegliare un giardino di vetro. La versione 0.2.0, **Lanterne di Vetro**, conserva il gioco originale — 10 stanze, 12 memorie, 8 NPC, nemici a turni e musica procedurale — e lo ricostruisce con un diorama Blender vivo, un’interfaccia Liquid Glass, salvataggi locali e supporto EN/IT.

## Cosa c’è di nuovo

- **Diorama Blender “Il Giardino dei Due Lumi”**: Milo e Tito in vetro soffiato con nuclei luminosi, cloche di vetro, foresta in miniatura, lanterna e 12 sfere `MemoryOrb`. Modello procedurale `models3d/due-lumi.glb`, 36 frame di turntable, 4 stati (`title`, `explore`, `battle`, `finale`), 3 dettagli, ritratti HUD, hero e immagine Open Graph.
- **Titolo vivo con fallback progressivo**: Three.js + GLTFLoader locali (nessuna CDN) animano il diorama su desktop con GPU hardware; senza WebGL, con `prefers-reduced-motion`, `saveData` o su mobile si passa ai 36 frame pre-renderizzati e poi allo still. Il modello si può orbitare trascinando o con le frecce.
- **Liquid Glass “Lanterne di Vetro”**: notte blu-inchiostro, vetro fumé, riflessi ambra e corallo, tema chiaro “Alba” (`pf.theme`), Project Shell condivisa, tipografia locale Inter + Cormorant Garamond.
- **Gioco leggibile**: HUD Luce/Noxia, diario con 12 memorie, obiettivo corrente, ritratti Blender di Milo e Tito, pannello dialoghi in vetro, inventario usabile, menu pausa/impostazioni, toast, scanline e cornice CRT leggera.
- **Salvataggio locale**: autosave in `localStorage` (`pf.dueLumi.save.v1`) con stanza, posizione, vita, noxia, inventario, memorie e flag; il titolo propone **Continua** e **Nuovo viaggio**.
- **Audio**: SFX corretti, mute persistente, colonne sonore procedurali per zona; sblocco dell’AudioContext al primo gesto.
- **EN / IT**: tutta l’interfaccia, i dialoghi, gli oggetti, i nemici, le zone e la storia sono localizzati; il selettore segue la Project Shell.
- **PWA offline**: manifest, icone 192/512/maskable/apple, service worker versionato con cache di shell, GLB, still e 36 frame del turntable.
- **Accessibilità e mobile**: skip link, focus visibile, controlli reali con `aria-label`, D-pad e A/B/START in vetro sotto il canvas, tap sul dialogo per avanzare, safe-area e target ≥ 44 px.

## Comandi

| Azione | Tastiera | Touch / Gamepad |
| --- | --- | --- |
| Muoversi | Frecce o WASD | D-pad in vetro / stick |
| Conferma / interagisci / attacca | Z o Spazio | A |
| Menu / indietro | X o Shift | B |
| Pausa | Invio | START |

Durante un dialogo, un tocco o click sul pannello avanza il testo. Nel menu: `Esc` o `X` per chiudere, `Tab` per spostarsi tra i controlli.

## Struttura

```text
projects/due-lumi/
├─ blender/build_due_lumi.py    # scena procedurale Blender 5.3 → GLB, still, 36 frame
├─ models3d/due-lumi.glb        # diorama esportato (~1 MB)
├─ assets/blender/              # hero, og, stati, dettagli, ritratti, turntable/
├─ js/                          # motore 2D, mondo, battaglie, dialoghi, storia, UI, save, stage, viewer
├─ vendor/                      # three.module.js, GLTFLoader, BufferGeometryUtils (MIT)
├─ fonts/                       # Inter, Cormorant Garamond (OFL)
├─ icons/ · icon.svg            # icone PWA e Open Graph
├─ index.html · style.css       # app Liquid Glass
├─ sw.js · manifest.webmanifest # PWA offline versionata
├─ legacy-due-lumi.html         # vecchio ingresso, ora pagina vetro locale
└─ tests/                       # test Node (logica, monde, i18n, struttura, asset)
```

### Rigenerare il diorama

Serve Blender 5.3 e `cwebp` per la conversione WebP:

```bash
blender -b -P projects/due-lumi/blender/build_due_lumi.py            # tutto
blender -b -P projects/due-lumi/blender/build_due_lumi.py -- --quick # anteprima veloce
blender -b -P projects/due-lumi/blender/build_due_lumi.py -- --only states
blender -b -P projects/due-lumi/blender/build_due_lumi.py -- --og-only
```

Il modello espone nodi e materiali nominati (`DueLumiRoot`, `MiloSpirit`, `TitoSpirit`, `MiloCore`, `TitoCore`, `MemoryOrb_0…11`, `Firefly_0…11`, `LanternHalo`, `ForestFloor`, `DioramaBase`, `Plaque`) usati da `js/viewer3d.js` per animazioni e stati di luce.

### Test

```bash
node --test projects/due-lumi/tests/*.test.mjs
cd tools/quality && npx playwright test due-lumi.spec.mjs
npm run versions:check
```

## Note tecniche

- Il canvas di gioco resta 240×160 con `image-rendering: pixelated`; il testo ad alta risoluzione vive su un secondo canvas (`#tx`) scalato sul DPR.
- Il loop usa un passo fisso a 60 Hz con accumulatore, così velocità e animazioni restano identiche a 60/120 Hz.
- Le battaglie sono ribilanciate (18+2×memorie PV nemici, danno 2–4, cura +5 alla vittoria) per rendere l’avventura completabile senza rendere i combattimenti banali.
- I salvataggi sono normalizzati e limitati (posizione, vita, flag, inventario, memorie): dati corrotti o versioni incompatibili vengono scartati.
- Licenze: Three.js MIT (`vendor/LICENSE-three.txt`), Inter e Cormorant Garamond SIL OFL (`fonts/OFL-*.txt`).
