# DUAT 1.0: il progetto in una pagina

## Cosa ho trovato nella 0.1.0

| Punto | Misura o osservazione | Giudizio |
| --- | --- | --- |
| Prestazioni | 500–900 draw call per fotogramma (viale di Isfet: 900) | Troppe per un telefono |
| Memoria | Le geometrie di un regno non vengono mai liberate, nemmeno a ogni morte | Rischio di chiusura su iPhone |
| Ritmo | Con tocchi simulati: dalla riva al fondo del colonnato in 58 secondi, zero morti | I regni sono corridoi, si corre oltre |
| Difficoltà | Un giocatore automatico semplice vince 20 volte su 20 contro ogni nemico provato; lo sciacallo dura 2 secondi | I nemici non fanno in tempo a esistere |
| Personaggi | Pezzi rigidi incernierati, senza scheletro | Sembrano robot giocattolo |
| Mondo | Nessuna texture di pietra, stessa luce beige in due regni su quattro | Vuoto e ripetitivo |
| Tocco | Otto bottoni; la barra del boss passa sotto «Attack»; il giocatore copre il boss in verticale | Da rifare |
| Camera | Finito l'aggancio, si resta a guardare un muro | Da rifare |
| Lingua | Solo inglese | Manca l'italiano |

## Decisione

**Tengo** la simulazione del combattimento, il peso del cuore, la bilancia fisica, il Senet, i dialoghi e Behemoth: funzionano e sono testati.
**Rifaccio** modelli, animazioni, ambienti, livelli, camera, comandi, interfaccia, musica.
**Riorganizzo** la logica dell'avventura fuori dalla grafica, così un giocatore automatico può finire ogni regno, fino a ogni finale, nei test.

## I dodici cancelli: dal tramonto all'alba

Sei regioni da due ore ciascuna, caricate quando servono. La luce segue la notte del Sole.

| Ora | Luogo | Idea di gioco | Luce |
| --- | --- | --- | --- |
| I | La Riva d'Occidente | Imparare; traghettatore e giudice | Tramonto d'oro |
| II | Il Colonnato di Isfet | Raffiche di sabbia: ripararsi dietro le colonne. Boss | Ambra, tempesta |
| III | Le Paludi di Wernes | Papiri alti, agguati, lucciole che indicano la via | Crepuscolo verde |
| IV | Il Tempio Sommerso di Sobek | Chiuse che alzano e abbassano l'acqua. Boss | Luna sull'acqua |
| V | Le Sabbie di Rosetau | Sabbie mobili e barca-serpente | Notte blu |
| VI | L'Officina degli Ushabti | Stampi che risvegliano servitori. Boss | Fornaci |
| VII | La Piramide Incompiuta | Specchi di luce e blocchi da spingere | Buio e raggi |
| VIII | La Casa di Thoth | Ponti di stelle sotto il corpo di Nut. Boss | Lapislazzuli |
| IX | Le Terrazze delle Due Verità | Le 42 confessioni; boss facoltativo | Prima dell'alba |
| X | Il Lago di Fuoco | Getti di fiamma, usabili contro i nemici | Rosso |
| XI | Le Spire di Apep | Difendere la barca di Ra. Boss | Eclissi |
| XII | La Sala della Bilancia | La pesatura e l'uscita all'alba | Alba |

## Come lo costruisco

1. **Fondamenta**: salvataggi vecchi convertiti senza cancellarli, avventura simulata a passo fisso, testi in italiano e inglese.
2. **Una fetta finita**: ore I e II con il loro boss. Vado avanti solo se si finisce davvero, col tocco, e se è divertente.
3. **Le altre regioni**, una alla volta. Se una non raggiunge la qualità della prima, la taglio e lo dico.
4. **Rifinitura**: difficoltà e accessibilità, segreti, storie delle anime, finali, prove su Chromium e WebKit.

**Obiettivi**: sotto 200 draw call nei combattimenti pesanti, 60 fps come meta e mai sotto 30, primo download piccolo, gioco offline.

**Fonti**: la struttura segue l'Amduat e il Libro delle Porte. Dove invento (Isfet come luogo, l'officina, la posizione della sala del giudizio) lo scrivo nel README.
