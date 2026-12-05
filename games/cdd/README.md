# Cena della Ditta 2026

<!-- versioning:start -->
**Versione:** `1.1.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`1.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Minigiochi

1. **NON SALTARE SUI TAVOLI** — runner a 3 corsie: schiva i tavoli, salta solo gli ostacoli bassi. Se salti su un tavolo, la cena è finita.
2. **USA & GETTA** — lancia i piatti di carta verso i bersagli della trattoria.
3. **RIFFA** — ferma i tre rulli e prova a fare tris.
4. **MIGLIOR OUTFIT** — otto situazioni, tre look, una giuria spietata.
5. **DJ SET** — finale a ritmo, sbloccato dopo gli altri quattro.

## Asset

Gli asset sono generati da `tools/blender/cdd_assets.py` con Blender 5.3 e salvati in `assets/generated/` (sfondi WebP, personaggi e oggetti trasparenti, icone PWA). Il gioco non richiede Blender a runtime.

## Sviluppo

```bash
# servire il repository dalla root
node tools/quality/serve.mjs
# aprire http://127.0.0.1:4173/games/cdd/
```

Test e2e: `tools/quality/e2e/cdd.spec.mjs`.
