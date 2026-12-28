# Art direction — L'INVENTARIO DELLA LUNA

## Concept

**Barocco lunare low-poly.** Un teatro cosmico di figura, fatto di carta, ottone, velluto, polvere di stelle e luna color avorio. Il film deve sembrare un presepe meccanico gigantesco costruito da un orologiaio paziente e da un cartolaio impazzito: ogni oggetto ha un'etichetta, ogni scaffale un numero, ogni luce un perché.

Riferimenti di tono: Ariosto letto da Calvino, il teatro di figura, il Fellini dei carnevale, la malinconia luminosa delle fiabe.

## Palette per atto

| Atto | Ambiente | Colori dominanti | Mood luci / post |
|---|---|---|---|
| I | Valle di Orlando | crepuscolo viola-magenta, terra d'ombra, storm di lettere crema/oro/lilla | luce lunare fredda + controluce arancio, bloom basso, vignetta 0.42 |
| II | Cielo del Carro | blu notte, zaffiro, oro cometa, rosa delle nubi | cielo profondo, stelle, portale del magazzino luminoso, bloom 0.36 |
| III | Archivio lunare | avorio lunare, indaco, verderame, ottone | luce lunare + lanterne calde, Terra blu nel cielo, bloom 0.24 |
| IV | Porto e Mare dell'Oblio | nero ossidiana, blu abissale, ciano bioluminescente, ambra del faro | mare shader, fari, polvere sospesa, vignetta 0.46 |
| V | Carnevale dei Perduti | vermiglio, crema, turchese, viola, oro | luci colorate, coriandoli, giostra, bloom 0.40 |
| VI | Alba del ritorno | verde oliva, oro pesca, azzurro cielo, terracotta | luce calda radente, polline dorato, vignetta 0.34 |

## Personaggi

- **Astolfo** — paladino storto: armatura spaiata (spallaccio sinistro d'oro enorme, destro di rame), elmo a colabrodo con cimiero vermiglio, mantello rosso con stella, lancia-scopa. Legge come un cavaliere giocattolo eroico e tenero.
- **Messer Giovanni** — veste amaranto, barba bianca, occhiali tondi, mantello blu notte stellato, lanterna-staffa e registro. Guida ironica, mai cinica.
- **Madama Indice** — testa a mezzaluna d'oro, sei braccia, gonna indaco con cartellini pendenti, chiavi alla cintura, due anelli orbitanti. È l'archivista dell'universo: autorevole e dolcissima.
- **Orlando** — gigante in armatura ferrosa ammaccata, occhi di brace, capelli a spuntoni, mantello rosso lacerato, spada spezzata. La sua follia è una tempesta di lettere attorno a lui.
- **Il Gran Dimenticatore** — balena-manta di polvere e luce, un solo occhio-lanterna, costole bioluminescenti, scaffali e una scaletta sulla schiena. Non è un mostro: è un archivio affamato e solo.
- **Il Pastore** — cappello di paglia, mantello muschiato, vincastro; voce della terra.
- **Ippogrifo** — cavallo-grifone di recupero, ali impiombate, lanterna sul petto; segue Astolfo anche nello spazio.
- **Madama Indice's world**: scaffali alti come torri, etichette, biglietti, lanterne, falene di carta.

## Ambienti (Blender → Three.js)

1. **Valle** (`scene_valley.glb`): collina cava, arco diroccato, albero contorto, anello di pietra con pilastri, guglie lontane; tempesta di lettere istanziata + lanterna lunare in cielo.
2. **Cielo del carro** (`scene_ascent.glb`): isole sospese con rovine, alberi e un piccolo armillary; nubi come quinte; portale-armillary gigante con tre anelli e orbe; fiume di oggetti persi lungo spline; Carro di Elia con quattro cavalli-cometa.
3. **Archivio** (`scene_archive.glb`): cratere con pavimentazione a cerchi, muro di scaffali, porta con insegna "SCAFFALE 34", torri-scaffale, meridiana gigante, cristalli ciano, lanterne, falene; pianeta Terra sospeso nel cielo.
4. **Porto** (`scene_shore.glb` + mare shader): molo in basalto, faro con lanterna e fasci rotanti, relitti di scaffali semisommersi, guglie marine, pesci-luna.
5. **Mare dell'Oblio** (stesso diorama + `OblivionSea` + barca): barca-scaffale, Astolfo rematore, Dimenticatore relativo alla barca, etichette-falena, relitti galleggianti, ampolla.
6. **Carnevale** (`scene_carnival.glb`): piazza a tessere, giostra rotante, tendone a righe, porta-maschera gigante sorridente con corna da giullare, lanterne, coriandoli, coro di oggetti in orbita.
7. **Alba** (`scene_dawn.glb`): colline morbide, casa con camino e finestre calde, albero solitario con altalena, recinto, fiori, rondini; il vaso viene piantato accanto all'albero.

## Effetti speciali

- **PostFX**: bloom selettivo (threshold alto), grading per atto (tint, saturazione, contrasto filmico), vignettatura, grana animata, aberrazione cromatica, **FXAA** e ombre **PCFSoft**.
- **LetterStorm**: fino a 520 glifi istanziati (7-10 InstancedMesh con texture canvas), vortice deterministico attorno a Orlando; a terra le lettere si trasformano in rondini.
- **LostRiver**: 46 oggetti GLB cloni (chiavi, bottiglie, libri, lettere, orologi, ombrelli, lanterne, scaffali) lungo una curva Catmull-Rom con nastro additivo e 260 scintille.
- **OblivionSea**: shader GLSL procedurale con onde in vertex, correnti bioluminescenti, creste, scintille e dissolvenza in nebbia.
- **Altri**: falene di carta, pesci-luna emissivi con aloni, lucciole/polline, coriandoli instanziati, fasci del faro, lacrima luminosa, luce pulsante delle lanterne, cielo procedurale con nebulose e dithering, campo stellare sfarfallante, luna crescente, nebbie marine, anelli d'acqua del Dimenticatore, festoni e palloncini, raggi solari e nuvole dipinte, ombre di contatto sotto gli attori.

## Edizione 1.1.0 — modelli e grafica

- **Modelli Blender v2**: geometrie più stratificate e morbide per tutti i 32 GLB, con occhi, sopracciglia, baffi, armature, cimieri, lanterne, ali piumate, scaffalature, tasselli, tetti, fiori e dettagli ambientali; pivot e nomi dei nodi preservati per l'animazione procedurale.
- **Ambienti**: Valle con torre diroccata, arco, pietre runiche, alberi e fiori; Ascesa con più isole, armillari, scala sospesa e portale lunare; Archivio con pavimentazione a tessere, mura perimetrali, quindici torri-scaffale, meridiana e armillare; Porto con molo in legno, faro a fasce, casa del guardiano, relitto e arco roccioso; Carnevale con giostra a cavalli, tendone, porta-maschera, lanterne e insegne; Alba con colline, cottage, pozzo, altalena, albero da frutto, staccionata e giardino.
- **Composizione**: luci e bloom ribilanciati per mantenere leggibili i volti, i sottotitoli e i materiali emissivi; inquadrature riviste per eliminare occlusioni e valorizzare i nuovi modelli.

## Regia e camera

- Camera come personaggio: respiro costante, carrellate lente, carrelli a precedere, panoramiche verso l'alto, campi larghi teatrali alternati a primi piani affettuosi.
- Le inquadrature sono dati (`camera-cues.json`): ogni shot dichiara ambiente, posizione/target (o offset rispetto a un personaggio), FOV, easing, shake.
- Nel montaggio ogni atto cambia con dissolvenza breve; i title card compaiono per 3,6 secondi.

## Edizione 1.2.0 — nuovi elementi Blender

- **Valle**: orrery lunare con tre anelli, rune e mezzaluna; stendardi di guerra con lanterne sul crinale; reliquie del paladino (scudo, lance, elmo) presso l'anello di pietra.
- **Ascesa**: isola dell'osservatorio con cupola e telescopio; acquedotto sospeso con lanterne; anelli e corona stellare attorno alla luna; costellazione del Carro; quattro isolette celesti.
- **Archivio**: due civette guardiane di pietra su plinti di libri; schedario gigante con cassetti, etichette e scaletta; globo armillare su piedistallo.
- **Porto e Mare**: statua del Guardiano del Porto con lanterna e ancora; boa campanaria; chiatta; catasta di casse e pergamene; caravella fantasma; torri sommerse all'orizzonte.
- **Carnevale**: ruota panoramica girevole con cabine; carro-calliope con canne d'organo e percussioni; carte giganti a ventaglio; corde e picchetti del tendone.
- **Alba**: mulino a vento con pale girevoli; spaventapasseri e orto; stendibiancheria; carro del fieno.

## Edizione 1.3.0 — rifinitura di personaggi e props

- **Mani e volti**: dita e nocche articolate per tutti i personaggi (incluse le sei mani di Madama Indice), palpebre, lentiggini, cicatrici, orecchini, perline e trecce.
- **Astolfo**: tasselli d'anca, ali dorate sull'elmo, piume interne, gemme, rivetti e scopa più ricca.
- **Giovanni**: ricami sul saio, pergamena e fiala alla cintura, dettagli su lanterna, staff e registro.
- **Madama Indice**: crateri e stelle sulla mezzaluna, volto rifinito, pendenti, carte orbitanti e ornamenti sugli anelli.
- **Orlando**: gorget, graffi, catena con medaglione, brandelli extra, cicatrice, perline nella barba e dettagli della spada.
- **Pastore**: bisaccia con erbe, toppe e impunture, bottoni, balze, fiori sul cappello e campanello sul vincastro.
- **Dimenticatore**: fanoni, bagliore della gola, costellazioni bioluminescenti, pinne pettorali, barbigli e dettagli dello sguardo.
- **Ippogrifo e cavallo cometa**: penne terziarie, bisacce, staffe, redini, gualdrappa e costellazioni specchiate, fiamme e scintille.
- **Props**: Carro di Elia, giostra, barca-scaffale, ampolla, barattolo, lanterna e oggetti del coro arricchiti con rifiniture ravvicinate.

## Vincoli di stile

- Low-poly volutamente facetato ma illuminato con cura: emissioni calde (lanterne, occhi, cristalli) bilanciate da cieli freddi.
- Nessun asset esterno: tutto nasce da script Blender, shader, canvas o Web Audio.
- Palette e bloom devono lasciare sempre leggibili i sottotitoli e i volti.

## Edizione 1.4.0 — luce con un'intenzione per luogo

Sulle inquadrature strette (da circa 30 mm in su, piena intensità da 45 mm) una luce morbida segue la camera, a sinistra e in alto, puntata sul volto; la sua intensità dipende dal taglio e si spegne sui campi lunghi.

| Luogo | Intenzione | Chiave | Riempimento | Controluce | 1.4.0 |
|---|---|---|---|---|---|
| Valle | notte di tempesta che si calma: la luna come unica fonte affidabile | 0xb4c4ff, 1.7, da dietro le rovine | 0.32, dal lato camera | 0xff8a4a, 0.7 (brace delle lettere) | cambiata; tempesta più rada sotto i dialoghi |
| Cielo del carro | calore portatile nel freddo: la luce viaggia con loro | 0xd2dcff, 1.6 | 0.55 | 0xff9a52, 0.75 | luce di bordo 8,5 → 4,5, aloni lanterne ridotti |
| Archivio | ordine burocratico, luce uniforme da ufficio | 0xdbe4ff, 1.42 | 0.36 | 0xffb060, 0.5 | invariata |
| Porto | sera fredda, il faro come promessa di ritorno | 0xb9c8ff, 1.25 | 0.38 | 0xffbe5c, 0.55 | invariata |
| Mare | buio quasi totale, una lanterna e un occhio | 0xbfd0ff, 1.25 | 0.40 | 0x5fd6e8, 0.55 (bioluminescenza) | lanterna di prua 8 → 5, alone più piccolo |
| Carnevale | festa calda e satura, che rischia di abbagliare | 0xffc98a, 1.38 | 0.42 | 0x4fd6e8, 0.6 | invariata; luce del volto ridotta a 0.4 |
| Alba | luce radente calda: la prima mattina dopo la follia | 0xffd2a0, 1.68, bassa | 0.40 | 0xffe6c0, 0.4 | invariata |

## Edizione 1.5.0 — modelli scolpiti e materiali

- **Forme continue**: una testa, una mano o un animale è una sola superficie. I volumi di partenza si fondono (`fuse`) e conservano una tinta morbida: guance, naso, muso.
- **Stoffa**: vesti, mantelli, vele e stendardi sono pannelli con pieghe e bordo, mai scatole.
- **Famiglie di superficie**: ogni materiale Blender porta un'etichetta (`surf`) dedotta dal nome o indicata a mano; `surfaces.ts` le assegna grana, rilievo e lucentezza. In qualità bassa restano solo colore e grana.
- **Contatto**: l'occlusione è incisa nei vertici. Ciò che si muove rispetto al corpo si ombreggia da solo.
- **Riflessi**: ogni luogo ha la sua mappa d'ambiente; il riempimento piatto è ridotto al 55% perché ora lo copre lei.
- Per cambiare un solo modello: `blender -b --factory-startup --python blender/build_characters.py -- public/assets/models astolfo`.
