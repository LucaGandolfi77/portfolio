# Safari Pop

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Safari fotografico

Avvia un server HTTP dalla radice del portfolio e apri `/games/safari-pop/` con WebGL attivo. Trascina o usa le frecce per esplorare, tocca un animale o premi Spazio per fotografare il centro del mirino. Z cambia lo zoom.

L’album conserva sul dispositivo il miglior scatto di ogni specie. Le immagini provengono dalla scena 3D del gioco. Non è necessario accedere alla fotocamera del dispositivo.

Ottieni una combo fotografando animali entro quattro secondi. Cerca le scintille dorate per 15 monete bonus. Spendi le monete per accedere alle altre due zone o acquistare il teleobiettivo 3×. L’obiettivo finale è raggiungere 180 stelle.

## Riserve e album

Sessanta specie abitano dieci riserve. Prato Turchese e Fattoria felice sono accessibili subito. Le altre otto riserve si sbloccano con monete di gioco, in qualsiasi ordine. Ogni pagina dell’album raccoglie sei specie e assegna 50 monete al completamento. Tocca una scheda in una riserva già aperta per orientare la fotocamera verso l’animale.

Gli indici in `wildlife.js` identificano gli scatti salvati. Aggiungi le nuove specie in coda per preservare le foto esistenti.
