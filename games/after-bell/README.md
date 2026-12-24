# After Bell

<!-- versioning:start -->
**Versione:** `0.10.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-21

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.10.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un gioco di ruolo scolastico (PWA, offline) ambientato in un liceo americano di provincia, il **Lone Pine High** di Harlow Falls, Ohio: vita sociale a calendario di giorno, dungeon a turni nella «seconda scuola» che si sveglia dopo l'ultima campanella.

> **Genere, non copia.** Il gioco usa le meccaniche del genere "social sim + dungeon crawler a turni" ma storia, personaggi, scuola, città, nomi, musica e grafica sono originali. Nessun asset di altri giochi.

## Come si gioca

- **Calendario reale** (da settembre 2026 a giugno 2027, 270 giorni): ogni giorno ha fasce orarie. Lezioni con domande, esami di metà semestre e finali, club, lavori (diner, negozio di dischi, bagnino), tempo libero, feste americane (Homecoming, Halloween, Ringraziamento, Winter Formal).
- **Due semestri e due finali**: dopo la pausa invernale si sale sulla **Torre della Campana** (scadenza 3 giugno), tra San Valentino, vacanze di primavera, Battle of the Bands e ballo di fine anno. Il diploma chiude la campagna con un finale *Diploma* o, se hai battuto il boss della Torre con almeno quattro amici al rango 4, il finale *vero*.
- **Cinque statistiche sociali** (Smarts, Guts, Charm, Cool, Kindness) con livelli che sbloccano scelte e club.
- **Legami sociali** con sette persone: ogni rango sblocca un vantaggio (in battaglia, nei negozi, nel Remix).
- **L'Afterhours**: quattro dungeon (Palestra, Mensa, Auditorium, Campo) con piani generati, stealth con coni di visione, coperture (accovacciati dietro gli ostacoli), imboscate (colpisci alle spalle un Rerun che non ti ha visto), forzieri, stanze sicure e un boss nato da un segreto non detto. C'è anche una **Detention Hall** senza fine e la **Punizione del giorno**: cinque piani generati dalla data (stessa mappa per tutti, modificatore diverso ogni giorno), premio una volta al giorno e serie di giorni consecutivi. Se scade la scadenza di un dungeon, il gioco finisce.
- **Combattimento a turni**: colpisci la debolezza per un **Encore** (azione extra), **Pass the Ball** (passi il turno con bonus), **Hail Mary** (attacco di squadra a fumetti quando tutti i nemici sono a terra, **Showtime** a Hype 100), **Pep Talk** (negoziazione: giusto tono = l'avversario firma l'annuario e diventa un **Eco** tuo).
- **Tre luoghi di primavera** (facoltativi, a scadenza): gli **Scaffali** (biblioteca, fino al 26 febbraio), la **Vasca profonda** (piscina, 2 aprile) e lo **Studio** (aula d'arte, 7 maggio), con boss e Echi propri. Se scadono si chiudono senza far finire il gioco. Ognuno nasconde un indizio del **Caso 1989**, che si completa anche con tre ricerche nell'archivio della biblioteca.
- **Everett Crane**, rivale che compare a gennaio e a maggio chiede da che parte stai. Capitoli di legame per Bea, Ortega e Abe (rango 4+), e un finale *Silenzioso* se a fine anno hai legami troppo deboli.
- **Diario** (menu): obiettivi, scadenze, legami pronti e fascicolo del Caso 1989.
- **Difficoltà** (Facile / Normale / Difficile) nelle Impostazioni, **4 slot di salvataggio** (automatico + 3 manuali) ed **esporta/importa** del salvataggio in JSON.
- **Secondo anno** (New Game+): dopo un finale si riparte da settembre con metà delle statistiche, l'annuario, l'equipaggiamento e 150 $; i Rerun sono più forti (fino a tre anni di fila).
- **Annuario** (menu): una pagina per ogni Echo incontrato, con anteprima 3D girevole e premi a 8/16/24/32/41 pagine.
- **Ritmo**: provare con la band, suonare per strada e la **Battle of the Bands** sono un minigioco a quattro corsie (D F J K, frecce o touch) con voti da S a D.
- **Remix Booth** (caldaia del custode, Mr. Abernathy): fonde due Echi in uno nuovo ereditando abilità.

## Comandi

Il tutorial **Come si gioca** (7 pagine, inglese e italiano) si apre da solo prima della prima nuova partita e si riapre dalla schermata iniziale, dalle Impostazioni o da Menu → Opzioni.


Tastiera: WASD/frecce per muoversi, Shift corri, C accovacciati, E/Spazio azione, Esc/M pausa. In battaglia i tasti 1-9 scelgono un comando o un bersaglio, Esc torna indietro. Al primo ingresso nell'Afterhours compare una scheda con i comandi. Su telefono tenuto in orizzontale il menu di battaglia si sposta a destra e le corsie del ritmo si allargano; nel gioco ritmico si può toccare tutta la corsia. Gamepad anche nei menu (croce o stick, A conferma, B indietro). Impostazioni: testo grande e vibrazione. Il gioco salva da solo anche quando passi a un'altra app. Touch: stick a sinistra, pulsanti ACT e SNEAK. Gamepad: stick, A azione, B corri, X accovacciati. Salvataggio automatico in `localStorage` (slot 0) e tre slot manuali (1-3).

## Grafica e audio

Personaggi, nemici, set dei dungeon e ritratti sono generati con **Blender** in modalità headless (`blender/*.py`, `blender/build_all.sh`), esportati in `.glb` e resi in three.js con materiale toon e contorno. Se un `.glb` manca, il gioco usa sagome procedurali. La musica (menu jazz-funk, hub, battaglia, dungeon) e gli effetti sono sintetizzati con Web Audio: nessun file audio.

## Sviluppo

```bash
node --test games/after-bell/test/*.test.mjs      # logica pura: calendario, social, dungeon, combattimento, fusioni, anno intero, ritmo, annuario, traduzioni
node games/after-bell/tools/sw-assets.mjs                    # rigenera l'elenco dei file in cache offline (dopo aver aggiunto file)
node scripts/check-syntax.mjs                                # controllo sintassi del repo
```

Aprendo `?nosw&dev` si disattiva il service worker e si carica `js/devtools.js`. Per rigenerare i modelli: `bash games/after-bell/blender/build_all.sh` (serve Blender 4+).

## Limiti noti

- La storia, l'interfaccia, i menu e il combattimento sono in inglese e italiano (le traduzioni della storia stanno in `js/story-it.js`, verificate da `test/i18n.test.mjs`). I nomi di abilità ed Echi restano in inglese.
- La **Punizione del giorno** usa la data del dispositivo; non c'è classifica online.
- La musica è sintetizzata e non è stata ascoltata durante lo sviluppo automatico: verifica a orecchio.
