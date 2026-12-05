# SINIBBIO AR 👾

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Mostri sul **tavolo** (e in **cielo**!) con la fotocamera del telefono.
Sconfiggili ripetendo le parole giuste al microfono. I piccoli **patagarrri**
basta schiacciarli. E ogni tanto arriva il **SINIBBIO REALE**: servono
**due parole unite** per batterlo.

Apri `index.html` su un telefono (o su desktop) — serve una connessione
HTTPS per fotocamera e microfono (localhost va bene).

---

## Come si gioca

1. **Avvia**: tocca "▶ Avvia fotocamera e gioca" e concedi i permessi
   (fotocamera, microfono e, su iPhone, anche il **sensore di movimento**).
   Senza fotocamera si gioca sul tavolo virtuale, in una strada notturna.
2. **I mostri compaiono** sul tavolo e **in cielo**. Inclina il telefono:
   restano vicini al loro punto (l'ancoraggio compensa l'inclinazione; quelli
   in cielo si muovono meno).
3. **SINIBBIO** (alto e viola, ali da pipistrello, bombetta e mantello):
   toccalo → compaiono **3 parole**. Indovina quella giusta, poi **ripetila ad
   alta voce**. La pronuncia è accettata con un po' di tolleranza.
4. **Patagarrri** (tozzi, rugosi, orecchie enormi e occhi rossi): **toccarli
   basta** (+5).
5. **SINIBBIO REALE** (rosso, enorme, con corona e corna): arriva ogni 2-3
   minuti. Le opzioni sono **coppie di parole**: indovina la coppia e di'
   **entrambe le parole unite** ("falation kolaten").
6. **Parole d'oro** ★: toccale per +15 punti.
7. Punteggio più alto possibile. **Record salvato** nel browser.

### Le parole
`finkure · liskato · losen · tosen · laskolaien · pesnotolen · kasmaion ·
tokozon · plekfa · falation · falakolaten · kolaten · drefgolding ·
strasspaper · nadorano · turmelan · weightlighter · schiverrrr`

I SINIBBIO normali usano solo le parole fino a 10 lettere; il REALE le usa tutte.

---

## Controlli

| Azione | Come |
|---|---|
| Toccare un mostro, un patagarrro o una ★ | Tocco o clic |
| Scegliere una parola | Tocco, oppure tasti 1 · 2 · 3 |
| Sentire la pronuncia | 🔈 Ascolta (se il browser ha la sintesi vocale) |
| Confermare senza microfono | ✅ L'ho detta! |
| Chiudere la sfida / pausa | Esc, ✕ oppure ⏸ |
| Cambiare fotocamera | 🔄 |
| Audio on/off (ricordato) | 🔊 / 🔇 |

Il gioco va in pausa da solo quando cambi scheda o app.

---

## Regole nel dettaglio

- **Tempo**: ogni mostro scappa dopo 20 secondi (barra sotto il nome). Mentre
  rispondi il tempo è fermo e non arrivano altri mostri.
- **Ritmo**: il primo SINIBBIO arriva dopo 2-4 secondi, i successivi 5-15
  secondi dopo che il precedente è sparito. C'è un solo SINIBBIO alla volta.
- **Combo 🔥**: ogni SINIBBIO sconfitto di fila alza il moltiplicatore fino a
  **x5** (10→50 punti; REALE 50→250). Scegliere la parola sbagliata azzera la
  combo.

## Grafica

Personaggi, sfondi, medaglione e icone sono renderizzati con Blender dallo
script [`tools/blender/sinibbio_assets.py`](../../tools/blender/sinibbio_assets.py),
modellati sull'illustrazione originale di Sinibbio e Patagarro:

```bash
blender -b --factory-startup --python tools/blender/sinibbio_assets.py -- all
```

---

## 🥚 Easter egg (spoiler)

> — spoiler — scorri sotto solo se vuoi sapere —

> — davvero? —

> — ok, eri avvisato —

**JAGERBOMB** 🍸 (uno shottino di Jägermeister e Red Bull) è in agguato:
- **Mobile**: tocca **5 volte il titolo "SINIBBIO"** nella schermata iniziale
  (se non stai ancora giocando, la jagerbomb parte all'avvio).
- **Desktop**: scrivi la sequenza **J-A-G-E-R** con la tastiera.

Sul tavolo virtuale compare un bicchiere pieno di **Red Bull** con le
bollicine, e dall'alto **cade uno shottino di Jägermeister**: BOOM, splash di
gocce e bollicine, flash a schermo, brindisi e **+100 punti**.
*Attenzione: giocare ad alta velocità aumenta il rischio di voler provare la
jagerbomb dal vivo. Il gioco declina ogni responsabilità (e il guidatore
designato ti ringrazia).*

---

## Note tecniche e limiti

- **Riconoscimento vocale** (Web Speech API): il supporto cambia da browser a
  browser e in genere richiede la rete, perché l'audio può essere elaborato dai
  server del fornitore. Se non funziona c'è **"✅ L'ho detta!"**.
- Le parole sono **inventate**, quindi il gioco: ascolta **risultati
  intermedi** con **8 alternative**, confronta in fonetica con distanza di
  Levenshtein, suggerisce una grammatica JSGF (molti motori la ignorano) e,
  dopo 8 secondi di silenzio, riprova con l'altra lingua (it-IT ↔ en-US).
  **🔁 Riprova** cambia lingua a ogni pressione.
- **Schermo intero**: richiesto all'avvio dove il browser lo consente; su
  iPhone di norma no (meglio installare il gioco nella schermata Home).
- L'ancoraggio è basato sul **giroscopio**, non su SLAM: è un'illusione di
  profondità, non la realtà aumentata dei sistemi professionisti.
- Fotocamera e microfono richiedono **HTTPS** (o localhost).
- Canvas 2D + WebAudio, senza librerie esterne; usa i moduli condivisi
  `_kit` e il ponte `miraggio-pass` del portfolio.

*SINIBBIO AR — i mostri non sono reali. Le parole sì. (Più o meno.)*
