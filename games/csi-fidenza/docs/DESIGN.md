# Voci di Nebbia — design in una pagina

*Titolo di lavoro. La cartella resta `games/csi-fidenza/` finché non scegli il titolo.*

## Titolo

| Proposta | Perché |
|---|---|
| **Voci di Nebbia** *(consigliato)* | "Voci" sono sia le chiacchiere del paese sia le testimonianze; la nebbia è la Bassa. In inglese: *Voices in the Fog*. |
| Si Dice | Breve, ironico, è proprio il meccanismo. Meno atmosfera. |
| Prova Contraria | Suona da tribunale; perde il paese. |
| Il Paese Sa | Bello, ma sembra un dramma più che un'indagine. |
| Sotto i Portici | Atmosfera, ma non dice che è un giallo. |

Sottotitolo: *Indagini scientifiche a Fidenza*. Niente sigle, niente occhiali da sole, niente battute a effetto.

## L'idea centrale: "si dice" contro "si prova"

A Fidenza tutti sanno tutto, prima di te. Ogni caso arriva già **con un colpevole**: quello che dice il paese. Il gioco è separare le voci dai fatti.

- **Voci**: le raccogli al bar, in piazza, dai testimoni. Ogni voce è una carta con chi l'ha detta e quanti la ripetono. Una voce non entra mai in bacheca: va **confermata o smentita** da una prova fisica o da un'analisi.
- **Ore**: un'indagine dura una giornata (dalle 8 alle 20). Perquisire un luogo, analizzare un campione, parlare con qualcuno: tutto costa ore. La luce cambia con l'ora, la nebbia si alza e scende.
- **Fiducia**: ogni persona ti apre, ti tiene a distanza o si chiude. Puoi chiedere con garbo (lento, non costa), andare diretto (rende di più, può offendere) o **mostrare un fatto confermato** (funziona sempre, e chi è innocente si fida di più). Ripetere una voce non verificata a qualcuno è comodo ma alza il **chiacchiericcio** del paese: le persone ti evitano e alcune prove facoltative spariscono.
- **Memoria del paese**: la fiducia passa da un caso all'altro. Chi hai trattato bene ti aiuta dopo; chi hai accusato ingiustamente no.

## Un caso, passo per passo

1. **Sopralluogo** in una scena 3D esplorabile: ruoti, zoomi, tocchi i punti d'interesse, prendi il campione con lo strumento giusto (tampone, nastro, calco, foto). Gli oggetti si esaminano da vicino, in mano.
2. **Laboratorio** (il furgone-laboratorio dietro la stazione): quattro attività brevi, sempre le stesse ma con dati diversi — confronto al microscopio, cromatografia, luce radente e polveri, confronto di calchi e battistrada. Ogni risultato conferma o smentisce una voce.
3. **Interrogatori**: volti leggibili, gesti, risposte che cambiano con la fiducia e con ciò che hai provato.
4. **Bacheca**: fatti confermati collegati con il filo rosso al colpevole e a tre domande: **Come, Occasione, Perché**.
5. **Accusa**: scegli il colpevole e un fatto per ognuna delle quattro domande. Se sbagli, l'innocente resta segnato in paese, la squadra perde credibilità (3 punti in tutto il gioco) e il caso si riapre con meno ore. A zero credibilità la storia arriva comunque alla fine, ma con l'epilogo amaro.

**Regola anti-vicolo cieco**: le prove necessarie restano sempre raggiungibili finché hai ore; chi si è chiuso riparla davanti a un fatto confermato. Se le ore finiscono, la PM chiede le conclusioni e accusi con quello che hai. Un validatore automatico lo dimostra per ogni caso.

## I casi (filo leggero: i bigliettini anonimi)

In ogni caso la voce più cattiva nasce da un bigliettino infilato nel giornale del bar.

1. **La forma che manca** *(tutorial)* — autunno, alba nella nebbia. Spariscono otto forme stagionate da una piccola latteria di campagna. Il paese accusa il mungitore arrivato da fuori.
2. **Lettere alle violette** — inverno, luci di Natale in piazza. Lettere anonime contro la direttrice di un coro amatoriale.
3. **Fienile d'agosto** — notte d'estate, afa. Brucia il fienile di una corte; "l'ha fatto il vecchio per l'assicurazione".
4. **Nebbia sulla Via Emilia** *(finale)* — novembre, nebbia fitta. Un ciclista investito (ferito, si salva). Si scopre chi scrive i bigliettini e perché. Due epiloghi, che dipendono da credibilità e fiducia.

Persone, locali, aziende e reati sono **inventati**. Piazza del Duomo, Via Emilia, stazione, Stirone e campagna fanno solo da sfondo: nessun reato avviene in luoghi o istituzioni reali.

## Squadra e voci

- **Agnese** (tu), biologa forense, torna da Bologna dopo dodici anni. Frasi corte, ironia asciutta. In paese è ancora "la figlia della Ines".
- **Corrado**, ispettore, 58 anni, conosce il nonno di tutti. Caldo, divaga, parla per metafore di cucina, tende a credere alle voci.
- **Tecla**, 67 anni, ex prof di chimica, volontaria nel laboratorio. Ti insegna il mestiere (è lei il tutorial). Proverbi, chiama tutti "ragazzo".
- **Zelinda**, del bar sotto i portici: la "radio" del paese. Domande retoriche, sa sempre una cosa in più.

## Tono

Giallo di provincia, caldo e un po' malinconico, con ironia di carattere (non battute a effetto). Violenza mai mostrata. Metodi forensi plausibili; le semplificazioni sono spiegate in una scheda "Come funziona davvero" dopo ogni analisi.

## Grafica

Scene 3D low-poly modellate in Blender da script riproducibili: personaggi con teste grandi, occhi, sopracciglia e bocca che cambiano espressione, gesti (braccia conserte, mano al mento, spallucce, indicare). Palette "nebbia e terracotta": mattone, ocra, verde pioppo, grigio-azzurro della nebbia, luci calde dei lampioni. Nebbia volumetrica finta, stagioni e ore del giorno. UI da fascicolo d'archivio: carta, graffette, filo rosso. Qualità automatica per telefoni di fascia media, movimento ridotto, versione 2D di riserva senza WebGL.

## Suono

Musica originale generata nel browser: valzer lento da fisarmonica sintetica per il paese, pad elettronico per il laboratorio, campane lontane nella nebbia, un sussurro quando arriva una voce. Nessun file audio esterno.

## Altro

Tre difficoltà (ore e aiuti diversi), aiuti facoltativi, salvataggio automatico, impostazioni, italiano e inglese. Il vecchio salvataggio non è compatibile: si conserva solo l'impostazione "muto".
