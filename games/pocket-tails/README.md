# Pocket Tails

<!-- versioning:start -->
**Versione:** `0.4.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-13

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.4.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un gioco di animali da compagnia per iPhone (schermo verticale, PWA offline): adotti un cucciolo o un gattino, lo curi, gli insegni i trucchi e giochi con lui.

> **Ispirato al genere dei giochi di cuccioli virtuali, ma non affiliato con nessun altro gioco.** Nome, razze, personaggi, oggetti, mini-giochi, suoni e grafica sono originali.

## Cosa si fa

- **Adozione**: 8 razze di cani e 8 di gatti (mantelli con macchie, tigrature, punti…), colore e nome a scelta, fino a 4 animali.
- **Cura**: coccole (carezze, pancia con pressione lunga, orecchie), spazzola, bagnetto (schiuma poi risciacquo), cibo, acqua, nanna. Fame, sete, pulizia, energia, divertimento e legame cambiano lentamente con il tempo reale (anche a gioco chiuso, con un tetto di 16 ore); l'animale si mette il broncio ma non muore mai.
- **Addestramento**: si disegna un gesto sull'animale e poi si dà un premio; più si ripete, più il trucco riesce.
- **Mini-giochi**: frisbee, caccia al puntino (gatti), agility, nascondino, passeggiata al parco con incontri. Danno monete.
- **Casa**: negozio di cibi, giochi, cappelli, collari e arredi; decorazione della stanza.
- **Carattere**: ogni animale ha due tratti (goloso, timido, sportivo, dormiglione, artista) che cambiano bisogni, giochi e legame.
- **Album** (Pagelle): 29 figurine da sbloccare; **Foto**: modalità fotocamera con cornici, diario salvato sul dispositivo.
- **Cucina**: i giochi portano ingredienti; sei piatti danno bonus a tempo (fortuna, splendore, scatto, calma, scintilla).
- **Famiglia**: due animali amici e felici covano un uovo; nasce un cucciolo con mantello e tratti mescolati.
- **Visite**: codici amico `PT1-…` scambiati a mano (nessun server): l'animale di un amico viene a giocare e porta monete.
- **Sarto**: disegno e colori del mantello a 10 monete, accessori per il viso accanto a cappello e collare.
- **Ninna nanna**: 10/20/30 minuti di musica tranquilla con schermo scuro; gli animali dormono.
- **Nuovi giochi**: pesca allo stagno, concerto (ritmo, senza microfono, tre brani sempre più veloci), caccia al tesoro con impronte che si scaldano.
- **Stagioni ed eventi**: erba, alberi, foglie e neve seguono la data; ogni giorno della settimana ha un evento (mercatino, stagno, agility, tesoro, bolle, concerto, festa al parco); Halloween, feste d'inverno e Pasqua li sostituiscono per qualche giorno, con il loro cappello in negozio.
- **Accessibilità**: tempi rilassati e correzione della latenza per il concerto, testo più grande e scuro, vibrazione e movimento ridotti.
- **Ambiente**: la finestra mostra giorno, notte e meteo; musica e versi (abbaio, miagolio, fusa) sono sintetizzati, nessun microfono.

## iPhone

Verticale, area sicura (`viewport-fit=cover`), niente zoom con doppio tocco né scroll elastico, audio sbloccato al primo tocco e ripreso dopo le interruzioni, contesto WebGL ripristinato se perso, qualità grafica che si abbassa da sola se il telefono fatica. Aggiungi alla schermata Home per l'esperienza a schermo intero.

## Sviluppo

```
node --test games/pocket-tails/test/*.test.mjs    # regole, gesti, mini-giochi, risorse, stringhe, modelli
node games/pocket-tails/test/e2e.mjs              # prova nel browser (Playwright, touch, offline); STEPS=./e2e-life.mjs (novità 0.2) o ./e2e-soak.mjs (perdite di memoria)
blender/build_all.sh                               # ricostruisce models/dog.glb e cat.glb (Blender 4.2+); aggiungi `--preview out.png --view side|back|three` a pets.py per un'anteprima
```

La logica (`js/sim.js`, `js/minigames.js`, `js/gestures.js`) è pura e testata; il rendering sta in `js/main.js`, `js/games.js` e nei moduli di supporto. La coda è un unico tubo scheletrato su sei ossa (`tail1`…`tail6`); in Blender il corpo è fuso con metaball e il peso delle ossa si ricava dai campi delle forme (`blender/pets.py`). Le animazioni sono definite una volta sola in `js/procpet.js`, cotte in `blender/clips.json` (`scripts/bake-clips.mjs`) e riprodotte da Blender nei file `.glb`: il modello procedurale di riserva e quello di Blender hanno lo stesso scheletro e le stesse clip.

### Icone

Le icone PWA sono render Blender (cucciolo + gattino dai `.glb` del gioco): `blender -b -P blender/icon.py`. `scripts/make-icons.mjs` resta come ripiego senza dipendenze (zampa).

### Cappelli e oggetti

`blender/items.py` modella in Blender cappelli, alberi, panchina, cespugli, cucce, tiragraffi e pezzi di scena (`models/items.glb`, ~370 KB); `js/models.js` li ricolora con lo shader toon e, se il file manca, restano le versioni procedurali. `node scripts/check-models.mjs` controlla il budget.
