# Warship Commander

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Archived<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Porto e battaglie

Trascina sul mare per osservare la nave. Scegli Aurora, Lampo, Titano oppure Orione nella flotta in basso. Il porto mostra resistenza, velocità, numero di colpi, danni per colpo e tempo di ricarica. Seleziona la modalità e premi **In battaglia**.

- **Campagna** — difendi l’arcipelago da tre flotte. Esci dal cerchio rosso entro tre secondi per evitare 45 danni.
- **Conquista** — accumula cinque secondi in ciascun settore verde, da A a C. Tocca la distanza o premi C per orientare la visuale. Il timone resta manuale. Ogni settore vale 250 punti.
- **Caccia** — affonda l’ammiraglia. Puoi ignorare le quattro unità di scorta.
- **Blitz** — affonda dodici navi in 90 secondi.
- **Sopravvivenza** — affronta ondate da tre a otto avversari.

| Azione | Touch | Desktop |
| --- | --- | --- |
| Velocità | ▲ e ▼ per le marce, tocca i nodi per fermarti | W e S o frecce verticali |
| Virata | Tieni premuto ❮ o ❯ | A e D o frecce laterali |
| Cambia visuale e mira | Trascina sul mare | Trascina col mouse |
| Segui il prossimo contatto | Tocca il radar | T |
| Salva di artiglieria | Pulsante di fuoco | Spazio |
| Segui i proiettili | Trascina il pulsante di fuoco verso l’alto | Tieni premuto V |
| Zoom | Lente | Z o tasto destro |
| Ripara 30 punti | Croce | H o E |
| Pausa e guida | Pausa | Esc o P |

Le marce restano inserite quando rilasci il comando. Tieni premuto il fuoco o Spazio per ripetere la salva alla fine della ricarica. Puoi regolare il rinculo visivo dalla pausa o dai comandi. Con la riduzione del movimento di sistema attiva, il rinculo visivo è disattivato.

La carta in pausa mostra i 960 × 960 metri di mare e le 79 isole. In battaglia il radar segue la nave con il nord in alto e indica i contatti lontani sul bordo. La freccia indica la prua. I punti rossi segnalano i nemici, il settore azzurro indica la direzione della visuale. Il mirino dorato indica la correzione automatica del tiro. Le isole bloccano i colpi. La riparazione si ricarica in 10 secondi.

Ogni affondamento vale 100 punti. Dopo la vittoria in Campagna, **Continua in mare aperto** avvia altre ondate mantenendo scafo e punteggio. Il record e le preferenze per lingua e audio rimangono nel browser.

## Risorse e sviluppo

Avvia un server HTTP dalla radice del portfolio e apri `/games/warship/`. Il gioco usa Three.js e GLTFLoader locali da `games/_vendor`, il modulo audio condiviso `games/_kit/audio.js` e Oswald da `games/weight-guesser/fonts`. Richiede WebGL. Il service worker salva anche modelli e moduli per le partite offline dopo la prima installazione.

- `battle.js` gestisce la simulazione a 60 passi al secondo.
- `view.js` carica i GLB, anima radar e torrette e gestisce le telecamere.
- `sea.js` contiene gli shader di mare e cielo e la texture delle scie.
- `main.js` gestisce i controlli, il radar, la lingua e le schermate.

Per rigenerare i tredici GLB con Blender 5.3 ed eseguire le verifiche, dalla cartella del gioco:

```sh
blender -b -t 4 -P blender/fleet.py
node --test test/battle.test.mjs
```

Gli assi di prua sono +Y in Blender e −Z in glTF. I materiali usano colori per vertice. Le parti mobili hanno origine nel rispettivo perno di rotazione.
