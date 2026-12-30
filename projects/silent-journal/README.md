# Silent Journal 3D — Private Encrypted Journal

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

Diario privato **local-first**: le voci vengono cifrate nel browser con **AES-256-GCM** e una chiave derivata dalla passphrase con **PBKDF2-SHA256** (100.000 iterazioni, sale casuale da 16 byte, IV casuale da 12 byte per ogni cifratura). Un **caveau 3D costruito con Blender 5.3.1** e renderizzato con **Three.js locale** accompagna la sessione: libro aperto, lucchetto magico, sei cristalli delle voci, piuma e calamaio. Interfaccia **Liquid Glass** completa con Project Shell, tema chiaro/scuro, **EN/IT** e **PWA offline**. Nessun server, nessun account, nessuna richiesta di rete.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/silent-journal/
```

1. Al primo avvio leggi l’**informativa privacy** (una volta sola, salvata in `sj_privacy_ok`). Poi scegli una passphrase di almeno 8 caratteri e crea il caveau.
2. Nella scheda **Scrivi** digita titolo e testo e salva: la voce viene cifrata prima di essere scritta in IndexedDB. Scorciatoia `Ctrl/⌘ + Invio`.
3. Nella scheda **Archivio** cerca per titolo o testo, leggi una voce in una finestra dedicata, **modifica** (la voce viene ricifrata mantenendo lo stesso record) o **elimina** con conferma.
4. Nella scheda **Sicurezza** trovi stato del caveau, specifiche crittografiche, storage locale, pulsante **Blocca diario** e la possibilità di rileggere l’informativa privacy.
5. **Blocca** il caveau quando ti allontani: la chiave viene rimossa dalla memoria, i dati decifrati spariscono dal DOM e dal 3D, e serve di nuovo la passphrase per leggere o scrivere.
6. Clicca il **lucchetto**, il **libro** o un **cristallo** nel 3D per aprire il pannello corrispondente; trascina per orbitare, usa rotella/pinch, frecce, `+`/`-`, `Home` per resettare la vista.

## Crittografia e compatibilità

- `js/crypto.js` mantiene **identico** il formato di Silent Journal 0.1:
  - `localStorage["sj_meta_v1"]` = `{ "salt": base64(16 byte), "check": cifrato("silent-journal-ok") }`
  - PBKDF2-SHA256, 100.000 iterazioni, chiave AES-GCM 256 bit non estraibile, tenuta solo in memoria.
  - Ogni voce è `base64(IV 12 byte || ciphertext AES-256-GCM)`; il payload in chiaro è `JSON.stringify({ title, text })`.
  - IndexedDB `SilentJournal` versione 1, object store `entries` (`keyPath: "id"`, `autoIncrement: true`), record `{ id, encrypted, saved }`.
- Le voci create dalla versione 0.1 vengono decifrate e mostrate; modificandole restano leggibili anche alla versione precedente. Se una voce non è decifrabile viene ignorata con un avviso, senza bloccare le altre.
- La passphrase non viene mai salvata, sincronizzata o inviata; se dimenticata, le voci non sono recuperabili.

## Caveau 3D con Blender

- `blender/build_models.py` (Blender 5.3.1) costruisce proceduralmente `models/journal.glb`:
  - `Desk` (base, deck, underside, rim luminoso, `Desk_InnerGlow`, `OrbitTrack`, 6 tacche);
  - `Book` (copertine, dorso, pagine chiare, gutter, 8 righe di scrittura, segnalibro, fermaglio);
  - `VaultRig` (corpo del lucchetto, pannello in vetro, arco `Lock_Shackle`, anello e toppa della serratura, `Lock_Core`, 2 core halo, 3 anelli orbitali `LockRing_0..2`);
  - `EntryGroup` (6 cristalli `EntryCrystal_0..5` + 6 aloni `EntryHalo_0..5`);
  - `Quill` (asta, punta dorata, piuma a doppio strato, rachide), `Ink` (boccetta in vetro, liquido, tappo, alone) e 8 scintille `Spark_0..7`.
  - 70 mesh, 26 materiali (vetro, metallo, emissioni), nessuna texture esterna, GLB ~305 KB.
- Render `blender/renders/hero.png` e `icon.png`; `tools/make_icons.py` genera `assets/hero.webp`, icone PWA 192/512/maskable, apple-touch 180, OG image 1200×630 e `icon.svg` vettoriale.
- `js/renderer3d.js` (`JournalScene`) carica il GLB con Three.js locale (`vendor/`):
  - **setup**: nucleo viola, lucchetto chiuso, cristalli nascosti;
  - **locked**: nucleo e anello ambra, cristalli delle voci archiviate visibili ma attenuati, libro spento;
  - **unlocked**: nucleo e anello menta, lucchetto rialzato con arco sollevato, libro luminoso, cristalli accesi e in orbita più veloce;
  - impulso (`pulse`) su creazione/sblocco/salvataggio/modifica/eliminazione/blocco; animazioni di anelli, aloni, piuma, inchiostro e scintille; orbita drag/pinch/rotella/frecce/`Home`/zoom, click su lucchetto/libro/cristalli, `prefers-reduced-motion`, dispose e API debug `window.__SILENT__`.
- **Fallback 2D**: senza WebGL lo stage mostra `assets/hero.webp` con il caveau Canvas 2D `js/visual2d.js` (lucchetto, libro, cristalli orbitanti, alone e scintille) pilotato dallo stesso stato; tutte le funzioni del diario restano disponibili.

## Interfaccia Liquid Glass

- **Project Shell** con titolo, navigazione, preferiti, condivisione, lingua EN/IT (`data-languages="en,it"`) e tema chiaro/scuro sincronizzati.
- Palette “silent nocturne”: lavanda/viola/rosa notte con accenti menta e ambra, aurora soffice, pannelli vetro con bordo prismatico, sheen al puntatore e rifrazione SVG progressiva su Chromium desktop; stage scuro con luce radiale.
- Iconografia SVG locale (sprite in `index.html`: logo, lucchetto, chiave, piuma, libro, occhio, ricerca, salvataggio, zoom, reset…), nessuna emoji di controllo.
- **Stage 3D** con badge “Blender 3D · encrypted journal”, zoom/reset, hint e pill di stato con conteggio voci.
- **Card caveau**: stato, descrizione, form di creazione/sblocco con occhio per mostrare la passphrase, pannello “Pronto a scrivere” con Nuova voce / Blocca ora, statistiche (voci, cifratura, derivazione chiave, storage) e nota PBKDF2.
- **Pannello a schede**: Scrivi (editor con conteggio caratteri, banner modifica, salva/aggiorna, pulisci/annulla), Archivio (ricerca, card con data, estratto, leggi/modifica/elimina), Sicurezza (stato, specifiche, storage, informativa).
- **Modali accessibili** (Come funziona con scorciatoie, Lettura voce, Conferma eliminazione) con focus trap, Escape, click backdrop e ripristino focus; **informativa privacy** a schermo intero al primo avvio, riapribile da Sicurezza.
- Scorciatoie: `Ctrl/⌘ + Invio` salva, `1–3` cambiano scheda, frecce/`Home`/`+`/`-` sul canvas, `Esc` chiude le finestre.
- Responsive 320→desktop, schede su una riga con 3 colonne su mobile, target touch ≥ 42 px, nessun overflow, `prefers-reduced-motion`.

## Dati locali

- `localStorage`: `sj_meta_v1` (sale + verifica cifrata), `sj_privacy_ok` (informativa letta), `pf.lang`/`site_lang`/`pf.theme` (Project Shell).
- `IndexedDB`: database `SilentJournal`, store `entries` (`{ id, encrypted, saved }`). Nessun titolo o testo in chiaro viene salvato su disco.
- Bloccando il caveau la chiave viene azzerata, l’editor e la lista vengono svuotati; ricaricando la pagina il diario è sempre bloccato.

## PWA offline

- `manifest.webmanifest` con icone proprie, `display: standalone`, `start_url`/`scope` relativi.
- `sw.js` versionato (`silent-journal`, `0.2.0`) con `BASE` relativo, precache di 30 risorse (shell, CSS, 11 moduli JS, Three.js locale, GLB, WebP, icone, OG e shared), network-first con fallback cache e cleanup circoscritto (`silent-journal--*`, legacy `silent-journal-*`). Le voci cifrate restano in IndexedDB e funzionano offline.

## Test

```bash
# unit test Node (modello, crypto/compatibilità 0.1, i18n, struttura/GLB/PWA)
node --test projects/silent-journal/tests/*.test.mjs
node scripts/run-tests.mjs projects/silent-journal

# E2E Playwright (desktop + mobile: gate privacy, creazione, 3D, editor, archivio, lock, legacy, fallback, offline)
cd tools/quality
npx playwright test e2e/silent-journal.spec.mjs --reporter=line --trace=off
```

## Struttura

```text
projects/silent-journal/
├── index.html · manifest.webmanifest · sw.js · icon.svg · version.json
├── css/app.css
├── js/
│   ├── config.js       costanti crypto/storage, colori, dizionari EN/IT
│   ├── i18n.js         sync Project Shell, locale, applyStatic
│   ├── icons.js        helper SVG sprite
│   ├── model.js        validazione passphrase, payload voci, filtro, date, cristalli
│   ├── crypto.js       WebCrypto PBKDF2-SHA256 + AES-256-GCM (formato 0.1)
│   ├── store.js        IndexedDB SilentJournal/entries
│   ├── renderer3d.js   JournalScene Three.js, GLB, stati, camera, click
│   ├── visual2d.js     caveau Canvas 2D di fallback
│   ├── glass.js        sheen e rifrazione SVG
│   ├── ui.js           vault, editor, archivio, sicurezza, modali, gate privacy
│   └── main.js         sessione, auth, CRUD, scena, API debug
├── blender/
│   ├── build_models.py generatore GLB + render hero/icon
│   └── renders/        hero.png, icon.png
├── models/journal.glb
├── assets/hero.webp
├── icons/              icone PWA, apple-touch, og-image.png
├── tools/make_icons.py
├── vendor/             three.module.js, three-addons, LICENSE-three.txt
└── tests/              model, crypto, i18n, structure
```

## Crediti e licenza

- Caveau 3D e render generati proceduralmente con Blender 5.3.1.
- Three.js incluso localmente (licenza MIT in `vendor/LICENSE-three.txt`).
- Crittografia affidata alla Web Crypto API del browser; nessun font, script o asset remoto.
