# Crown & Keep — piano per la versione completa (0.3.0)

Misure della 0.2.0 (23 dicembre 2026, Chromium con GPU M1, 844×390 @3x): 60 fps, 16 draw call, 81k triangoli
con 124 unità; primo download 6,6 MB, di cui 1,9 MB di decoder Draco e atlanti mai usati a schermo.

## Cosa è debole
1. **Le unità non si muovono davvero.** Un solo mesh rigido che oscilla. Chi raccoglie non guarda l'albero, chi
   combatte guarda *all'indietro* (due convenzioni di angolo diverse nel codice), il danno arriva prima del gesto.
2. **Si vede poco.** Scena scura, unità alte 24 px, pannelli che coprono circa il 60% dello schermo del telefono.
3. **Mondo piatto.** Un solo tipo di mappa, niente acqua, dirupi o ombre (le ombre a chiazza sono orientate male).
4. **Partita corta di strategia.** 4 unità, 8 edifici, 6 ricerche, nessuna difesa, nessun assedio; un giocatore fermo
   perde in 5 minuti; la campagna ha 4 missioni senza una storia; solo inglese, nessuna musica.

## Cosa serve
| Area | Obiettivo |
|---|---|
| Personaggi | Rig umano a 22 ossa + rig cavallo, arti con gomiti e ginocchia, attrezzi impugnati; ogni azione con caricamento, colpo e seguito |
| Animazione | Clip cotte in una *bone texture* e lette dalla GPU con instancing; passo legato alla velocità; colpo, suono, particelle e danno sullo stesso tick |
| Edifici | Un mesh per edificio che si monta pezzo per pezzo, poi fumo, bandiere, mulino che gira, fuoco e crollo |
| Mondo | Alberi che cadono, giacimenti che calano, acqua, dirupi, guadi, animali; 4 tipi di mappa |
| iPhone | Pan, pinza, tap, selezione a trascinamento senza conflitti; barra contestuale bassa; velocità e pausa; mancini; verticale usabile |
| Partita | Ariete, torre, palizzata, mulino, officina, mercato; nuove ricerche; 8 missioni con finale; statistiche, obiettivi, musica adattiva; IT/EN |

## Limiti (controllati da `npm run budget` e dai test nel browser)
| Voce | Limite |
|---|---|
| Triangoli, battaglia da 200 unità, ombre incluse | 350k |
| Draw call, ombre incluse | 110 |
| Memoria texture | 32 MB |
| Primo download (compresso) | 3 MB |
| Modelli e animazioni | 1,75 MB (1,5 nel piano iniziale, alzato per i tre livelli di dettaglio) |
| Tempo CPU per frame, battaglia grande, su M1 | 6 ms |

## Ordine di lavoro
1. Prototipo: un contadino con tutte le azioni, poi quaranta, misurato in vista telefono.
2. Tutte le unità, simulazione guidata dai tempi delle clip.
3. Edifici, natura, terreno, luce, ombre. 4. Comandi e interfaccia per telefono. 5. Regole, IA, mappe, campagna,
musica, lingue. 6. Bilanciamento con partite automatiche. 7. Revisione dei fotogrammi in gioco e correzioni. 8. Consegna.

Ogni passo è un commit giocabile. Lo stato è in `docs/PROGRESS.md`.
