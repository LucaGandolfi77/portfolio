# Aetherstorm: Tessitrice di Tempeste — design di una pagina

## Fantasia

Sei **Ilse Varra**, guardiana dell'ultimo Faro sulle Scogliere Sospese, isole
che galleggiano su un mare di nubi. Ogni notte sale la **Quiete**: creature di
nebbia grigia che spengono luce e suono. Non hai armi: hai **parafulmini** di
rame e vetro. Piantali, e il fulmine salta da uno all'altro. **Tu disegni la
tempesta.**

## Meccanica centrale: la Rete

- Il fulmine collega da solo ogni coppia di parafulmini entro la portata:
  i **fili** feriscono ciò che li attraversa.
- Tre parafulmini collegati fra loro formano una **Gabbia** (triangolo
  pieno): dentro, i nemici rallentano, subiscono più danni e la Gabbia
  produce **Carica**.
- Hai pochi parafulmini (3, fino a 6). **Spostarne uno** (trascina) spegne i
  suoi fili finché non tocca terra di nuovo, e l'atterraggio fa un **Tuono**
  ad area. Riposizionare è insieme rischio e attacco.
- La Carica si spende per il **Colpo** (tocco su un punto: fulmine diretto) o
  per **Sovraccaricare** un parafulmine (fili più spessi per qualche secondo).

Ogni 3–5 secondi la domanda è: tengo la rete com'è, la sposto verso la falla,
o spendo la Carica adesso?

## Controlli

Un dito. Trascina un parafulmine per spostarlo; tocca il vuoto per il Colpo;
tieni premuto un parafulmine per Sovraccaricarlo. Desktop: mouse uguale,
`1–6` seleziona, `Spazio` pausa. Funziona in verticale e orizzontale.

## Nemici (comportamenti diversi)

| Nemico | Comportamento | Risposta |
|---|---|---|
| Velo | cammina dritto al Faro | qualunque filo |
| Isolato | immune ai fili | solo Gabbie, Colpi, Tuoni |
| Saltaspina | salta oltre i fili | Gabbie o Colpo all'atterraggio |
| Sanguisuga | si attacca a un parafulmine e lo spegne | spostalo (Tuono) |
| Gemmula | ucciso dal filo si divide in due | finiscilo in Gabbia |
| Bruma | nube che spezza i fili che passano dentro | Colpo per dissolverla |

## Boss

1. **La Campana Muta** — impulsi che spengono i parafulmini vicini; la crepa
   si apre solo quando è in Gabbia.
2. **Il Serpe di Marea** — corpo a segmenti che attraversa la rete; ogni
   segmento va colpito.
3. **Il Silenziatore** — ruba un parafulmine a ogni fase; finale.

## Progressione

Campagna di 12 notti in 4 isole (tutorial, 3 boss, finale). Dopo ogni ondata
scegli 1 di 3 **Glifi** che cambiano il modo di giocare (es. *Catena*: il
fulmine salta al nemico vicino; *Prisma*: le Gabbie sparano; *Calamita*: i fili
attirano; *Ancora*: niente Sanguisughe; *Rombo*: Tuono doppio). Tra le notti
le **Scintille** sbloccano parafulmini extra e nuovi Glifi.

## Modalità e difficoltà

Campagna, **Notte Lunga** (infinita, record), **Burrasca del Giorno**
(seed giornaliero). Difficoltà: Brezza, Vento, Tempesta, Maelstrom.

## Tono

Malinconico ma caldo: brevi pagine del diario di Ilse tra le notti; la Quiete
non è malvagia, è stanca. Finale: il Faro non vince, insegna alla Quiete a
cantare.

## Direzione artistica

Crepuscolo blu-viola, isole basse low-poly con erba color salvia, Faro
bianco caldo; fulmini ciano-oro in additivo, Gabbie in vetro colorato.
Nemici grigio feltro con occhi lattiginosi, leggibili per sagoma.
Modelli Blender generati da script headless (`blender/`), GLB piccoli.
Qualità grafica scalabile e movimento ridotto.

## Suono

Sintesi WebAudio originale: fili che ronzano con il numero di collegamenti,
tuono basso, carillon per la Carica; musica procedurale in modo dorico che
si intensifica con l'ondata.

## Architettura

ES module senza build (Three r160 già nel repo in `games/_vendor/`, `_kit`):
simulazione pura a passo fisso con seed separata dal rendering, contenuti in
dati, test `node --test` e bot che gioca la campagna intera.
