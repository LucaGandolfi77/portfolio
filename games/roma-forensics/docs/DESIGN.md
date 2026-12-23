# Fuori Campo — design in una pagina

*Titolo di lavoro. La cartella `games/roma-forensics/` è neutra e può restare anche se il titolo cambia. Questo documento non svela le soluzioni.*

## Titolo

| Proposta | Perché |
|---|---|
| **Fuori Campo** *(consigliato; EN "Out of Frame")* | La verità sta sempre appena oltre il bordo dell'inquadratura. È anche il meccanismo del gioco. |
| Sangue di Scena *(EN "Stage Blood")* | Diretto, da locandina; promette più violenza di quanta ce ne sia. |
| Buona la Prima *(EN "First Take")* | Ironico: qui la prima versione non è mai quella buona. |
| Controcampo *(EN "Reverse Shot")* | Elegante, più da cinefili. |
| La Notte dei Lumini *(EN "The Night of the Lights")* | È il film perduto della storia; bello ma dice poco a chi non ha giocato. |

## L'idea: Roma, 1964. Tutto è finto. Trova l'unica cosa vera.

Gli anni della "Hollywood sul Tevere". Accanto a Cinecittà, sulla Tuscolana, lavorano i **Teatri Lanuvia**: studi inventati, film inventati, gente inventata. Tu sei **Serra**: un tempo facevi l'**edizione**, cioè annotavi ogni dettaglio perché tra un ciak e l'altro non cambiasse nulla. Hai lasciato il cinema dieci anni fa. Ora la polizia ti richiama, perché sui set nessun poliziotto sa distinguere una prova da un oggetto di scena.

Niente telecamere, niente DNA, niente telefoni: è il 1964. La telecamera di sorveglianza è **il film stesso**.

## Come si gioca

1. **Il set, per inquadrature.** Ogni luogo si guarda da posizioni di macchina composte per il telefono in verticale: un pollice scorre da un'inquadratura all'altra. Un tasto passa dalle **luci di scena** (tutto è magnifico) alle **luci di servizio** (si vede il gesso, il legno, il trucco).
2. **In mano.** Gli oggetti si raccolgono e si girano: il dettaglio decisivo può stare sul retro.
3. **VERO o DI SCENA.** Ogni reperto va timbrato da te. Il gioco non dice subito se hai ragione: se sbagli, la tua ricostruzione poggia sul falso.
4. **Moviola.** I giornalieri si scorrono fotogramma per fotogramma e si confrontano fra ciak: ombre, macchie, mani, numeri del ciak. È il mestiere di Serra.
5. **Banco prove.** Chimica e mestiere del 1964, un'attività diversa ogni volta: sangue o sciroppo, vetro o zucchero, inchiostri, ombre e ora del sole, colonna sonora, segni di fumo.
6. **Colloqui.** Le persone recitano. Una dichiarazione si ferma con «Stop!» e una prova che la smentisce. Chi viene fermato a torto perde la pazienza e va in pausa finché non porti qualcosa di nuovo.
7. **La sceneggiatura vera.** Non si preme "accusa": si **scrive** che cosa è successo, riempiendo gli spazi di poche pagine (chi, dove, quando, con che cosa, perché) e allegando una prova a ogni pagina.

## Sbagliare conta

- Una ricostruzione che non sta in piedi **brucia un ciak**. Finiti i ciak, il caso passa ad altri.
- Ogni caso ha anche una **versione di scena**: quella che qualcuno vuole farti credere, coerente e comoda. Se la firmi, il magistrato la accetta e il caso **si chiude sbagliato**. Un innocente paga, e nei casi seguenti si vede.
- Chi hai scagionato davvero torna come testimone nel finale; chi hai lasciato cadere, no.

## I casi (inventati)

1. **Il pugnale di Cuma** — un foro romano di gesso, tramonto. Uno stuntman ferito davanti a cinquanta testimoni. *Contiene il tutorial.*
2. **La collana della Contessa** — sartoria e magazzino, notte. Un furto che nessuno ha sentito.
3. **Nessuno piange a Santa Rosa** — un villaggio western nella cava, notte. Dodici spari in copione, uno di troppo.
4. **La notte dei lumini** — il Teatro 3, chiuso dal 1954. Il caso che riguarda Serra.

**Il filo.** Su ogni set compare un oggetto che non appartiene né al film né al delitto: un lumino rosso da cimitero, con un numero a gesso. Qualcuno sta chiedendo qualcosa. Il finale dipende da come sono stati chiusi i quattro casi e da un'ultima scelta.

## Squadra

- **Ispettrice Delia Quaranta**, Polizia femminile (esiste dal '59, e le danno i casi che nessuno vuole). Romana, asciutta, al cinema si addormenta.
- **Primo Lanternari**, capo elettricista in pensione. Quarant'anni di set: insegna il mestiere, tiene viva la moviola, divaga.
- **Dottor Sabatino Fiore**, chimico. Impeccabile al microscopio; il sangue vero gli fa girare la testa.
- **Dottor Ettore Malvisi**, sostituto procuratore: «Voglio una versione, non un romanzo».

## Aspetto e suono

Locandine italiane dipinte degli anni Sessanta: zafferano, ottanio, rosso rossetto, nero inchiostro. Set e oggetti fatti in Blender con **luce precalcolata** (due versioni: scena e servizio), così l'iPhone mostra luce da cinema spendendo pochissimo. Personaggi con scheletro, volto e animazioni di recitazione. Giornalieri in bianco e nero resi in Blender dagli stessi set. Musica originale generata nel browser: clavicembalo, vibrafono, basso, fischio.

## Aiuti, accessibilità, limiti

Tre difficoltà, aiuti facoltativi in tre gradi (dove guardare → che cosa confrontare → la risposta), testo grande, movimento ridotto, italiano e inglese, salvataggio continuo, offline. Senza WebGL il gioco resta completo su immagini fisse. Violenza mai mostrata.

**Budget per telefono:** quanto serve per il primo caso ≤ 6 MB, gioco intero offline ≤ 10 MB; per scena ≤ 60 draw call e ≤ 90 000 triangoli; densità pixel ≤ 2 con riduzione automatica; obiettivo 60 fps.

**Realismo.** I metodi sono plausibili per il 1964 e semplificati; una scheda dopo ogni prova dice dove. Le note storiche su Cinecittà nel *Taccuino di Primo* sono fatti generali; tutto il resto è finzione.
