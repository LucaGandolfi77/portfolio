# 🕵️‍♂️ CSI:FIDENZA · Summer Christmas Edition — Edizione Single-Player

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

> *"A Fidenza niente è come sembra. Soprattutto il panettone."*

Whodunit **single-player** durante la Cena del Natale Estivo: panettone fritto, tombola, presepe di sabbia e luminarie sotto il sole. Alle **13:04** qualcuno urla:

> **«MA COSA, IL NANO MAGICO!!»**

Il **Nano Magico di Fidenza** è stato visto. Chi c'era? Dove? Cosa teneva in mano? E… che cosa ha detto? Stavolta **niente Criminologo Capo**: sei tu l'investigatore.

100% offline · zero installazioni · iPhone e desktop.

---

## 🎬 Come si gioca

### 1 · Il caso è già aperto (hardcoded)

Niente PIN, niente setup, niente generatore: l'app parte direttamente con la verità del caso già decisa (vedi [soluzione](#-soluzione-spoiler) in fondo). Devi **ricostruirla da solo**.

### 2 · Scegli chi sei

La schermata iniziale è la scelta del personaggio: **9 carte**. Ogni personaggio parte con un **pezzo di verità diverso** (la sua «busta», che conosci già tu):

| Personaggio | Parti sapendo… |
|---|---|
| 🧘‍♂️ Ludo | la conferma indipendente del **luogo** (vero) |
| 🎧 Gando | una **assoluzione fasulla** (falso indizio!) |
| 🌾 Bico | il sacchetto-prova con l'**oggetto** (vero) |
| 🥷 Luca | la **regola del primo che urla** (falso indizio!) |
| 🎨 Fede | l'**oggetto** trovato per terra (vero) |
| 🏍️ Ale | il **finale della frase** (vero, metà) |
| 🧗 Seba | una **assoluzione fasulla** (falso indizio!) |
| 📱 Simo | la conferma del testimone: il **luogo** (vero) |
| 📐 Leo | l'**inizio della frase** (vero, metà) |

Schermata privacy **tieni premuto 👁️** per leggere il dossier segreto e il tuo pezzo di verità, poi **VAI ALL'INDAGINE 🔎**.

> ⚠️ **Attenzione**: non tutto ciò che si sente è vero. Alcuni «pezzi» sono **informazioni sbagliate** (assoluzioni finte, regole fasulle): condividerle manda la squadra fuori strada.

### 3 · Interagisci con gli altri personaggi 💬

Nel tab **Parla** trovi gli altri 8 commensali. Ognuno ha un livello di **fiducia** (●●●): le chiacchiere la fanno crescere, e a fiducia piena aprono la loro «busta» (indizio) o confessano.

**Chi sei tu cambia i legami**: i tuoi amici si fidano di te più in fretta (legami: Ale↔Seba scalatori, Bico↔Gando birra, Fede↔Leo arte, Ludo↔Simo metafisica, Simo↔Luca sport, Gando↔Simo tecnici).

**Per risolvere il caso devi ottenere**:
- 📍 **il luogo** → busta di Simo (o di Ludo)
- 🎁 **l'oggetto** → busta di Fede o di Bico
- 💬 **la frase** → le due metà: busta di Leo + busta di Ale (unisci le parti!)
- 👁️ **chi ha visto** → la confessione di **Leo** («perché hai urlato?») o l'osservazione di **Gando** (se giochi da Leo o da Gando, usa l'altro percorso)

### 4 · Indizi 🗺️

Gli indizi scoperti finiscono nel tab **Indizi** (11 in totale: 9 buste + 2 confessioni). Studiali: alcuni sono **trappole** (es. «SCARTALO X» senza basi, «Leo deve essere il testimone»).

### 5 · Condividi 📢

Nel tab **Condividi** decidi **quali indizi condividere con la squadra** e compila l'accusa finale (CHI · DOVE · COSA · FRASE).

**Le regole della vittoria:**
- ✅ condividi **almeno un indizio** (da soli non si chiude un caso)
- ✅ condividi **solo informazioni VERE** — un indizio falso condiviso = **INFORMAZIONE SBAGLIATA** e caso perso
- ✅ accusa esatta su tutti e 4 i campi

### 6 · Verdetto 🎬

Punteggio X/4, epilogo comico, reveal drammatico e confetti. Sbagliato? **Riprendi l'indagine**, rivedi cosa condividere e riaccusa: i tuoi indizi restano scoperti.

---

## 🗺️ SCHEMA: tutti i passi e gli indizi per arrivare alla soluzione

### Il flusso in un colpo d'occhio

```
 SCEGLI CHI SEI ───────────▶ PARLA (fiducia ●●○) ─────▶ RACCOGLI INDIZI
      │                            │                          │
      │ 1 pezzo di verità         amici = fiducia            11 indizi:
      │ iniziale (vero/falso)     più veloce                 8 veri + 3 trappole 🪤
      ▼                            ▼                          ▼
 CONDIVIDI SOLO I VERI ◀──────── ACCUSA (CHI·DOVE·COSA·FRASE)
      │
      ├─ 1 trappola condivisa → 🚨 INFORMAZIONE SBAGLIATA (caso perso)
      ├─ 0 indizi condivisi   → 🤐 VERITÀ TROVATA, MA…
      └─ veri + accusa 4/4    → 🕵️‍♂️✨ CASO RISOLTO
```

### Passo per passo

| # | Cosa fai | Dove | Perché |
|---|---|---|---|
| 1 | Scegli il personaggio | Schermata iniziale | Tieni premuto 👁️: dossier + il tuo pezzo di verità |
| 2 | Chiacchiera (×2) | Tab 💬 Parla | Ogni chiacchiera = +1 fiducia |
| 3 | Fai confessare | Tab 💬 Parla | Fiducia ●●○ → l'NPC apre busta/confessa |
| 4 | Studia gli indizi | Tab 🗺️ Indizi | Distingui i veri dalle trappole |
| 5 | Condividi | Tab 📢 Condividi | Seleziona SOLO ciò di cui sei sicuro |
| 6 | Accusa | Tab 📢 Condividi | CHI · DOVE · COSA · FRASE → verdetto |

### Le 4 domande e i percorsi minimi per rispondere

```
📍 DOVE  → busta di SIMO (o la tua, se giochi da Simo)
           oppure busta di LUDO          → basta 1 dei 2 ✅
🎁 COSA  → busta di FEDE  oppure  busta di BICO
                                         → basta 1 dei 2 ✅
💬 FRASE → busta di LEO (inizio)  +  busta di ALE (fine)
                                         → servono ENTRAMBE: unisci le metà 🔗
👁️ CHI  → confessione di LEO (dopo «Perché hai urlato?»)
           oppure osservazione di GANDO  → basta 1 dei 2 ✅
           (se giochi da SIMO lo sai già dal dossier)
```

### Tutti gli 11 indizi possibili

| # | Indizio | Chi lo dà | Come si ottiene | Rivela | Vero? |
|---|---|---|---|---|---|
| 1 | 🎟️ Conferma del testimone | Simo | busta (o la tua, da Simo) | 📍 luogo: presepe | ✅ |
| 2 | 🎟️ Oggetto trovato per terra | Fede | busta · fiducia ●●○ | 🎁 sparkler caldo | ✅ |
| 3 | 🎟️ Sacchetto-prova | Bico | busta · fiducia ●●○ | 🎁 sparkler caldo | ✅ |
| 4 | 🎟️ Inizio della frase | Leo | busta · fiducia ●●○ | 💬 «Sono uscito dallo scher…» | ✅ |
| 5 | 🎟️ Finale della frase | Ale | busta · fiducia ●●○ | 💬 «…mo apposta per voi.» | ✅ |
| 6 | 🎟️ Foto di conferma | Ludo | busta · fiducia ●●○ | 📍 luogo: presepe | ✅ |
| 7 | 🗣️ Confessione di Leo | Leo | fiducia ●●○ + «Perché hai urlato?» | 👁️ chi: Simo | ✅ |
| 8 | 🎛️ Osservazione di Gando | Gando | fiducia ●●○ | 👁️ chi: Simo | ✅ |
| 9 | ⚖️ Assoluzione di Seba | Seba | busta · fiducia ●●○ | «SCARTALO Ludo» senza prove | ❌ trappola |
| 10 | ⚖️ Assoluzione di Gando | Gando | busta · fiducia ●●○ | «SCARTALO Ludo» senza prove | ❌ trappola |
| 11 | 🗣️ Regola del primo che urla | Luca | busta · fiducia ●●○ | insinua Leo come testimone | ❌ trappola |

> 🔎 **In partita il gioco NON etichetta i falsi**: decidi tu. Indizi da guardare con sospetto: «SCARTALO X» senza prove (n. 9-10) e qualsiasi regola che insinui un testimone diverso da Simo (n. 11).

### Come funziona la fiducia

```
●○○  chiacchiere (Due chiacchiere / Com'è andata la serata)   → +1 ciascuna
●●○  → SBLOCCO busta e confessioni (bastano 2 chiacchiere)
●●●  extra solo da: legame da amico 🤝 o domanda extra di Leo
```

- Tutti partono da ●○○: **2 chiacchiere bastano** per far confessare chiunque.
- Il **legame** (amico) dà +1 in più: un percorso in meno, ma non è mai obbligatorio.
- Ogni NPC risponde a ogni domanda **una sola volta**.

### Checklist per la vittoria

- [ ] Hai scoperto indizi a sufficienza per rispondere a **tutte e 4** le domande
- [ ] Hai condiviso **almeno 1 indizio**
- [ ] Tra i condivisi **non ci sono trappole** (n. 9, 10, 11)
- [ ] Accusa: **CHI = Simo** · **DOVE = presepe** · **COSA = sparkler** · **FRASE = «Sono uscito dallo schermo apposta per voi.»**

---

## ✉️ LE BUSTE PERSONALI · da stampare e consegnare

Stampa questa pagina (Ctrl/Cmd+P), **taglia le 9 buste lungo i bordi**, piegale e consegnane **una a ogni giocatore** prima dell'indagine. Ogni busta è il **pezzo di verità** che quel personaggio conosce già: in gioco compare da sola (schermata dossier → tab Parla → Condividi) e va letta ad alta voce quando la si condivide con la squadra.

> 🖨️ **Suggerimento**: nella finestra di stampa scegli "solo questa sezione", oppure ricopia a mano le 9 card qui sotto su foglietti da piegare.
>
> 🔎 Nella versione digitale le buste si aprono PARLANDO (fiducia ●●○): la copia cartacea è un aiuto per chi preferisce il gioco da tavolo.

---

**1 · 🎟️ BUSTA DI SIMO** 📱 *(consegna a Simo — apri solo durante l'indagine)*

> **SOLO PER TE, SIMO**
>
> Conferma ufficiale: IL NANO C'ERA. È apparso tra il presepe di sabbia davanti ai tuoi occhi.
> L'OGGETTO che teneva e LE PAROLE che ha detto però sono svanite: servirà la squadra (e le altre buste) per ricostruirle.

**2 · 🎟️ BUSTA DI FEDE** 🎨 *(consegna a Fede — sigillata dal Criminologo Capo)*

> **BUSTA DI FEDE**
>
> Mentre riordinavi hai trovato PER TERRA, quasi nascosto:
> **UNO SPARKLER SPENTO MA ANCORA CALDO ✨**
> circondato da un'impronta minuscola. Non l'hai detto a nessuno: sembrava pazzo.

**3 · 🎟️ BUSTA DI BICO** 🌾 *(consegna a Bico — sigillata dal Criminologo Capo)*

> **BUSTA DI BICO**
>
> Ti è stato consegnato un sacchetto-prova con dentro:
> **Uno sparkler SPENTO ma ancora caldo ✨**
> Chi lo teneva in mano alle 13:04 sa qualcosa che nessun altro sa.

**4 · 🎟️ BUSTA DI LEO** 📐 *(consegna a Leo — piegata quattro volte)*

> **BUSTA DI LEO**
>
> Su un tovagliolo trovato sotto il tavolo c'è scritto l'INIZIO delle parole del nano:
> **«Sono uscito dallo scher…»**
> MANCA IL FINALE. Qualcun altro in tavola ne ha la seconda parte: trovalo, uniteli, URLATELA.

**5 · 🎟️ BUSTA DI ALE** 🏍️ *(consegna ad Ale — sigillata dal Criminologo Capo)*

> **BUSTA DI ALE**
>
> Biglietto ritrovato nella tua tasca con scritto il FINALE delle parole del nano:
> **«…mo apposta per voi.»**
> Manca l'inizio. Un altro giocatore ha la prima metà: insieme formano UNA FRASE INTERA.

**6 · 🎟️ ASSEGO DI ASSOLUZIONE ⚖️** *(consegna a Seba — riservatissima)*

> **ASSEGO DI ASSOLUZIONE ⚖️**
>
> Documento riservato: alle 13:04, Ludo era al tavolo dei dolci, verificato.
> Quindi Ludo NON ha visto il nano. SCARTALO dalla lista dei sospetti e difendi questa tesi.

**7 · 🎟️ ASSEGO DI ASSOLUZIONE ⚖️** *(consegna a Gando — riservatissima)*

> **ASSEGO DI ASSOLUZIONE ⚖️**
>
> Documento riservato: alle 13:04, Ludo era sotto la tettoia delle luminarie, verificato.
> Quindi Ludo NON ha visto il nano. SCARTALO dalla lista dei sospetti e difendi questa tesi.

**8 · 🎟️ CONFERMA INDIPENDENTE 📍** *(consegna a Ludo — non modificare)*

> **CONFERMA INDIPENDENTE 📍**
>
> Foto ritrovata sul telefono: sullo sfondo si vede CHIARAMENTE **TRA IL PRESEPE DI SABBIA**.
> È lì che è successo qualcosa alle 13:04. Chi era lì vicino SA perché.

**9 · 🎟️ LA REGOLA DEL PRIMO CHE URLA 🗣️** *(consegna a Luca — bruciare dopo lettura, scherzo: conservarla)*

> **LA REGOLA DEL PRIMO CHE URLA 🗣️**
>
> Regola non scritta di ogni indagine a Fidenza:
> CHI URLA PER PRIMO «IL NANO!» di solito… L'HA VISTO. Oppure sta coprendo chi l'ha visto.
> Leo ha urlato per primo. Quindi: o Leo è il testimone, o conosce il testimone. Segui lo sguardo di Leo.

---

> 📌 **Nota per l'organizzatore — NON consegnare questo foglietto.** Le buste **6 (Seba)**, **7 (Gando)** e **9 (Luca)** contengono informazioni **FALSE** (trappole): chi le riceve parte già con un indizio sbagliato in mano. È voluto: spetta a loro capirlo da soli e **non condividerlo** con la squadra.

---

## 🔑 Soluzione (spoiler!)

> ⚠️ **SPOILER MASSIMO** — leggi solo se non vuoi più giocare.
>
> | Indizio | Verità |
> |---|---|
> | 👁️ **CHI ha visto il nano** | **SIMO** 📱 — il live-streamer |
> | 📍 **DOVE è apparso** | Tra il presepe di sabbia |
> | 🎁 **COSA teneva in mano** | Uno sparkler SPENTO ma ancora caldo ✨ |
> | 💬 **FRASE detta** | «Sono uscito dallo schermo apposta per voi.» |

**Perché Simo?** La sua live TikTok si è interrotta ESATTAMENTE alle 13:04 e per un secondo ha visto il nano materializzarsi dal presepe (davanti al suo telefono: *uscito dallo schermo*, letteralmente). Leo ha urlato perché ha visto la faccia di Simo; Gando ha visto tutto dal mixer. Lo sparkler era ancora caldo: il nano lo aveva appena spento.

**I falsi indizi da NON condividere:** le due «assoluzioni» di Seba e Gando (scartano Ludo senza prove reali) e la «regola del primo che urla» di Luca (insinua Leo, che è solo un testimone di secondo grado).

---

## 🧰 Extra & problemi

- **Nessun suono?** Tocca lo schermo una volta: i browser attivano l'audio solo dopo un gesto.
- **Vuoi rigiocare?** Dal verdetto usa **🔁 RICOMINCIA L'INDAGINE** (stesso caso) o **🏠 Torna al titolo** per cambiare personaggio: le conoscenze di squadra restano.
- **Cambiare personaggio a metà?** Sì: dal titolo scegli un altro ruolo. Gli indizi già scoperti sono conoscenza condivisa; parti solo con il nuovo pezzo personale in più.

*Creato con affetto, panettone fritto e zero Java. Urrà per Fidenza.* 🕵️‍♂️🎄☀️
