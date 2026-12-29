# GBA Arcade — Liquid Glass

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

GBA Arcade è un emulatore Game Boy Advance nel browser con interfaccia
**liquid glass** (Midnight Glass e Opal Glass). Supporta giochi inclusi e ROM
caricate dall'utente, turbo, shader CRT/upscaler, save state, touch gamepad e
PWA installabile.

## Funzionalità

- **Interfaccia liquid glass**: sfondo liquido animato (blob cyan/violet/pink
  e grana), pannelli in vetro con blur, saturazione, bordi speculari, sheen che
  segue il puntatore e rifrazione SVG progressiva su Chromium (fallback pulito
  su Safari/Firefox e con `prefers-reduced-motion`).
- **Due temi**: **Midnight Glass** (scuro) e **Opal Glass** (chiaro), con
  toggle rapido nell'header e controllo in Impostazioni → Graphics; preferenza
  salvata in `gba-arcade.settings.v1`. Aggiunto anche il toggle **Liquid
  motion** per disattivare animazioni/rifrazione.
- **Home e libreria**: hero in vetro con illustrazione CSS del handheld, card
  dei giochi in vetro con artwork a gradiente, upload ROM trascinabile,
  contatore libreria e note su privacy/archiviazione.
- **In gioco**: topbar flottante in vetro (back, home, titolo, turbo, salvataggi,
  pausa, fullscreen, menu), turbo FAB, FPS badge, auto-hide, dialoghi e toast in
  vetro; il canvas GBA conserva aspect ratio, fit contain/fill/cover, shader e
  overlay scanline/CRT/vignette.
- **Impostazioni**: sheet in vetro con tab Play/Graphics/Saves/Controls/About,
  gruppi inset, switch, segmented control, slider, selettori, slot di salvataggio
  e storage bar. Tutti i setting esistenti restano compatibili.
- **Touch gamepad**: pulsanti EJS e d-pad in vetro traslucido con feedback
  premuto, dimensioni, opacità, layout mancino e turbo su pad.
- **Emulatore**: EmulatorJS 4.2.3 + core mGBA da CDN; ROM e save state restano
  nel browser (IndexedDB `gba-arcade`), upload massimo 128 MB, formati `.gba`,
  `.agb`, `.zip`, `.7z`, `.rar`.
- **PWA**: service worker versionato con precache di shell, CSS/JS e icone locali in stile Liquid Glass; fallback offline per la navigazione, cleanup cache limitato all'app e richieste CDN lasciate alla rete. Manifest completo (`lang`, `categories`, icone 192/512/maskable/SVG/apple-touch).

## Struttura

```text
projects/gba-emulator/
├─ index.html            # markup accessibile + loader PWA
├─ css/app.css           # design system liquid glass e schermate
├─ js/glass.js           # sheen, rifrazione SVG e refresh tema/motion
├─ js/app.js             # emulatore, libreria, salvataggi e impostazioni
├─ icons/                # icona SVG, PNG 192/512/maskable e apple-touch
├─ test/pwa.test.mjs     # test unitari su HTML, manifest, service worker e CSS
├─ sw.js                 # service worker versionato
├─ manifest.webmanifest
├─ README.md
├─ CHANGELOG.md
└─ version.json
```

## Sviluppo

```bash
# dalla root del portfolio
python3 -m http.server 8080
# apri http://localhost:8080/projects/gba-emulator/

node --test projects/gba-emulator/test/pwa.test.mjs
npm --prefix tools/quality test -- e2e/gba-emulator.spec.mjs
node scripts/audit-pages.mjs
node scripts/audit-projects.mjs --baseline=tools/quality/audit-baseline.json
npm run versions:check
```

## Note

- Il core EmulatorJS viene scaricato dalla CDN al primo avvio di un gioco; la
  shell dell'app (HTML, CSS, JS, icone) è in cache offline.
- Le ROM caricate e i salvataggi restano solo sul dispositivo.
