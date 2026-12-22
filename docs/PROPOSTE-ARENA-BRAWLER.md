# Proposte: arena di squadra originale per telefono (PWA)

Data: 22 dicembre 2026. Documento di proposta: nessun gioco è stato modificato.

Obiettivo: un gioco **del genere** "arena di squadra vista dall'alto" (partite brevi, due stick a schermo, eroi diversi, più modalità), giocabile soprattutto sul telefono, con bot, offline, possibilmente migliorando un gioco già presente in `games/`.

Regola di originalità: del genere prendiamo solo la struttura. Nome, mondo, personaggi, abilità, mappe, nomi delle modalità, interfaccia, progressione e musica devono essere nostri. In questo documento non uso di proposito i termini tipici del gioco a cui ti ispiri (nomi di modalità, di oggetti e di classi di abilità).

---

## 1. Cosa c'è già nel repository

| Cartella | Cos'è | Utile come base? |
|---|---|---|
| `brawl-stars` ("Brawl Arena") | Arena 3v3 in Three.js con 6 eroi Blender, bot con ruoli, 3 modalità | **Problema di originalità**, vedi §2 |
| `brick-wilds` | Azione/avventura isometrica a mattoncini, TypeScript + Vite, 4 eroi, co-op locale 2 giocatori | Ottimo **input touch** da riutilizzare; troppo pesante e diverso come gioco |
| `arena-royale-2` | Battle royale twin-stick 3D, JS semplice, 9 bot, 12 armi, tempesta | **Base tecnica più adatta** (leggera, già twin-stick con bot) |
| `bouncer-blitz` | Picchiaduro a ondate 2.5D/3D con modelli Blender | Escluso: in questa versione (6.0.0) contiene ancora un boss che copia un cattivo famoso e una creatura famosa, e un nemico che ritrae una persona reale. La ripulitura (7.0.1) è su un ramo non ancora unito. |
| `battlelands-royale` | Battle royale 3D in un solo file (archiviato) | No: 120 righe di JS + HTML monolitico, archiviato |
| `gigant-battle-pwa` | Picchiaduro 2D a piattaforme, vista laterale | No: genere diverso (vista laterale) |
| `medieval-skirmish`, `king-shot-pwa`, `metalstorm-pwa` | Strategia/sparatutto di altro tipo | Solo idee sparse, non basi |

### Confronto dei 4 candidati provati su viewport telefono (844×390, orizzontale, touch)

Provati in Chromium headless con rendering **software** (SwiftShader): i numeri di FPS sono solo **relativi** fra loro e non dicono nulla sulla resa reale di un telefono.

| | `brawl-stars` | `brick-wilds` | `arena-royale-2` | `bouncer-blitz` |
|---|---|---|---|---|
| Motore e architettura | Three.js, JS a moduli senza build, camera ortografica | Three.js + TypeScript + Vite + vite-plugin-pwa (build in `site/`) | Three.js locale (`_vendor`), JS a moduli senza build | Three.js + Canvas 2D, JS senza build |
| Dimensione | ~2.400 righe JS, modelli 840 KB | ~13.400 righe TS, bundle ~880 KB | ~2.100 righe JS, **190 KB** totali | ~6.400 righe JS, modelli 3,4 MB |
| Comandi touch | 2 stick fissi + tasti abilità | **Stick fluttuanti, arco di mira 3D, modalità mancini, scala HUD, ruota armi** | 2 stick + tasto arma | Stick + tasti azione |
| IA dei bot | **Squadre, ruoli, ritirata, uso abilità** | Nemici-bestia, nessun bot di squadra | Bot singoli con munizioni limitate | Orde corpo a corpo |
| Resa relativa (headless) | ~12 fps | ~4 fps (scena più pesante) | ~17 fps (il gioco ha anche risoluzione adattiva) | ~26 fps |
| Grafica | Script Blender riproducibili → GLB | Mattoncini procedurali | Low-poly procedurale | Script Blender → GLB |
| Test | 26 (node:test) | 19 (vitest) | nessuno | non contati in questa versione |
| Errori in console | nessuno | nessuno | nessuno | richieste di rete fallite (offline) |
| Riutilizzabile | Motore 3v3, bot, sistema abilità (solo se rinominato, §2) | `InputManager`, arco di mira, opzioni accessibilità, co-op locale | Loop, bot, tempesta, risoluzione adattiva, HUD | Effetti "comic", qualità grafica a 3 livelli |
| Da riscrivere | Tutto il contenuto | Il gioco intero (è un'avventura) | Eroi con abilità, squadre, modalità, IA di squadra | Quasi tutto |

Osservazioni dalla prova: in `brawl-stars` la barra "Home" in alto ruba spazio in orizzontale e una parte dello schermo resta vuota fuori dall'arena; in `brick-wilds` i comandi sono i più curati (stick "MOVE" e "AIM & FIRE", tasti rapidi) ma l'avvio di una partita richiede più passaggi.

---

## 2. Il caso `games/brawl-stars`

I sei personaggi (Rocco, Vex, Lumen, Mara, Pip, Nyx) hanno nomi e modelli Blender originali. Il resto però riprende il gioco commerciale:

- **Nome**: cartella e id di catalogo `brawl-stars`, file `legacy-brawl_stars.*`, e il catalogo lo descrive come "Remake 3D in stile brawler competitivo".
- **Nomi di modalità e oggetti** copiati: due modalità hanno esattamente i nomi di quel gioco, e lo stesso vale per la passiva, l'oggetto a cariche, il potenziamento che cade alla morte e il termine con cui si chiamano gli eroi.
- **Regole copiate quasi 1:1**: miniera centrale, tenere 10 pezzi per 15 secondi, pezzi che cadono alla morte; modalità "ultimo che resta" con cubi che aumentano vita e danno.
- Il kit di Rocco (tank a pallini con carica che sfonda i muri) ricalca un personaggio molto noto.

Due possibilità, **la scelta è tua**:

1. **Rinominare e rifare**: nuova cartella e nuovo id, nuovi nomi di modalità con regole diverse, nuovi nomi per le abilità, kit di Rocco cambiato, redirect dal vecchio indirizzo. Il motore (bot di squadra, abilità, pipeline Blender, test) è buono e potrebbe diventare la base del concetto scelto qui sotto.
2. **Rimuoverlo** dal catalogo e dal sito.

Problemi simili, fuori da questo compito: `clash-royale` ("Royale Battle") e `court-clash` (il README cita un altro gioco commerciale e una lega sportiva reale).

---

## 3. Sei concetti originali

Valgono per tutti: partite contro bot in 3 livelli di difficoltà (Apprendista, Veterano, Leggenda), niente soldi veri, niente forzieri a sorpresa: si sblocca tutto giocando, con ricompense **visibili prima** di ottenerle.

### 3.1 Vetralia — Automi a Carica

- **Gancio**: automi a molla in una laguna di vetrai inventata: ogni colpo consuma carica, e per ricaricarti devi fermarti a girare la tua chiave.
- **Mondo e look**: Vetralia, città d'acqua inventata con fornaci di vetro e officine di orologiai. Modelli Blender in ottone, smalto e vetro soffiato colorato, luce calda di fornace. Interfaccia come un quaderno di brevetti con ingranaggi incisi. Musica: carillon e fiati, ritmo di valzer veloce.
- **Risorsa unica**: la **Molla**. Correre e sparare la scarica; tenendo premuto il tasto Chiave resti fermo e la ricarichi in fretta. Decidere quando fermarsi è il cuore tattico.

| Eroe | Ruolo | Colpo | Mossa piena (si carica colpendo) |
|---|---|---|---|
| Ottavia | Difensore | Ventaglio di bulloni a corto raggio | Scudo a lamelle che si apre davanti alla squadra |
| Soffiotto | Lanciatore | Ampolla di vetro fuso ad arco, lascia una pozza | Pioggia di gocce di vetro su un'area |
| Silfo | Esploratore | Doppio dardo veloce | Si "smonta" e si rimonta 6 m più in là, attraverso i nemici |
| Madre Ghisa | Guaritrice | Getto di vapore che cura gli alleati e scotta i nemici | Ricarica la molla di tutta la squadra |
| Cardano | Tiratore | Colpo lungo che rimbalza una volta sui muri | Specchio rotante che rimanda i colpi nemici |
| Pinna | Disturbatore | Bolle d'acqua che rallentano | Alza la marea in un'area: chi c'è dentro non può caricare la molla |

- **Modalità**:
  - **Il Carillon** (3v3): ogni squadra costruisce il proprio carillon portando ingranaggi sparsi; il nemico può rubarli dalla tua base. Vince chi completa per primo la melodia (8 pezzi).
  - **Acqua Alta** (3v3, al meglio di 3 round, 1 vita per round): ogni 30 s la marea sommerge le zone basse della mappa e lascia solo ponti e terrazze.
  - **Mascherata** (6 giocatori, tutti contro tutti): tutti hanno la stessa maschera e lo stesso colore; scopri chi è chi da come si muove e spara. Perfetta anche per il gioco locale a turni.
- **Durata**: 2–3 minuti.
- **Progressione**: "Brevetti" (livelli per eroe che sbloccano varianti estetiche e una seconda mossa passiva), "Botteghe" (rami di stile per l'interfaccia), "Libretto delle Commissioni" con incarichi settimanali offline.
- **Base**: `arena-royale-2` (loop, bot, risoluzione adattiva) + input di `brick-wilds`.
- **Dimensione**: media (6–8 settimane di lavoro a sessioni per la versione completa).
- **Rischio principale**: la meccanica della molla deve essere chiara in 10 secondi; serve un tutorial breve e una barra ben leggibile.

### 3.2 Ferrovento — Rissa sul Treno-Città

- **Gancio**: si combatte su un treno che attraversa un deserto di sale, e i vagoni si staccano durante la partita.
- **Mondo e look**: Ferrovento, ferrovia retrofuturista a vela e carbone. Low-poly con colori polverosi (ocra, ruggine, celeste), vento visibile come strisce di sabbia. Interfaccia come biglietti e orari ferroviari timbrati. Musica: percussioni metalliche e armonica.
- **Eroi**: Fochista Ruta (tank: pala di brace a cono; mossa: getta carbone che crea un muro ardente), Scambio (controllo: lancia leve che deviano proiettili; mossa: inverte i comandi del vagone nemico), Merla (assalto: due pistole a chiodi; mossa: si aggrappa al tetto e salta due vagoni), Capotreno Ilse (supporto: fischietto che cura; mossa: frena il treno e tutti scivolano in avanti), Ventaglio (cecchino: arpione; mossa: tira a sé un nemico).
- **Modalità**: **Lo Scambio** (controllare la leva cambia quale vagone viene agganciato, quindi la mappa), **Caldaia Bollente** (trasportare un nucleo che scotta chi lo tiene troppo a lungo fino alla propria locomotiva), **Ultimo Vagone** (2v2v2: dalla coda si stacca un vagone ogni 30 s).
- **Durata**: 2–3 minuti.
- **Progressione**: "Chilometri" per eroe, "Timbri" sul passaporto ferroviario che sbloccano livree.
- **Base**: `arena-royale-2`.
- **Dimensione**: media-grande.
- **Rischio**: arena che cambia forma, quindi i bot devono ricalcolare i percorsi spesso.

### 3.3 Serra Ribelle

- **Gancio**: i semi che lanci crescono in pochi secondi e diventano coperture, rampicanti o trappole: la mappa la costruite voi.
- **Mondo e look**: una serra gigante abbandonata dove attrezzi da giardino e spiritelli di seme hanno preso vita. Blender con materiali opachi tipo argilla e foglie traslucide, luce filtrata dai vetri. Interfaccia come etichette di vivaio scritte a mano. Musica: pizzicati e marimba.
- **Eroi**: Rastrello (tank: spazzata ad arco; mossa: solleva un muro di terra), Lumachina (controllo: bava che rallenta; mossa: guscio in cui rifugia un alleato), Spora (lanciatrice: nube che fa crescere funghi esplosivi), Annaffiatoio Gemma (supporto: cura e fa crescere più in fretta i semi alleati), Spina (assassina: scatto con aculei; mossa: si nasconde in un cespuglio che lei stessa crea).
- **Modalità**: **Innesto** (le squadre fanno crescere un tralcio, nodo dopo nodo, fino al vaso nemico; l'avversario può potarlo), **Quattro Stagioni** (la mappa cambia stagione ogni 45 s: in inverno gli stagni gelano e aprono strade, in autunno le foglie nascondono), **Potatura** (1 contro 3 bot: tu sei il giardiniere-boss).
- **Durata**: 3 minuti.
- **Progressione**: "Erbario" (collezione di semi sbloccati giocando), livelli per eroe con colori di fioritura.
- **Base**: `brick-wilds` (ha già coperture, erba alta che nasconde, elementi) oppure `arena-royale-2`.
- **Dimensione**: grande.
- **Rischio**: la geometria che cresce in partita pesa su telefoni lenti e complica l'IA.

### 3.4 Teatro di Carta

- **Gancio**: marionette di carta su un palcoscenico di cartone; le luci di scena decidono dove ci si vede e dove ci si nasconde nell'ombra.
- **Mondo e look**: un teatrino ambulante; personaggi come sagome di carta ritagliata (piani in Blender con bordi a contorno), fondali dipinti che cambiano a ogni atto. Pochissimi poligoni: ottimo sui telefoni lenti. Interfaccia come locandine e biglietti d'ingresso. Musica: fisarmonica e organetto.
- **Eroi**: Capitan Cartone (tank: colpo di spada di legno; mossa: si piega a fisarmonica e assorbe i danni), Strega di Velina (controllo: coriandoli che accecano), Ombrellaio (supporto: ombrello che fa ombra e cura chi sta sotto), Ritaglio (assassino: si appiattisce e scivola sotto le porte), Fumista (lanciatore: bombe di fuliggine), Suggeritrice (tiratrice: dalla buca lancia frecce di carta).
- **Modalità**: **Sipario** (le tende si chiudono dai due lati e restringono il palco; vince la squadra con più "applausi", guadagnati con colpi difficili e salvataggi), **Il Copione** (ogni round pesca una carta-regola: gravità ridotta, solo colpi di rimbalzo, luci spente…), **Il Burattinaio** (1 mano gigante contro 4).
- **Durata**: 2 minuti per atto, 3 atti.
- **Progressione**: "Repertorio" di atti e fondali, costumi di carta per eroe.
- **Base**: `arena-royale-2`.
- **Dimensione**: media.
- **Rischio**: il look a sagome piatte deve funzionare con la camera dall'alto (serve un'inclinazione forte della camera).

### 3.5 Isole di Creta

- **Gancio**: eroi di creta che perdono pezzi quando vengono colpiti: più piccoli, più veloci, più fragili.
- **Mondo e look**: arcipelago sospeso nel cielo, vento che spinge. Blender con materiale argilla e impronte di dita visibili; animazione a scatti stile passo-uno. Interfaccia come tavolette d'argilla incise. Musica: ocarine e tamburi di terracotta.
- **Eroi**: Mattone (tank che si ricompatta raccogliendo argilla), Vasaia Neve (supporto: modella alleati per ridare massa), Fionda (tiratore), Ciottolo (assalto rotolante), Argilla Viva (controllo: crea pozze molli dove si affonda).
- **Modalità**: **Ponti di Terra** (costruisci ponti verso le isole con i punti), **Raffica** (il vento cambia direzione ogni 20 s; chi cade dal bordo perde massa, non la vita), **Fornace** (3v3 dove il centro cuoce chi resta fermo e lo rende duro ma lento).
- **Durata**: 2–3 minuti.
- **Progressione**: "Smalti" e "Cotture" cosmetiche, livelli per eroe.
- **Base**: `arena-royale-2`.
- **Dimensione**: media.
- **Rischio**: cambiare la scala degli eroi in partita complica collisioni e leggibilità.

### 3.6 Notte del Faro

- **Gancio**: arena al buio dove ogni squadra vede solo ciò che la sua lanterna illumina.
- **Mondo e look**: un borgo di pescatori su una scogliera durante una notte di nebbia; lanterne colorate e fari. Blender low-poly con molte luci puntiformi finte (texture emissive), bloom leggero. Interfaccia come carte nautiche. Musica: archi bassi e campane di boa.
- **Eroi**: Guardiano Oreste (porta la lanterna grande: tank e fonte di luce), Sardina (assalto veloce), Nebbia (si vede solo da vicino), Retina (controllo: getta reti), Bussola (supporto: segna i nemici per 3 s).
- **Modalità**: **Accendi i Fuochi** (accendere bracieri sposta la linea della nebbia), **Naufragio** (recuperare casse dal mare mentre sale la marea), **Ultima Lanterna** (eliminazione a round; la lanterna di chi cade si spegne).
- **Durata**: 3 minuti.
- **Progressione**: "Diario di bordo" con livelli per eroe e colori di lanterna.
- **Base**: `arena-royale-2`.
- **Dimensione**: media.
- **Rischio**: il buio sul telefono, con luce solare, rischia di non leggersi; servono contorni forti.

### Riepilogo

| # | Titolo | Idea in una riga | Base | Dimensione | Rischio |
|---|---|---|---|---|---|
| 1 | Vetralia — Automi a Carica | Automi a molla: fermati per ricaricare | arena-royale-2 + input brick-wilds | media | chiarezza della molla |
| 2 | Ferrovento | Rissa su un treno che perde vagoni | arena-royale-2 | medio-grande | IA su mappa che cambia |
| 3 | Serra Ribelle | I semi diventano coperture | brick-wilds o arena-royale-2 | grande | prestazioni |
| 4 | Teatro di Carta | Marionette, luci e ombre di scena | arena-royale-2 | media | camera e leggibilità |
| 5 | Isole di Creta | Chi viene colpito perde massa | arena-royale-2 | media | collisioni |
| 6 | Notte del Faro | Vedi solo ciò che illumini | arena-royale-2 | media | leggibilità al sole |

---

## 4. Raccomandazione

**Concetto: 1, Vetralia — Automi a Carica.** È il più diverso dagli altri giochi del genere (la risorsa "molla" cambia il ritmo), sfrutta ciò che ti piace (modelli Blender di metallo e vetro, tanti colpi diversi, difficoltà), si adatta bene al telefono (fermarsi a caricare è un gesto semplice) e ha un'identità italiana inventata ma riconoscibile.

**Base: `arena-royale-2`**, portata a una 1.0 con il nuovo gioco al suo interno (nuovo nome, nuovo id, redirect dal vecchio indirizzo), riutilizzando:

- da `arena-royale-2`: loop di gioco, bot, risoluzione adattiva, pausa, statistiche, struttura PWA (190 KB: molto leggera);
- da `brick-wilds`: la logica di `InputManager` (stick fluttuanti, arco di mira, mancini, scala HUD), riscritta in JS;
- la pipeline "script Blender → GLB" seguendo lo schema già usato in altri giochi del repository.

Alternativa: se scegli di **rinominare e rifare** `brawl-stars` (§2), il suo motore ha già squadre, bot con ruoli, sistema di abilità e test, e la Fase 1 si accorcerebbe; in quel caso Vetralia potrebbe sostituire del tutto quel contenuto. Senza il tuo via libera su quel punto, resto su `arena-royale-2`.

> **Stato, 22 dicembre 2026:** scelto il concetto 1. La Fase 1 è in `games/vetralia` (0.1.0), in una cartella nuova: `arena-royale-2` non è stato toccato e il redirect non serve più. I modelli Blender dei primi tre eroi, previsti in Fase 2, sono già dentro. La Fase 2 (Madre Ghisa, Cardano, Pinna, animazioni, vetro e vapore) è nella 0.2.0.

### Fasi

1. **Fase 1 — prima versione giocabile** (1–2 sessioni): una mappa ("La Fornace"), 3 eroi (Ottavia, Soffiotto, Silfo), modalità *Il Carillon* 3v3 contro bot, meccanica della molla, stick fluttuanti e mancini, 3 difficoltà. Da scrivere ex novo: **IA di squadra** (ruoli, ritirata, presa e furto degli ingranaggi), perché nessuna base candidata la ha nella forma giusta. Test di logica, prova in Playwright su viewport telefono.
2. **Fase 2 — eroi**: gli altri 3 eroi, modelli Blender definitivi con animazioni, effetti di vetro e vapore.
3. **Fase 3 — modalità**: *Acqua Alta*, *Mascherata*, 2 mappe in più, gioco locale su un solo telefono (Mascherata a turni) e su due dispositivi vicini come passo opzionale.
4. **Fase 4 — progressione**: Brevetti, Libretto delle Commissioni, salvataggio locale con esportazione.
5. **Fase 5 — rifinitura**: tutorial di 30 secondi, musica, accessibilità (contrasti, daltonici, vibrazione), ottimizzazione su telefono vero, catalogo e changelog.

### Multigiocatore online: cosa servirebbe

GitHub Pages serve solo file statici: **non può far giocare persone tra loro in tempo reale**. Quindi si parte da bot e gioco locale. Più avanti, come passo facoltativo:

- **Peer-to-peer (WebRTC)**: i telefoni si parlano direttamente, ma serve comunque un piccolo **server di segnalazione** per farli incontrare e spesso un **server TURN** per le reti che bloccano il collegamento diretto. Il TURN ha un costo reale di traffico. Barare è facile perché nessuno controlla le regole.
- **Server autorevole** (un piccolo server Node o simile su un hosting a pagamento): calcola la partita al posto dei telefoni, è più giusto e più protetto, ma ha costi mensili, va mantenuto e aggiornato.
- **Privacy**: in entrambi i casi dati dei giocatori (indirizzo IP, nome scelto, partite) escono dal telefono; servirebbe un'informativa e attenzione ai minori.
- Consiglio: prima rendere il gioco divertente contro i bot; decidere sull'online solo dopo.
