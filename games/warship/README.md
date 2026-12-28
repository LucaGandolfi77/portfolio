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

## Comando della F–07 Aurora

Nel porto trascina sul mare per osservare la nave, poi scegli **Salpa**. Affonda le tre flotte per difendere l’arcipelago. La prima ondata include una fregata e una vedetta. Nella seconda arriva il tiratore. Nella terza, la corazzata dispone di due batterie e può bombardare un’area. Esci dal cerchio entro tre secondi per evitare 45 danni.

| Azione | Touch | Desktop |
| --- | --- | --- |
| Avanti, indietro e virata | Timone a sinistra | WASD o frecce |
| Cambia visuale e mira | Trascina sul mare | Trascina col mouse |
| Segui il prossimo contatto | Tocca il radar | T |
| Salva da tre colpi | Pulsante di fuoco | Spazio |
| Segui i proiettili | Tieni premuto il fuoco | Tieni premuto Spazio |
| Zoom | Lente | Z o tasto destro |
| Ripara 30 punti | Croce | H o E |
| Pausa e guida | Pausa | Esc o P |

Sul radar la prua punta in alto. I punti rossi segnalano i nemici, il settore azzurro indica la direzione della visuale. Il mirino dorato indica la correzione automatica del tiro. Le isole bloccano i colpi. Una salva si ricarica in 2,45 secondi, la riparazione in 10 secondi.

Ogni affondamento vale 100 punti. Dopo la vittoria, **Continua in mare aperto** avvia altre ondate mantenendo scafo e punteggio. Il record e le preferenze per lingua e audio rimangono nel browser.

## Risorse e sviluppo

Avvia un server HTTP dalla radice del portfolio e apri `/games/warship/`. Il gioco usa Three.js e GLTFLoader locali da `games/_vendor`, il modulo audio condiviso `games/_kit/audio.js` e Oswald da `games/weight-guesser/fonts`. Richiede WebGL. Il service worker salva anche modelli e moduli per le partite offline dopo la prima installazione.

- `battle.js` gestisce la simulazione a 60 passi al secondo.
- `view.js` carica i GLB, anima radar e torrette e gestisce le telecamere.
- `sea.js` contiene gli shader di mare e cielo e la texture delle scie.
- `main.js` gestisce i controlli, il radar, la lingua e le schermate.

Per rigenerare i sette GLB con Blender 5.3 ed eseguire le verifiche, dalla cartella del gioco:

```sh
blender -b -t 4 -P blender/fleet.py
node --test test/battle.test.mjs
```

Gli assi di prua sono +Y in Blender e −Z in glTF. I materiali usano colori per vertice. Le parti mobili hanno origine nel rispettivo perno di rotazione.
