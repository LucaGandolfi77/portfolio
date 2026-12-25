# 🌳 Ombra di Fidenza

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-21

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Alberi e calore estivo a Fidenza, solo con dati pubblici. La pagina mostra:

- la temperatura del suolo a mezzogiorno d'estate, da 13 passaggi Landsat (2023–2025);
- la chioma degli alberi alta almeno 3 m, dalla mappa delle altezze a 1 m di Meta e WRI;
- gli alberi mappati su OpenStreetMap;
- un grafico chioma–calore sui riquadri urbani da 250 m;
- le strade più calde e quasi senza ombra, e il calore intorno alle scuole;
- metodo e limiti, Diario di bottega (chi ha fatto cosa), fonti e licenze.

È una PWA statica: funziona offline dopo la prima visita. Tutti i dati pubblicati
stanno in `data/` (circa 1 MB).

## Risultati della prima versione

Su 111 riquadri urbani (almeno il 40% di suolo costruito):

- correlazione chioma–calore r = −0,48: moderata;
- ogni 10 punti di chioma in più, il suolo è circa 0,8 °C più fresco (0,6 °C a parità di suolo costruito);
- il quarto di riquadri con meno chioma sta 2,2 °C sopra la mediana dell'area, il quarto più alberato 0,9 °C.

Sono temperature del **suolo**, non dell'aria, a risoluzione di quartiere. I
limiti sono spiegati nella pagina.

## Come rifare i dati

Serve Python 3.11 o più recente. I dati grezzi vanno in una cartella fuori dal
repository. Non servono account né chiavi.

```bash
python3 -m venv /tmp/ombra-venv
/tmp/ombra-venv/bin/pip install rasterio numpy pystac-client planetary-computer
/tmp/ombra-venv/bin/python projects/ombra-fidenza/pipeline/fetch.py /tmp/ombra-raw
/tmp/ombra-venv/bin/python projects/ombra-fidenza/pipeline/build.py /tmp/ombra-raw
```

- `pipeline/grid.py`: la griglia comune in metri locali, con la stessa origine di Borgo e Fidenza 3D.
- `pipeline/fetch.py`: legge dai cataloghi STAC solo il ritaglio su Fidenza di ogni immagine (circa 30 MB in tutto) e gli alberi OSM via Overpass.
- `pipeline/build.py`: calcola calore, chioma, riquadri, strade e scuole e scrive `data/`.

Edifici e strade vengono da `projects/fidenza-3d/data/fidenza-city.json`.

## Fonti e licenze

- Landsat 8 e 9 Collection 2 Level-2, USGS/NASA: pubblico dominio (tramite Microsoft Planetary Computer).
- Sentinel-2 L2A: contiene dati Copernicus Sentinel modificati (2025).
- ESA WorldCover 2021 v200: © ESA WorldCover project 2021, CC BY 4.0.
- High Resolution Canopy Height Maps, Meta e World Resources Institute: CC BY 4.0.
- © OpenStreetMap contributors, ODbL 1.0. Altezze in centro: DBTR © Regione Emilia-Romagna, CC BY 4.0.

## Diario di bottega

L'idea, la domanda, l'area e il via libera a fonti e download sono di Luca; la revisione finale prima della pubblicazione è ancora da fare. Gli
script e la pagina sono stati scritti con un assistente AI (Claude Code). I
numeri li calcolano gli script sui dati e si possono rifare con i comandi sopra.
Resta da fare a piedi: verificare sul posto le strade in cima alla lista e
mappare su OpenStreetMap gli alberi che mancano.
