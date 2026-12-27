# Audit di regia — versione 1.3.0 (prima della revisione 1.4.0)

Fotogrammi di riferimento: uno per inquadratura (57), catturati con `npm run shots` a 1280×720 sulla build 1.3.0.

## Scrittura

- **Esposizione frontale.** Il Pastore spiega Orlando al pubblico (a1_03), Astolfo si presenta con un curriculum (a1_05 «Mi chiamo Astolfo…»), Giovanni fa lezione sulla Luna (a2_02, a2_06).
- **Rivelazione ripetuta tre volte.** «Non l'ha perso, l'ha speso. Fino all'ultima goccia» torna in a4_10, a6_04 e a6_07: il colpo di scena si consuma.
- **Finale che spiega la morale** (a6_08 «Il senno non si ritrova, amici miei. Si dona»): detta invece di lasciarla all'immagine.
- **Voci che si sovrappongono.** Astolfo e Giovanni fanno lo stesso tipo di battuta; «non è in catalogo» è sia di Giovanni sia di Indice e indebolisce la frase di lei.
- **Incoerenza di trama.** Astolfo racconta di aver *dato* il senno a un bambino (a1_06), poi l'Archivio lo conserva «mai aperto» nel corridoio dei bambini fortunati (a3_06).
- **Rimando diretto alla fonte.** «Canto trentaquattresimo… un reparto per ogni canto» (a3_04) cita esplicitamente il canto XXXIV dell'*Orlando furioso*.
- **Didascalie lunghe.** Diverse battute superano gli 80 caratteri e su telefono vanno su tre righe.
- **Tempi voce.** La durata di ogni battuta è stimata a 0,3 s per parola per tutti, ma le voci sintetiche di Orlando (0,76), Pastore (0,8), Giovanni (0,86) e Dimenticatore (0,55) parlano molto più lente: la battuta successiva le interrompe (`VoiceSynth.speak` annulla la precedente).

## Inquadrature e fotografia

- **Volti illeggibili.** In molti campi la camera è dietro o di tre quarti posteriore (a1_09 giuramento ripreso dalla nuca, a6_03 Astolfo di spalle, a1_07 Pastore di schiena).
- **Soggetto coperto.** La tempesta di lettere e le colonne coprono Orlando in a1_02; in a1_05 lo spallaccio d'oro domina il primo piano.
- **Movimenti arbitrari.** Quasi ogni inquadratura ha un carrello da A a B più un «respiro a mano» globale sempre attivo, anche nei dialoghi.
- **Campi troppo larghi nell'Archivio** (a3_02, a3_03, a3_05): personaggi minuscoli mentre parlano.
- **Bloom che brucia** su elmo d'oro, lanterne, aloni del carnevale; bokeh davanti ai volti.
- **Nessun campo/controcampo**: i dialoghi a due sono coperti da una sola inquadratura media.
- **Telefono verticale**: il FOV verticale fisso taglia i personaggi ai lati.

## Luce e colore

- Luce di chiave alta e lontana per tutti, volti in ombra; il controluce arancio fa da unica luce sui visi.
- Nessuna intenzione per scena: l'alba è piatta e verde oliva, il mare e l'archivio hanno la stessa temperatura.

## Animazione

- Occhi, palpebre, bocca, sopracciglia e pupille esistono nei GLB ma non sono animati: niente battito di ciglia, bocca ferma quando si parla, sguardo fisso.
- Gesti con curva sinusoidale simmetrica: niente anticipo, niente assestamento, mantello che non ritarda sul corpo.

## Modelli

- Volti senza palpebre per Giovanni, Indice, Orlando e Pastore; bocche piatte, senza interno.
- Silhouette buone nelle pose larghe ma confuse nei primi piani per gli accessori d'oro emissivi.

## Suono

- Musica a volume fisso (0,34) anche sotto i dialoghi: nessun ducking.
- Riverbero unico per tutti gli ambienti (stesso impulso nella valle aperta e nell'archivio chiuso).
- Ambiente e SFX senza riduzione durante le battute.

## Originalità

Trama, battute, musica e design sono originali. La premessa (Astolfo, Orlando, Angelica, San Giovanni, il carro di Elia, l'Ippogrifo, la Luna delle cose perdute, il senno in ampolla) viene dall'*Orlando furioso* di Ariosto, canto XXXIV, opera di pubblico dominio, ed è dichiarata nel README. Nessuna battuta cita o parafrasa i versi; l'unico rimando esplicito («canto trentaquattresimo», a3_04) è stato tolto nella revisione.
