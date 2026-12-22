# Twin Spark Saga 0.8 — design in una pagina

**Idea:** Nib e Tock sono legati da una *scintilla*. Ognuno ha un verbo suo; il gioco premia chi li fa lavorare **in coppia**, non a turno.

## Meccanica centrale: il Legame (Link)
- **Nib — Calcio a molla / SPRING KICK** (A, A): due rimbalzi a tempo. Lascia il nemico **STORDITO** (*staggered*).
- **Tock — Tiro magnetico / MAGNET PULL** (B): strattone a tempo. Lo lascia **CARICO** (*charged*).
- Se l'altro gemello colpisce un nemico segnato, scatta un **LINK!**: danno ×1,5, segno consumato, +2 LINK e +8 Scintilla. Ordine e bersaglio diventano la vera scelta tattica di ogni round.
- L'indicatore **LINK** (0–10) sostituisce i vecchi "BP" e paga le Arti gemelle (Combo ingranaggi, Tempesta d'ingranaggi, Assalto Clockstar). Le Arti gemelle e lo Scoppio scintilla non segnano e non fanno LINK.
- **Difesa a due:** gli attacchi doppi dei nemici chiedono un tasto a ciascun gemello. Se il compagno para, il colpo diventa un contrattacco.
- **Nel mondo:** A = Nib rimbalza, B = Tock attira gli oggetti di metallo. Le serrature gemelle vogliono entrambi i tasti entro 5 s.

## Ritmo e difficoltà
- **Rilassata** (finestre +35%, danni nemici −30%), **Normale**, **Difficile** (finestre −20%, danni +25%). Si cambia in ogni momento, anche a partita in corso. Le modalità sfida restano.
- Tutorial in 4 tappe: Calcio, Difesa, Tiro magnetico, LINK.
- Ogni boss ha un trucco da coppia. Esempio: **Copper Cap** ha uno scudo che va tolto con l'Attrazione prima che il Calcio faccia danno pieno. Al 50% di vita il boss entra in fase 2.
- **Finale:** sequenza illustrata con epilogo, statistiche della partita e titoli di coda; sblocca il Nuovo Gioco+.

## Lingue
Italiano e inglese. Si sceglie al primo avvio (in automatico dalla lingua del telefono) e si cambia dalle Impostazioni.

## Grafica 2.5D
*(Stato a fine lavoro: parallasse in battaglia su tre livelli — fondale, personaggi, particelle in primo piano — e opzione "movimento ridotto"; i fondali sono ancora un'unica immagine dipinta, non livelli separati.)*

Il gioco resta su un piano 2D, con modelli Blender renderizzati in sprite 3× (luce da studio, cavity, ombra morbida, contorno), girati di tre quarti verso la linea di battaglia. Ci sono fotogrammi di riposo, camminata, azione, colpito ed esultanza. I fondali hanno livelli in parallasse e particelle d'ambiente, e c'è l'opzione "movimento ridotto".

**Confronto sulla stessa scena di battaglia** (2 eroi + 3 nemici, 844×390 @2×, Apple M1, Playwright headless):

| | 3D in tempo reale (three.js) | Sprite pre-renderizzati (scelti) |
| --- | --- | --- |
| JS in più | 156 KB gz | 0 |
| Modelli | ~0,9 MB GLB per 5 personaggi | 106 KB WebP per tutti i 27 personaggi |
| CPU per frame, WebKit | 1,23 ms | 0,33 ms |
| CPU per frame, Chromium 4× lento | 2,44 ms (12 fps col rendering software) | 0,54 ms (60 fps) |

Gli sprite pesano 10 volte meno, costano 4 volte meno di CPU e lasciano intatti tutti gli effetti 2D che esistono già. Il 3D in tempo reale renderebbe più fluide le rotazioni di camera, ma qui la camera non ruota.

## Musica
Colonna sonora originale sintetizzata in tempo reale:
- un tema per ogni zona, più battaglia, boss, boss finale e finale;
- frasi di 64 passi con sezioni A/B;
- strati che seguono l'azione: esplorazione, nemico vicino, battaglia, vita bassa, boss in fase 2;
- loop puliti, volumi separati per Musica ed Effetti.

## Telefono
- Layout verticale vero: scena in alto, comandi in basso, vista del mondo più grande.
- Pulsanti con dimensione regolabile e modalità mancini; zone sicure (notch).
- Pausa quando l'app va in background; audio sbloccato anche su iOS.
- Passo fisso a 60 Hz con interpolazione e qualità automatica.

## Domanda per te
La cartella e l'indirizzo restano `games/bros-saga-pwa/`. Rinominarla in `twin-spark-saga` toglierebbe l'ultimo richiamo alla serie originale, ma farebbe smettere di funzionare le icone già installate sulla schermata Home e i link salvati; i salvataggi invece restano. **Per ora non la rinomino:** dimmi se preferisci farlo.
