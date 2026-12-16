# Casa Lexel & Sir

<!-- versioning:start -->
**Versione:** `0.1.6`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-16

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.6`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Avventura PWA di restauro in terza persona. Esplora la casa modellata in Blender, seleziona missioni, completa lavori e colleziona trofei. La scena usa Three.js locale e salva i progressi nel browser.

Personalizza le stanze con mobili e colori, oppure disegna quadri e graffiti con mouse o touch. Puoi cambiare le finiture degli arredi, regolare la luce tra giorno, tramonto e notte e usare il telefono di gioco per l'album, il diario e il mercatino. L'album salva scatti compressi all'inizio e alle tappe principali del restauro.

## Comandi

- PC: WASD o frecce per muoversi, trascina la scena per ruotare la visuale, E per interagire, Tab per cambiare personaggio e M per la mappa.
- Telefono: pad direzionale, pulsanti contestuali e comandi touch per arredare e disegnare.

## Sviluppo

Il modello della casa si trova in `blender/build_scene.py`; il kit di oggetti delle prove in `blender/build_minigames.py`. Entrambi esportano i relativi GLB in `models/` con Blender 5.x.
