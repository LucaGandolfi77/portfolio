# After Bell

<!-- versioning:start -->
**Versione:** `0.5.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-12

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.5.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un gioco di ruolo scolastico (PWA, offline) ambientato in un liceo americano di provincia, il **Lone Pine High** di Harlow Falls, Ohio: vita sociale a calendario di giorno, dungeon a turni nella «seconda scuola» che si sveglia dopo l'ultima campanella.

> **Genere, non copia.** Il gioco usa le meccaniche del genere "social sim + dungeon crawler a turni" ma storia, personaggi, scuola, città, nomi, musica e grafica sono originali. Nessun asset di altri giochi.

## Come si gioca

- **Calendario reale** (autunno 2026): ogni giorno ha fasce orarie. Lezioni con domande, esami di metà semestre e finali, club, lavori (diner, negozio di dischi, bagnino), tempo libero, feste americane (Homecoming, Halloween, Ringraziamento, Winter Formal).
- **Cinque statistiche sociali** (Smarts, Guts, Charm, Cool, Kindness) con livelli che sbloccano scelte e club.
- **Legami sociali** con sette persone: ogni rango sblocca un vantaggio (in battaglia, nei negozi, nel Remix).
- **L'Afterhours**: quattro dungeon (Palestra, Mensa, Auditorium, Campo) con piani generati, stealth con coni di visione, coperture (accovacciati dietro gli ostacoli), imboscate (colpisci alle spalle un Rerun che non ti ha visto), forzieri, stanze sicure e un boss nato da un segreto non detto. C'è anche una **Detention Hall** senza fine. Se scade la scadenza di un dungeon, il gioco finisce.
- **Combattimento a turni**: colpisci la debolezza per un **Encore** (azione extra), **Pass the Ball** (passi il turno con bonus), **Hail Mary** (attacco di squadra a fumetti quando tutti i nemici sono a terra, **Showtime** a Hype 100), **Pep Talk** (negoziazione: giusto tono = l'avversario firma l'annuario e diventa un **Eco** tuo).
- **Remix Booth** (caldaia del custode, Mr. Abernathy): fonde due Echi in uno nuovo ereditando abilità.

## Comandi

Tastiera: WASD/frecce per muoversi, Shift corri, C accovacciati, E/Spazio azione, Esc/M pausa. Touch: stick a sinistra, pulsanti ACT e SNEAK. Gamepad: stick, A azione, B corri, X accovacciati. Salvataggio automatico in `localStorage` (slot 0).

## Grafica e audio

Personaggi, nemici, set dei dungeon e ritratti sono generati con **Blender** in modalità headless (`blender/*.py`, `blender/build_all.sh`), esportati in `.glb` e resi in three.js con materiale toon e contorno. Se un `.glb` manca, il gioco usa sagome procedurali. La musica (menu jazz-funk, hub, battaglia, dungeon) e gli effetti sono sintetizzati con Web Audio: nessun file audio.

## Sviluppo

```bash
node --test games/after-bell/test/*.test.mjs      # logica pura: calendario, social, dungeon, combattimento, fusioni, bot di campagna
node scripts/check-syntax.mjs                                # controllo sintassi del repo
```

Aprendo `?nosw&dev` si disattiva il service worker e si carica `js/devtools.js`. Per rigenerare i modelli: `bash games/after-bell/blender/build_all.sh` (serve Blender 4+).

## Limiti noti

- I **dialoghi della storia sono in inglese**; l'interfaccia, i menu e il combattimento sono in inglese e italiano. I nomi di abilità ed Echi restano in inglese.
- Il semestre di primavera (vacanze, ballo di fine anno, diploma) è definito nel calendario ma la campagna giocabile finisce il 18 dicembre.
- La musica è sintetizzata e non è stata ascoltata durante lo sviluppo automatico: verifica a orecchio.
