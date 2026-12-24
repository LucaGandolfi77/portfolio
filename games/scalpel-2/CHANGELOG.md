# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [1.2.0] - 2026-12-24

### Added

- Il buio ha un secondo momento: la luce torna a tratti. Si guarda nel lampo, si ricorda, si chiude quando è buio. I punti cambiano posto ogni volta.
- Quando si rigioca un'operazione il caso cambia: due complicazioni nuove per ognuna, con battute proprie, e mai due volte di fila lo stesso caso.
- Una melodia per ogni ambiente, costruita sugli accordi. Se il paziente peggiora la melodia tace e resta una pulsazione.

### Changed

- Volume generale più alto, con un limitatore contro le distorsioni. Gli accordi si sentono anche dall'altoparlante di un telefono.
- Con "lampi ridotti" la luce del Buio sfuma più lentamente.

### Fixed

- Al buio il battito si fa davvero più forte e acuto vicino a una perdita: Nives lo prometteva, ma il suono non cambiava.
- Alcune note della musica stonavano con gli accordi.

## [1.1.0] - 2026-12-24

### Added

- Il risultato spiega cosa è andato storto e cosa provare la volta dopo: per esempio distingue un taglio scivolato mentre il petto si muoveva da uno fuori segno.
- Anche quando si perde, il gioco dice perché: sangue, aria, strappi, tempo o cuore fermo troppo a lungo.

### Changed

- Nel voto pesano di più i gesti difficili (tagliare, estrarre, cucire) e meno quelli semplici. I punteggi già salvati restano.
- Il vetro: prime prese più tolleranti e meno sangue se si sceglie di tirare subito.
- Il nodo e Le bolle: alcuni gesti chiedono più precisione. L'ago che cammina: estrazione un po' più tollerante.
- I consigli stanno in alto nella schermata del risultato, leggibili anche sui telefoni piccoli.

## [1.0.0] - 2026-12-23

Rifatto da capo. Della versione precedente resta solo l'idea: operare con le dita su un telefono.

### Added

- Il respiro: tutto il campo si muove con il paziente. Tra un respiro e l'altro c'è quiete; "Fermo" la allunga, ma si paga in ossigeno.
- Nove operazioni, ognuna con un'idea sua: Il vetro, Il nodo, La gatta, Il buio, L'ago che cammina, Le bolle, I due letti, La voce, Nives.
- Tessuti in 3D che si tagliano, si aprono e si ricuciono sotto il dito; strumenti, ritratti e ambienti fatti in Blender (script inclusi).
- Una storia sulla nave ospedale Bonaccia, con scelte in sala che tornano nel finale. La cicatrice che resta nel registro è la sutura che hai fatto davvero.
- Tre livelli (Calmo, Mosso, Burrasca), ripresa dalla fase in cui si è perso, guida con il dito fantasma alla prima volta.
- Guardia di notte: tre casi al giorno, uguali per tutti, ognuno con un vento diverso.
- Opzioni: mancini, distanza dello strumento dal dito, sangue ridotto, meno lampi, vibrazione, volumi separati, italiano e inglese.
- Musica ed effetti generati dal vivo, che seguono battito e respiro.
- Test della simulazione, dei dati, dei salvataggi e del service worker; prova nel browser con tocchi veri.

### Changed

- Si gioca in verticale e in orizzontale.
- Il gioco si installa tutto insieme e funziona senza rete dalla prima visita completata.
- I salvataggi della 0.1.0 non sono compatibili: vengono conservati intatti nella chiave `scalpel2_save_v0` e il gioco lo dice. Restano solo le preferenze.

### Removed

- Il vecchio motore 2D, gli organi illustrati, le sfide quotidiane e il quiz con nozioni mediche: il gioco è un'opera di fantasia e non insegna medicina.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
