# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

- Visuale in terza persona (tasto V o bottone 3P, ricordata tra le partite): il Ba con ali d’oro ripiegate, modello Blender, khopesh e scudo nelle mani, animazioni di passo, attacchi, parata, capriola, fiasca, incantesimo e morte; la camera sopra la spalla si avvicina quando un muro o una colonna è in mezzo.

- Terza persona libera: il Ba si gira dove cammina; guarda la camera solo con aggancio, guardia e incantesimi.
- Effetti di combattimento: archi di luce dei fendenti, polvere sui colpi pesanti e sugli schianti, hit-stop, rallentatore e onda di sole sulla Parata d’Oro, Ka che scorre dal nemico caduto al giocatore.
- Post-processing: bloom vero su oro, fiamme e sole, raggi di luce dal sole nello schermo; regolati dalla qualità automatica (spenti su Bassa).
- Riflessi: il fiume d’oro fuso specchia cielo, barca e mura; il pavimento d’oro della Sala riflette trono e bilancia; caustiche del fiume su colonne e muri vicini.
- Geroglifici e dettaglio: segni incisi e dipinti (forme originali, non un testo reale) su colonne, obelischi, piloni e altare; un registro dipinto corre lungo i muri dei templi; occlusione ambientale cotta in Blender nei colori dei vertici di tutti i modelli d’architettura e dei personaggi.
- Nemici più furbi: in gruppo attaccano a turno, mentre gli altri aspettano su un anello largo e girano verso le spalle del giocatore; caricano a volte trattenendo il colpo per punire parate e schivate anticipate, fingono un attacco e lo seguono subito con quello vero, e puniscono chi beve dalla fiasca vicino a loro.
- Seconda fase dei boss: il Messaggero di Ammit ruggisce (respinge il giocatore), chiama due sciacalli dai fianchi e aggiunge un balzo da lontano; Uly-Ses aggiunge il «Mezzogiorno che spazza», un raggio che ruota sull’arena e non si para né si blocca: va schivato.
- Un terzo sciacallo nella Colonnata di Isfet, per un primo branco.
- Nuove armi, scelte al braciere in Equipaggiamento: Glaive di Waset (lenta, lunga portata, affondo e spazzata), Khopesh gemelle di Montu (catena di quattro colpi, pesante a vortice, cancellazione in schivata subito dopo il colpo, niente scudo), vendute da Behemoth; Arco di Sekhmet (frecce, ventaglio di tre frecce infuocate col pesante), ricompensa di Uly-Ses. Modelli Blender per glaive e arco.
- Moveset: attacco in balzo (pesante alla fine di una capriola) per ogni arma, e la schivata può annullare un colpo nella prima metà della carica.
- Quarto regno, il Lago di Fuoco (il muro di fuoco del Purgatorio XXVII), tra le Terrazze e la Sala: una strada rialzata su un lago che brucia, geyser di fiamma annunciati che bruciano anche i nemici, l’isola di Apep, Spira della Notte (boss con morso, frustata di spire, sputo di veleno; in seconda fase marea notturna, eclissi che spazza l’arena e due ushabti evocati), la barca di Ra che porta alla Sala. Modelli Blender per Apep e per la barca, luce del tramonto, terreno di basalto, Ankh di Brace e Scaglia di Apep come amuleti.
- New Game+ più duro: nemici con più vita, colpi più pesanti e rapidi, più finte e cariche trattenute; nemici in più in ogni regno, uno sciacallo su tre torna come guardiano di Anubis, i boss chiamano più rinforzi; nuove battute di Behemoth al primo braciere di ogni regno, alle morti e al riposo.

### Fixed

- Le armi in prima persona sparivano dopo il primo cambio di zona.
- Il bottone di pausa nell’HUD non faceva nulla; su mobile era anche coperto dai comandi touch.

### Changed

- Proporzioni reali: Sentinella sciacallo 2,0 m, Guardiano di Anubi 2,3 m, Behemoth 0,9 m; scala applicata nei modelli.
- Palette PBR più fedele: oro #E5B84B, alabastro #EFE6D5 (niente bianco puro), lapislazzuli #16386B, turchese #1E9B96.

## [0.1.0] - 2026-12-08

Prima versione. Provata nel browser su desktop e in viewport mobile; non ancora provata su dispositivi reali.

### Added

- Soulslike in prima persona nel Duat egizio che rilegge Dante: tre regni (Colonnato Sommerso di Isfet, Terrazze delle Due Verità, Sala della Bilancia d’Oro), boss Araldo di Ammit, boss opzionale Uly-Ses e la Pesatura del Cuore davanti a Osiride con bilancia fisica.
- Combattimento: colpi leggeri e pesanti, parata d’oro con lampo solare, stordimento e riposta, guardia, schivata con invulnerabilità, aggancio, vasi canopi, incantesimi dal Libro dei Morti, attacchi nemici telegrafati.
- Bracieri solari: riposo, salvataggio, livelli (Vitalità, Resistenza, Forza, Ma’at); Ka perso alla morte e recuperabile.
- Behemoth, gatto nero guida e mercante di amuleti; anime Khar-On, Min-Os, Pa-Hotep e Fran-Seshet, Fari-Nata, Uly-Ses, Ugo-Nebu; 42 Confessioni Negative e peso del cuore; tre finali.
- Segreti: partita a Senet con Behemoth, Scarabeo del Cuore (Capitolo 30B), spirito di loto puro.
- 28 modelli Blender generati da script headless, con fallback procedurali e sostituzione a caldo dei .glb.
- PWA offline con cache `duat-*`, suoni sintetizzati, qualità automatica, comandi touch.
