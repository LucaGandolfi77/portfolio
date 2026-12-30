# IQOS Timer — Mindful Timing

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

Timer a slot **local-first** in **vetro liquido**: countdown al prossimo slot, registrazione rapida degli utilizzi, storico giornaliero modificabile, grafico degli ultimi 7 giorni, notifiche, suono e backup JSON. Tutto resta nel browser: nessun account, nessun tracciamento, nessun CDN. PWA offline con interfaccia **EN/IT**.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/iqos-timer/
```

1. La Project Shell in alto gestisce tema (Auto/Scuro/Chiaro) e lingua (English/Italiano).
2. L’anello mostra il prossimo slot e il countdown; il pulsante **I smoked now / Ho fumato ora** (o la barra spaziatrice) registra una sessione.
3. Le impostazioni permettono di cambiare inizio, fine, numero di slot (1–60), tolleranza (0–60 min), suono e notifiche, oltre a esportare/importare un backup.
4. I vecchi dati `iqos_v2` / `iqosHistory` vengono migrati automaticamente al primo avvio.

## Funzionalità

- **Slot e tolleranza**: griglia giornaliera calcolata da inizio/fine (anche oltre la mezzanotte), stati `fatto / attuale / saltato / in arrivo`, scelta dello slot più vicino non ancora usato e protezione dai doppi utilizzi; se tutti gli slot sono già registrati l’app avvisa invece di duplicare.
- **Countdown ring**: progressione dal precedente al prossimo slot, stati “in attesa / ci siamo quasi / slot in corso”, confetti e vibrazione opzionali, suono con `AudioContext` unico.
- **Storico di oggi**: registrazioni con orario e badge `ok / anticipo / in ritardo`; modifica dell’ora effettiva, eliminazione, cancellazione giornaliera con conferma e **Undo** per ogni azione distruttiva.
- **Statistiche**: conteggi di oggi/rimaste/slot corrente e grafico a barre degli ultimi 7 giorni con media.
- **Notifiche**: permesso richiesto solo al salvataggio, dedupe persistente per slot, messaggi chiari se negate o non supportate; icona PWA locale.
- **Backup**: export `iqos-timer-backup-YYYY-MM-DD.json`, import validato e sanificato (date, orari, stati, limiti), nessuna esecuzione di markup.
- **Liquid Glass**: Project Shell condivisa, temi Midnight/Opal, sfondo aurora, pannelli con bordo prismatico, sheen e rifrazione SVG progressiva su Chromium desktop; iconografia SVG locale, nessun font remoto.
- **Accessibilità e mobile**: skip link, un solo `h1`, `aria-label` su slot/azioni, modali con focus trap, Esc e ripristino focus, toast `aria-live`, target ≥ 44 px, input 16 px su mobile, safe-area, `prefers-reduced-motion`.
- **PWA offline**: manifest standalone con icone PNG 192/512/maskable e apple-touch; service worker network-first con precache di shell, CSS, moduli, shared, icone e OG.

## Struttura

```text
projects/iqos-timer/
├── index.html              # shell semantica, sprite SVG, Project Shell
├── css/app.css             # Liquid Glass: aurora, vetro, ring, slot, modali
├── js/
│   ├── app.js              # controller DOM, storage, notifiche, modali
│   ├── timer-logic.js      # logica pura (slot, timeline, backup) testabile
│   ├── i18n.js             # dizionari EN/IT + sync Project Shell
│   └── glass.js            # sheen e rifrazione SVG progressiva
├── icons/                  # PNG 192/512/maskable/apple/OG
├── tools/make_icons.py     # genera icone, OG e icon.svg (Pillow)
├── sw.js                   # service worker versionato network-first
├── manifest.webmanifest
├── tests/                  # test Node (logica, i18n, struttura)
└── version.json
```

## Dati e privacy

Lo stato (impostazioni, registrazioni, ultimo slot notificato) è salvato solo in `localStorage` sotto `pf.iqos.state`. Non ci sono richieste di rete, font esterni o analytics. Il tema e la lingua sono condivisi con la Project Shell (`pf.theme`, `pf.lang`). Se lo storage non è disponibile l’app funziona in memoria e avvisa l’utente.

## Sviluppo e verifica

```bash
# test Node del progetto
node --test projects/iqos-timer/tests/*.test.mjs

# rifare le icone (richiede Pillow)
python3 projects/iqos-timer/tools/make_icons.py

# test end-to-end (desktop + mobile)
npm --prefix tools/quality test -- e2e/iqos-timer.spec.mjs
```

Le icone e l’immagine Open Graph sono generate da `tools/make_icons.py` con un anello in vetro ciano→viola→oro; non serve Blender per questa app.
