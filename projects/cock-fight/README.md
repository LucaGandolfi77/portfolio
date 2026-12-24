# 🐓 Cockpit Arena

<!-- versioning:start -->
**Versione:** `2.0.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-23

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`2.0.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Lega comica di **wrestling tra galli cartoon**: scegli uno degli otto lottatori originali, allenalo con cinque minigiochi e porta a casa la **Coppa dell'Alba** in cinque incontri, con una storia, rivali con carattere e un finale. Grafica 3D modellata e animata in **Blender** con script riproducibili, rendering three.js con contorni da cartone animato.

> Solo slapstick: nessun sangue, nessuna ferita, niente speroni o lame, niente scommesse su incontri. I *Granelli* sono una moneta inventata: non si comprano, non servono per finire il gioco e, se resti a secco, Nonna Chioccia te ne regala altri.

## Come si gioca

| Mossa | Tocco | Tastiera | Regola |
|---|---|---|---|
| Diretto | tocca l'arena / 👊 | J, Spazio | veloce, interrompe una carica pesante |
| Colpo pesante | scorri in su / 💥 | K, ↑ | lento, sfonda la guardia |
| Guardia | tieni premuto / 🛡 | S, ↓, Shift | para i diretti e li fa rimbalzare |
| Schivata | scorri di lato / ⬅➡ | A/D, ←/→ | all'ultimo istante = **Contro!** (avversario scoperto, il tuo colpo vale ×1,6) |
| Provocazione | scorri in giù | T | carica la barra speciale, ma ti lascia scoperto |
| Speciale | ⭐ quando la barra è piena | L | una mossa unica per ogni gallo |

Carta-forbice-sasso a tempo: diretto batte carica, pesante batte guardia, guardia batte diretto, schivata al momento giusto batte tutto. Due round vinti su tre, KO o tempo.

## Modalità

- **Campionato**: tutorial al primo avvio, scelta della difficoltà (Facile/Normale/Difficile) e del gallo, 5 incontri in tre arene (Fienile, Piazza del Paese, Collina all'Alba), due allenamenti tra un incontro e l'altro, negozio di equipaggiamento che cambia il gioco (es. molle: schivate più lunghe; campanella: provocazione più rapida), scene di storia, finale e titoli di coda. Puntata facoltativa sui tuoi obiettivi (spenta di default).
- **Sfida del giorno**: gallo, rivale e modificatore (pavimento scivoloso, pubblico in delirio, mascelle di vetro, maratona) decisi dalla data, uguali per tutti; punteggio migliore salvato.
- **Esibizione**: qualsiasi gallo contro qualsiasi gallo, giocata o guardata (CPU contro CPU).
- **Allenamento libero**: i cinque minigiochi senza conseguenze.

## Il cast

| Gallo | Stile | Speciale |
|---|---|---|
| Pepe Crestafiamma | pugile equilibrato | Raffica Petardo |
| Duchessa Plumà | schermitrice dal becco lungo | Volée di Piume |
| Bruno Bargiglio | lottatore pesante con corazza | Schianto del Fienile (imparabile) |
| Kiki Zampalesta | scattista minuscola | Trottola (invulnerabile) |
| Maestro Ovidio | maestro del contrattacco | Palmo Calmo (riflette) |
| Rocco Banana | showman col ciuffo | Ciuffo Bomba |
| Nebbia | ninja delle finte | Passo di Fumo (teletrasporto) |
| Re Corona | campione in carica (boss) | Canto dell'Alba |

## Accessibilità e telefono

Pensato per il telefono: aree sicure, bersagli ≥ 44 px, modalità **mancina** (pulsanti specchiati), audio sbloccato dal primo tocco, pausa automatica quando l'app va in background, movimento ridotto, qualità grafica automatica (o bassa/media/alta), funziona offline dopo il primo caricamento. Se WebGL manca o un modello non si carica, il gioco passa a galli procedurali o a una vista 2D.

## Architettura

```
cock-fight/
├── index.html · css/app.css · sw.js · manifest.webmanifest · icon.svg · icons/ · art/ · models/
├── js/
│   ├── sim/       fight.js (simulazione deterministica a 60 tick, RNG con seed), ai.js (CPU con percezione ritardata), rng.js
│   ├── content/   roosters.js (cast, mosse, equipaggiamento), story.js, strings.js (IT/EN)
│   ├── game/      save.js (salvataggio v2 + migrazione da v1), career.js, daily.js, minigames.js, tutorial.js
│   ├── view/      stage3d.js, stage2d.js (riserva), rooster-glb.js, rooster-proc.js (riserva), poses.js
│   ├── ui/        fight-screen.js, input.js, audio.js (effetti e musica sintetizzati), stage-factory.js
│   └── app.js · main.js
├── blender/       script headless: make_roosters.py, make_arenas.py, make_art.py, build_all.sh
├── vendor/        decoder meshoptimizer (MIT)
├── tools/         balance, playthrough, budgets, sw-assets, optimize-models, inspect-glb, poses.html
└── tests/         sim-test.mjs, game-test.mjs
```

La simulazione non conosce il rendering: stesso seed e stessi input danno sempre lo stesso incontro, così bilanciamento e test girano in Node in pochi secondi. three.js è quello già presente in `games/_vendor`.

## Grafica con Blender

Tutti i modelli nascono da script Python eseguiti con Blender in modalità headless (`blender -b --factory-startup`): uno scheletro condiviso a 16 ossa, otto galli con colori a vertice e accessori, 19 animazioni (incluse le otto speciali), tre arene, ritratti, icone, titolo e illustrazioni della storia. I GLB vengono compressi con meshoptimizer.

```bash
bash blender/build_all.sh   # rigenera models/ e art/ (file temporanei in $COCKPIT_TMP)
```

## Verifiche

```bash
node tests/sim-test.mjs && node tests/game-test.mjs
node tools/balance.mjs --n=200           # matchup 40–60%, tattiche degeneri ≤35%, scalini di difficoltà
node tools/budgets.mjs                    # download ≤ 4 MB, modelli ≤ 1,5 MB, triangoli per modello
node tools/playthrough.mjs --lang=it --device=phone   # campionato completo automatico + offline (Playwright)
node tools/sw-assets.mjs --check          # la lista di precache del service worker è aggiornata
```

Il vecchio salvataggio `pf.cockpit.save.v1` viene letto una volta: i crediti diventano Granelli (fra 150 e 500) e il record vittorie/sconfitte resta. Il design completo è in [docs/DESIGN.md](docs/DESIGN.md).
