# Seconds Distance — Time Between Moments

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

Calcolatore **local-first** della distanza tra due momenti in **vetro liquido**: countdown live o intervallo tra due date, risultato in secondi/minuti/ore/giorni/settimane, ripartizione completa, anni planetari e unità curiose. Tutto resta nel browser: nessun account, nessun tracciamento, nessun CDN. PWA offline con interfaccia **EN/IT**.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/seconds-distance/
```

1. La Project Shell in alto gestisce tema (Auto/Scuro/Chiaro) e lingua (English/Italiano).
2. All’avvio è attivo **Live from now**: il campo Start mostra “Now” e il risultato scorre verso il target (di default +3 giorni). Il pulsante Live spegne/riaccende la modalità.
3. In modalità intervallo puoi modificare Start ed End, usare i preset di inizio (`− 1 ora` … `− 10 anni`) e di fine (`+ 10 s` … `+ 1 settimana`, `New Year`) oppure invertire i due momenti con il pulsante swap.
4. Il selettore unità cambia il risultato principale; “In full”, “Around the Sun” e “Made of” mostrano la stessa distanza in altre forme.

## Funzionalità

- **Due momenti**: input `datetime-local` con swap, preset di inizio con aritmetica di calendario reale e preset di fine fino al prossimo Capodanno; in Live il campo Start è in sola lettura e si aggiorna.
- **Risultato live**: aggiornamento ogni secondo allineato al clock, pausa automatica quando la scheda è nascosta e resync al ritorno; stato leggibile (`countdown`, `time between`, `target passed`, `in the past`).
- **Unità**: secondi, minuti, ore, giorni e settimane con singolare/plurale corretto e formattazione locale senza notazione scientifica.
- **In full**: ripartizione in anni, mesi, giorni, ore, minuti e secondi (medie gregoriane, nota “≈ calendar split”) con barre proporzionali aggiornate in live.
- **Around the Sun**: anni trascorsi su Mercurio, Venere, Terra, Marte, Giove, Saturno, Urano, Nettuno e Plutone, con nota su Marte e Plutone.
- **Made of**: albe/tramonti, lune piene, battiti del cuore, respiri e luce percorsa in km.
- **Persistenza**: unità, modalità e date/target sono salvati in `localStorage` (`pf.seconds-distance.state`) e validati al caricamento.
- **Liquid Glass**: Project Shell condivisa, temi Midnight/Opal, aurora, pannelli con bordo prismatico, orbita SVG decorativa, sheen e rifrazione progressiva su Chromium desktop; iconografia SVG locale.
- **Accessibilità e mobile**: skip link, un solo `h1`, label esplicite, `aria-pressed` su Live e unità, target ≥ 44 px, input 16 px su mobile, `user-select` attivo, safe-area, `prefers-reduced-motion`.
- **PWA offline**: manifest standalone con icone proprie 192/512/maskable e apple-touch, OG 1200×630; service worker network-first con precache completo.

## Struttura

```text
projects/seconds-distance/
├── index.html              # shell semantica, sprite SVG, Project Shell
├── css/app.css             # Liquid Glass: aurora, orbita, unità, righe
├── js/
│   ├── app.js              # controller DOM, live tick, persistenza, shell sync
│   ├── time-logic.js       # logica pura (preset, unità, breakdown, stato)
│   ├── i18n.js             # dizionari EN/IT + locale + sync shell
│   └── glass.js            # sheen e rifrazione SVG progressiva
├── icons/                  # PNG 192/512/maskable/apple/OG
├── tools/make_icons.py     # genera icone, OG e icon.svg (Pillow)
├── sw.js                   # service worker versionato network-first
├── manifest.webmanifest
├── tests/                  # test Node (logica, i18n, struttura)
└── version.json
```

## Dati e privacy

Lo stato è salvato solo in `localStorage` sotto `pf.seconds-distance.state`; tema e lingua sono condivisi con la Project Shell (`pf.theme`, `pf.lang`). Non ci sono richieste di rete, font esterni o analytics.

## Sviluppo e verifica

```bash
# test Node del progetto
node --test projects/seconds-distance/tests/*.test.mjs

# rifare le icone (richiede Pillow)
python3 projects/seconds-distance/tools/make_icons.py

# test end-to-end (desktop + mobile)
npm --prefix tools/quality test -- e2e/seconds-distance.spec.mjs
```

Le icone e l’immagine Open Graph sono generate da `tools/make_icons.py` con un orbe/orbita in vetro ciano→viola→oro; non serve Blender per questa app.
