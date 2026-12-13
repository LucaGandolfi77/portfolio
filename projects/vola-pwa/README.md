# Vola! 3D

Un uccellino low-poly da guidare attraverso una valle: infila gli anelli, cavalca le termiche, sfiora il suolo senza toccarlo. Si gioca col **dito**, con la **tastiera** o con le **braccia** davanti alla videocamera frontale. PWA installabile e giocabile offline.

## Come si gioca

- **Dito**: trascina, su/giù = quota, di lato = gira; tieni premuto PICCHIATA per scendere veloce.
- **Tastiera**: frecce o WASD, Spazio = picchiata, Esc = pausa.
- **Braccia** (videocamera): braccia alzate/abbassate = quota, inclinazione = virata, mani vicine = picchiata. Il video resta sul dispositivo.

## Sviluppo

```bash
node --test projects/vola-pwa/test/*.test.mjs      # logica, salvataggi, controlli, audio, contratto PWA
node projects/vola-pwa/scripts/check-models.mjs   # budget dei .glb
bash projects/vola-pwa/blender/build_all.sh       # rigenera i modelli (serve Blender)
blender -b -P projects/vola-pwa/blender/make_icons.py   # rigenera icone e immagine hero
```

- `js/core/`: logica pura (volo, percorso, termiche, punteggio, trofei, salvataggio, controlli).
- `js/world.js`, `js/models.js`, `js/fx.js`: scena three.js; `js/audio.js`, `js/input.js`, `js/pose.js`, `js/ui.js`, `js/main.js`.
- `blender/`: script `bpy` per modelli e icone; `models/`: `.glb` generati; `docs/AUDIT.md`: stato di partenza della 0.1.0.
- `?debug=1` espone `window.__vola`; `?glb=0` forza le forme procedurali; `?nohide=1` non mette in pausa quando la scheda è nascosta.

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-13

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->
