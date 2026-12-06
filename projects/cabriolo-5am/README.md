# Cabriolo, 5:00

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Cos'è

Una visual novel breve per telefono. Fidenza, estate 2021: Luca, Thomas e Valentina salgono sulla collina di
Cabriolo alle cinque di mattina per aspettare l'alba, dal giorno più lungo dell'anno fino a ottobre, quando Thomas
parte per Amsterdam. Il 21 dicembre 2026, il giorno più corto, Luca ci torna da solo.

Prologo, cinque capitoli con un minigioco ciascuno, quattro finali (uno segreto) e una coda. Le scelte muovono tre
sentimenti, luce, legame e malinconia; il più forte decide il finale. Tutto il testo è in italiano.

## Come è fatto

- `js/story.js` testi e scelte; `js/game.js` motore e salvataggio; `js/minigames.js` i minigiochi.
- `js/scene.js` il fondale: cielo procedurale, tre strati renderizzati, nebbia, raggi, particelle, parallasse.
  Qualità automatica, leggera o ferma (pulsante ✦); con «riduci movimento» le immagini restano ferme.
- `js/audio.js` la musica, tutta sintetizzata in Web Audio: nessun file audio, nessun brano esistente.
- `blender/build_backdrops.py` costruisce la scena in Blender e la rende con Cycles; `blender/build-scene.mjs`
  la converte in WebP in `assets/scene/` e scrive `scene-meta.json` (orizzonte e sole).

Per rigenerare i fondali (Blender e `cwebp` nel PATH, o le variabili `BLENDER` e `CWEBP`):

```bash
node projects/cabriolo-5am/blender/build-scene.mjs
```

`--quick` fa una prova a bassa risoluzione. Il rendering completo richiede circa mezz'ora.

## Revisione dei testi (0.2.0)

Correzioni di refusi, lingua e traduzioni:

- «la música» (spagnolo) → «la musica»; «Thomas preparation una playlist» (inglese) → «Thomas monta la puntata»;
  «some vanno solo guardati» → «certi momenti si vivono guardandoli»; «apre il phone» → «apre il telefono».
- «Davide abbai» → «Davide abbaia»; «messeme in fila» → «messe in fila»; «a Amsterdam» → «ad Amsterdam».
- «Dille subito» nella scelta del capitolo 4: il punto di vista era sbagliato (è Thomas ad avere la mail, chi gioca
  è Luca); ora Luca sceglie se chiedere o aspettare.
- «cestina» → «cestino» nelle istruzioni (poi il minigioco è cambiato).

Correzioni di continuità:

- Thomas partiva il 15 settembre nel finale 3 e il 15 ottobre nel capitolo 5; nel capitolo 5 partiva «tra due
  settimane» ma era anche «l'ultima alba prima che parta». Ora parte il 15 ottobre e il capitolo 5 è il 14.
- Nel finale 3 il collegamento del «5 ottobre» con Thomas già ad Amsterdam era prima della partenza: ora è il 5 novembre.
- L'alba a Fidenza non arriva mai alle 5:07 (a giugno sorge verso le 5:35, a ottobre verso le 7:30). Le 5:07 sono
  ora il minuto in cui, la prima mattina, il cielo smette di essere notte; ogni capitolo dice l'ora vera dell'alba,
  che arriva ogni mese più tardi mentre i tre continuano a salire alle cinque.
- Ad ottobre non ci sono albicocche: il capitolo 5 diventa «L'ultimo cachi», un frutto che resta sui rami spogli.
- A settembre il grano non viene tagliato (si miete a giugno-luglio): ora i campi sono arati.
- Le lucciole sotto la pioggia di settembre: il minigioco diventa quello delle foglie dei platani.
- «Due anni che non facciamo niente insieme» nel giugno 2021 → «un anno e mezzo» (dal marzo 2020).
- I finali 1 e 2 ignoravano la partenza di Thomas; ora tengono conto che è ad Amsterdam.
- Il filo del tirocinio di Luca a Milano, aperto e mai chiuso, ora è una cosa che Luca non dice; quello
  dell'università di Valentina pure, e porta coerentemente a Milano nel finale segreto.
- I brani erano attribuiti ad artisti reali con titoli che non risultano loro: ora sono provini di Thomas e
  registrazioni della collina, immaginari.

Scelte di scrittura: tono malinconico (l'alba come attesa, la luce che se ne va dal giorno più lungo, i messaggi non
mandati, il video mai riguardato, la frase di Valentina coperta dal vento), senza cambiare chi sono i tre, dove sono
né cosa succede. La cornice del 2026 si chiude con la coda, uguale per tutti i finali e compatibile con ognuno.
