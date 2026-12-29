# RASPUTIN — progetto in una pagina

**In una frase:** nella Pietroburgo a vapore del 1916 sei Rasputin, un intero comitato di corte cerca di ucciderti, e ogni volta che non ci riesce mette a verbale il fallimento.

*Storia alternativa, tutta inventata: lo zar, la corte e i congiurati non sono mai esistiti. Il gioco lo dice all'avvio.*

## La regola centrale: il Manometro
Pistole e magie usano la stessa pressione.
- **Sparare** alza la lancetta. In zona rossa i colpi fanno più male, ma a fondo scala l'arma si inceppa.
- **Lanciare una magia** scarica la pressione: più è alta, più la magia è forte. Lanciata in zona rossa diventa un **Prodigio**.
- **La magia benedice l'arma:** per qualche secondo i colpi bruciano, gelano, saltano da un nemico all'altro, e così via.

Quindi: spara, arriva al rosso, lancia, spara benedetto. La lancetta è attorno al pollice destro e sulla caldaia che Rasputin porta sulla schiena.

## Un compito per luogo
| Stanza | Che cosa si fa | Che cosa mette alla prova |
|---|---|---|
| Galleria (Palazzo) | distruggere tre carillon | scegliere il bersaglio |
| Ponte (Canali) | spezzare due argani mentre il ghiaccio cede | lo spazio che si restringe |
| Pianale (Treno) | resistere fino alla galleria | la schivata, sotto i portali |
| Ingranaggi (Torre) | restare accanto a quattro leve, in ordine | tenere una posizione |
| Condotti (Caldaia) | chiudere tre valvole con la magia | il Manometro e i Prodigi |

Regole: un compito può essere lento, mai impossibile né perso. Mentre è aperto i nemici tornano; quando è finito la stanza è finita. L'oro è fisso, così restare non conviene. Numeri in `src/sim/goals.js`.

## La leggenda diventa meccanica
- **Profezia:** vedi disegnato a terra ogni attacco prima che arrivi. Schivando all'ultimo il tempo rallenta.
- **Sguardo:** un nemico combatte per te per qualche secondo.
- **Mano sul cuore:** cura, ma consuma tutta la pressione.
- **«No.»:** a vita zero puoi rifiutarti di morire. Costa vita massima fino al luogo successivo, e qualcuno ne tiene il conto.

## Comandi
Terza persona con camera rialzata, come davanti a un palcoscenico; scende vicino nei momenti di scena. Pollice sinistro cammina, destro mira e spara con mira assistita. Attorno: schivata, cambio arma, tre magie. Verticale, orizzontale, mancini, tastiera e mouse.

## Cinque luoghi, cinque boss
| Luogo | Boss |
|---|---|
| **Palazzo d'Inverno**, sala da ballo a orologeria, pavimento a specchio | **Contessa Tremolova**, étoile di un carillon gigante: attacca a tempo di valzer |
| **Canali ghiacciati**, ponti, neve, lampioni a gas | **Ammiraglio Stoppa** e il suo rompighiaccio a zampe, che spacca l'arena |
| **Treno corazzato** in corsa nella notte | **Generale Golubev** e «Nonna», il cannone di famiglia |
| **Torre delle Ore**, cattedrale laica di campane e tubi, dedicata alla puntualità | **Ministro Kolokolov**, che suona onde d'urto |
| **Laboratorio** sotto il palazzo, attorno alla Gran Caldaia | **Sua Maestà Perpetua**, lo zar meccanico |

**Dodici nemici:** guardia a molla, fuciliere, valletto con la teiera-mortaio, mastino a vapore, corazziere con scudo, dama velata che protegge gli altri, corvi Tesla, palombaro con l'arpione; matrioska che si divide, samovar ambulante che scoppia, campanaro con la testa a campana, lampionaio con la bombola sulla schiena. Quasi tutti automi: volano molle, non sangue.
**Cinque armi:** revolver «Zia Olga», samovar a pallettoni, balalaika a ripetizione, obelisco perforante, lanciauova da gioielliere. Se ne portano due.
**Sei magie:** Sguardo, Mano di brace, Gelo, Fulmine, Mano sul cuore, Catena d'ombra. Se ne portano tre.

## Trama
Il Comitato della Buonanotte ti ammazza da mesi, senza risultati. La verità: lo zar Vsevolod è morto da un inverno, e la macchina che lo sostituisce va avanti **con le morti che tu rifiuti**. Non volevano ucciderti, volevano che continuassi a provarci. Le volte che hai detto «No.» rendono più forte l'ultimo boss. Tre scelte lungo la strada (la chiave della Contessa, i fuochisti del treno, la campana del Ministro) e tre finali. Ti aiuta **Dunja**, armaiola, che non crede a niente e soprattutto non a te.

## Aspetto e suono
Ottone, velluto rosso, neve blu, luce di gas; l'occulto è **ametista**. Modelli e animazioni in Blender, luce di ogni luogo calcolata in Blender. Bagliori, vapore, scintille, neve, riflessi; niente lampi a ripetizione, scosse riducibili. Musica originale nello stile delle canzoni russe e moscovite di inizio Novecento, senza citare melodie esistenti: romanza, valzer, canto di fatica, trepak, campane, marcia, častuška. Solo strumenti che esistevano allora, calcolati nel browser (`src/audio/instruments.js`); un solista nella quiete, tutta la banda con i grandi avversari.

## Gli ospiti veri e l'Album
Una granduchessa quindicenne con la macchina fotografica consegna a Rasputin un anno di ritratti dello zio, lo zar inventato: stessa posa, stesso minuto. Teffi, Achmatova, Majakovskij, Prokof'ev e Malevič lo aiutano lungo la strada. La scelta `lastre`: farle copiare agli artisti (la città lascia più tè nella caldaia) o tenere al sicuro chi le ha scattate (+60 molle).

Regole: chi è esistito davvero **parla soltanto**. Compare accanto a Rasputin durante i dialoghi, se ne va prima del combattimento e non esiste nella simulazione. Le battute sono tutte inventate, senza citazioni di opere. L'Album separa sempre «Vero» da «Inventato nel gioco», e ogni scheda ha una fonte in `FONTI.md`. Le schede si trovano all'inizio di un dialogo, così «Salta» non le fa perdere.

## Fuori dal progetto
Personaggi reali tra gli avversari, altri membri della famiglia imperiale nella storia oltre alla granduchessa, scene o musiche di film, fumetti, giochi e canzoni su di lui. Nessun sangue, nessun luogo o simbolo di culto reale.

## Ordine di lavoro
Prima il combattimento in una stanza grigia, finché diverte. Poi il Palazzo con la Contessa a qualità finale, che ti mostro. Poi il resto.
