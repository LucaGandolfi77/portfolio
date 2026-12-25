# La Città Scordata — design di una pagina

*(EN: **The Untuned City**. «Scordata» in italiano vuol dire insieme dimenticata e fuori intonazione: è tutta la storia in una parola.)*

**Titoli valutati:** 1. **La Città Scordata** (scelto) · 2. Quattrocentotrentacinque · 3. Vapore Sordo · 4. La Notte del La · 5. Accordatrice

## Mondo
Parigi, 1889 mai avvenuto. Sotto la città respira la **Grande Soffieria**, che manda vapore in ogni strada. Per trent'anni un organo ha suonato ogni mattina il *La* di Stato e a quella nota l'arredo urbano si alzava e andava a lavorare: lampioni, colonne pubblicitarie, serre, omnibus. Undici anni fa il La si è fermato. Le macchine lavorano ancora, ma per nessuno, e difendono il loro lavoro dalle persone. La gente le chiama **le Scordate** e vive sui tetti.

**Regola di design delle macchine:** nessun animale, nessun androide. Ogni macchina è un pezzo di strada parigina che ha imparato a camminare, con un mestiere che si vede fare.

## Protagonista
**Colombe Achard**, 38 anni, accordatrice d'organi, sorda dall'orecchio sinistro dalla notte del Silenzio: ascolta con le ossa, premendo il diapason sulla clavicola. Caschetto nero con una ciocca bianca, cappotto da lavoro verde petrolio, sciarpa ocra e sulla schiena un organetto di canne di lunghezze diverse: è la sagoma, la faretra e l'indicatore di pressione.

## L'idea che la distingue: si caccia a orecchio
1. **Ogni macchina è uno strumento, ogni componente una voce** (grave, media, acuta). Il *diapason* fa risuonare la strada e mostra voci, percorsi e tubi.
2. **Mirare è intonare.** Tenendo premuto, la canna sale di nota: rilascia sulla nota del componente e si stacca. Rotto il pezzo, la macchina perde quell'azione *e la sua voce sparisce dalla musica*.
3. **Niente punti vita: un manometro.** Perdite e gelo portano la lancetta verso il *fiacco* (si spegne intera: più pezzi, si può accordare). Calore e valvole rotte la portano allo *scoppio* (veloce, colpisce chi è vicino, distrugge il bottino). La macchina cerca di tornare al centro, bevendo agli idranti. Ogni caccia chiede di scegliere un verso.

## Ciclo
Ascolta → osserva il mestiere → prepara (fili, esche, vapore per nascondersi, lampioni spenti) → caccia → smonta o accorda → migliora gli attrezzi → nuovo quartiere.

## Attrezzi
**Cannetta** (tiro intonato) · **Mantice** (getto di gelo, olio, brace, scintilla che si combinano) · **Argano** (un filo fra due punti qualsiasi: macchina-lampione, macchina-macchina, muro-muro come trappola) · **Carillon** (esca) · **Chiave da organaro** (mischia, smontaggio).

## Macchine
| Nome | Cos'è | Mestiere e comportamento |
|---|---|---|
| Lampionaia | lampione che si piega | riaccende i lampioni; il cono di luce è la sua vista |
| Lavandaia | botte fra due rulli-spazzola | lava le strade in branco, timida |
| Strillona | colonna pubblicitaria | immobile fra le colonne vere, dà l'allarme |
| Staffetta | gran biciclo postale senza ciclista | consegna posta, **si cavalca** |
| Spazzacamino | ombrello con bruciatore | vola sui camini, si chiude e picchia |
| Serra | giardino d'inverno su colonne | cura gli alberi, pacifica, corazza di vetro |
| Barberia | organo da fiera | dirige e rinforza le altre |
| Imperiale | omnibus a due piani | fa la sua linea, carica, trasporta macchine |
| **Madre Melma** (boss) | draga a catena di secchi | canale |
| **Il Bordone** (boss) | campana che cammina | va inclinata coi fili per scoprire il cuore |
| **L'Organo Maggiore** (boss) | la sala stessa | finale, si spengono i registri |

## Storia
L'antagonista è **Honoré Vauquelin**, ex ingegnere capo: vuole risuonare il La prima dell'inverno, perché senza macchine ubbidienti la gente gelerà. Ha ragione sul freddo. Tace che il La piegava anche le persone, e che a spezzarlo fu Agathe, la maestra di Colombe. Tre finali: **suonare il La**, **fermare la Soffieria**, oppure **l'accordo aperto**, possibile solo a chi ha imparato le voci accordando le macchine.

## Ambito
Una città continua di 4 quartieri densi (Canale, Mercati di Ferro e Serre, la Butte, Stazione e Opéra), 2 officine sotterranee, 8 macchine + 3 boss, circa 10 missioni, 5 secondarie, contratti, 4 punti d'ascolto, 15 abilità, 4 abiti. 2-3 ore. IT/EN.

## Tecnica
three.js in locale, modelli e animazioni da script Blender in un pacchetto compresso, simulazione a passo fisso separata dal disegno e provabile in Node. Luce dei lampioni in una mappa dall'alto (centinaia di luci al costo di una) con riflessi sui ciottoli bagnati. Edifici montati da moduli vicino al giocatore, versione semplice lontano.

## Rischi
- *Mirare col pollice*: aiuto alla mira, tempo rallentato, tre sole note con colore e forma.
- *Manometro poco leggibile*: è la prima cosa da provare; se confonde si semplifica.
- *Troppi sistemi*: trappole e fili sono un solo attrezzo; ciò che non serve si taglia.
- *Somiglianze*: niente macchine-animali, niente arciera, niente IA antica. Rispetto a Steelrising (automi umanoidi a Parigi) qui le macchine sono arredo urbano.

## Revisione delle macchine contro i giochi noti
Controllo fatto a memoria, sagoma per sagoma, senza immagini di confronto. Regola: se la descrizione in una riga può indicare la macchina di un altro gioco, si ridisegna.

| Qui | Cosa le si avvicina altrove | Perché resta diversa |
|---|---|---|
| Lampionaia | sentinelle con un occhio-faro (Horizon, BioShock) | è un lampione: il cono di luce fa parte del mestiere, si inchina per accendere, non è un animale |
| Lavandaia | robot pulitori in genere | botte su due rulli di setole, branco timido |
| Strillona | nessuna trovata | colonna d'affissione che finge di essere una colonna |
| Staffetta | cavalcature meccaniche (Horizon) | gran biciclo postale, due ruote, niente zampe né corna |
| Spazzacamino | torrette e droni volanti | ombrello chiuso che picchia, aperto che plana |
| Serra | grandi erbivori corazzati (Horizon) | giardino d'inverno su colonnine; il collo dell'annaffiatoio è l'unico tratto animale, ed è un tubo |
| Barberia | automi musicali (Steelrising, BioShock Infinite) | carretto senza figura umana, dirige le altre |
| Imperiale | veicoli viventi in genere | omnibus a due piani, motore dietro lo sportello |
| Madre Melma | draghe e macchine scavatrici | catena di secchi al centro, il suo fango la rallenta |
| Il Bordone | il gigante da scalare per aprire la mappa (Horizon) | campana su quattro gambe: non si scala, si rovescia, e non apre mappe |
| Organo Maggiore | organi da boss in genere | fermo; si spengono i registri uno a uno, poi il cuore cambia voce |

Nessuna ridisegnata in questo passaggio. La più vicina a un'altra idea nota è la Lampionaia, per lo sguardo a cono.
