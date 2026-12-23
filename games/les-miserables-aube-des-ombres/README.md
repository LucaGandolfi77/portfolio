# Les Misérables — L'Aube des Ombres

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-21

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0` — Prima uscita: cinque rulli action-adventure in un diorama 3D a teatro di carta gotico, demoni della Miseria, tre luci, hub Maison de Myriel, cutscene in-engine e finale dinamico, PWA offline IT/EN con co-op locale.

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Action-adventure 3D gotico a teatro di carta, ispirato a *I miserabili* di Victor Hugo (1862).**

La notte del 5 giugno 1832 incombe su Parigi. Dove la miseria trova qualcuno a tendere la mano, nasce un demone: fame, avidità, legge fredda. Jean Valjean ha due candelabri d'argento e una promessa da mantenere. Attraversa Montreuil-sur-Mer, la foresta di Montfermeil, le strade della capitale, la barricata e le fogne fino all'alba.

Un gioco originale del portfolio, compagno ideale del film interattivo [`projects/les-miserables-film`](../../projects/les-miserables-film/) (*Le Fil d'Or*): stesso immaginario di carta, candele e filo d'oro, ma con combattimento, esplorazione e cutscene giocabili.

## Caratteristiche

- **5 rulli giocabili**: Montreuil-sur-Mer (1821), Montfermeil (1823), Parigi (1832), la barricata di rue de la Chanvrerie, le fogne verso l'alba. Ogni rullo ha tre ondate di demoni, un boss, tre civili da salvare, due lettere da trovare e cutscene di ingresso, boss e uscita.
- **Diorama 3D procedurale a teatro di carta**: ambienti a strati, cielo dipinto su canvas, case, alberi, vetrate, arredi e particellare (pioggia, braci, polvere) generati in Three.js senza asset esterni.
- **Combattimento con tre luci**: *Fiamma*, *Verità* e *Misericordia*. Ogni demone ha una debolezza; i nemici con sigillo vanno colpiti con la luce giusta per spezzarlo. I proiettili attraversano candele, vetrate e incensieri per infondersi della loro luce e guadagnare danno extra.
- **Quattro Lumières**: Valjean (candelabro, mischia), Cosette (filo d'oro, raggio perforante), Marius (tre piume a ventaglio), Enjolras (onda di voce ad area). Sblocchi con la storia; P1 e P2 selezionabili nel santuario.
- **Co-op locale 2 giocatori**: P2 con frecce + Invio oppure secondo gamepad; camera che inquadra entrambi; eroi condivisi e revive automatico.
- **16 scene cinematografiche + finale dinamico** (oltre 40 diapositive IT/EN): cutscene in-engine con camera mobile, letterbox, didascalie, avanzamento automatico, «Continua» e «Salta scena». Nel rullo IV la scelta di perdonare o consegnare Javert cambia il finale. Il Teatro delle Ombre permette di rivedere le scene già vissute.
- **Maison de Myriel**: hub giocabile con sei postazioni — Atelier des Lumières (quattro potenziamenti con Éclats), Compagnons (eroi e co-op), Porte de Paris (selezione rulli), Bibliothèque (10 lettere), Théâtre des Ombres (galleria cutscene), Jardin de l'Aube (persone salvate e speranza).
- **Speranza e finali**: l'**Aube** cresce salvando civili, respingendo ondate e sconfiggendo i boss. Tre finali (L'Aube partagée, Le Matin des Justes, Le Devoir et la Nuit) dipendono da Aube, lettere e misericordia.
- **Accessibilità**: doppio stick touch, tastiera, mouse e gamepad; bersagli touch ≥ 44 px; `prefers-reduced-motion`; numeri di danno disattivabili; scosse di camera disattivabili; audio/musica separati; nessun lampeggio rapido; nessun tracker.
- **PWA offline IT/EN**: Vite + TypeScript + Three.js + `vite-plugin-pwa` (Workbox), installabile, funziona senza rete dopo la prima visita, salvataggi solo in `localStorage` (`lesmiserables.aube.save.v1`).

## Storia

| Rullo | Luogo | Boss | Tema |
|---|---|---|---|
| Prologo | Tolone / Maison de Myriel, 1815 | — | Le catene e i candelabri |
| I | Montreuil-sur-Mer, 1821 | L'Avare (Avidità) | La fabbrica delle ombre |
| II | Montfermeil, 1823 | Les Ogres (Avidità) | La foresta dei lupi d'ombra |
| III | Parigi, 1832 | Le Masque de l'Ordre (Legge fredda) | Il caffè delle luci |
| IV | Barricata, 6 giugno 1832 | L'Ombre de la Loi (Javert) | La scelta del perdono |
| V | Fogne di Parigi, prima dell'alba | Le Roi des Ombres | Il cuore dell'abisso |

Testi, dialoghi, personaggi e colpi di scena sono un adattamento originale ispirato al romanzo di Victor Hugo (pubblico dominio). Nessun testo, canzone, inquadratura o immagine di adattamenti cinematografici o musicali è utilizzato; la colonna sonora è sintetizzata in Web Audio.

## Comandi

- **P1**: `WASD` movimento · mouse per mirare · clic sinistro / `J` attacco · `Shift` / clic destro scatto · `E` / `K` Preghiera · `F` salva il civile · `1`/`2`/`3`/`Q`/`Tab` cambia luce · `Esc` menu.
- **P2**: frecce movimento · `Invio` / `Shift destro` attacco · `Ctrl destro` / `,` scatto · `/` Preghiera · `'` salva · `\` cambia luce.
- **Gamepad**: stick sinistro movimento, stick destro mira, `RT`/`A` attacco, `RB`/`B` scatto, `X` Preghiera, `Y` salva, `LB`/`LT` cambia luce.
- **Touch**: stick sinistro per muoversi, stick destro per mirare e attaccare, pulsanti Salva/Preghiera/Scatto/Luce; nel santuario basta lo stick e le postazioni in basso.

## Avvio e comandi

```bash
cd games/les-miserables-aube-des-ombres
npm install
npm run dev        # http://localhost:5179
npm run icons      # rigenera icone PWA e screenshot segnaposto
npm test           # 21 test Vitest (contenuti, stato, combat, i18n, finali)
npm run build      # typecheck + build PWA in dist/
npm run preview    # http://localhost:4179
```

Requisiti: Node 20.19+ (o 22.12+), browser con WebGL 2. `dist/` può essere servita da qualsiasi server HTTP.

## Architettura

```text
games/les-miserables-aube-des-ombres/
├── index.html · vite.config.ts · package.json · tsconfig.json
├── public/        icons/ · screens/
├── scripts/       gen-icons.mjs
├── src/
│   ├── main.ts · pwa.ts · styles.css
│   ├── assets/fonts/   Cormorant Garamond · Inter (SIL OFL)
│   ├── data/      types · aspects · heroes · demons · chapters · letters · cutscenes · upgrades
│   ├── i18n/      it · en · index
│   ├── game/      Game · GameState · combat · endings
│   ├── entities/  HeroEntity · DemonEntity · ProjectileSystem
│   ├── renderer/  DioramaCamera · models · stages · Particles
│   ├── world/     HubWorld
│   ├── input/     InputManager
│   ├── audio/     SoundEngine
│   └── ui/        UIManager
└── tests/         content · game-state · combat · i18n · endings
```

- **Motore** (`game/Game.ts`): loop a `requestAnimationFrame`, macchina a stati `title / hub / chapter / cutscene / ending`, ondate interleaved, boss con fasi e debolezze, cutscene data-driven, salvataggio a ogni progresso.
- **Diorama** (`renderer/stages.ts`, `models.ts`): fondali dipinti su canvas a strati, pavimenti procedurali, case/alberi/arredi, sorgenti di luce interattive, pupazzi di carta articolati e demoni con occhi emissivi, barra vita e telegrafi. Rilevamento WebGL software e touch per una modalità leggera (niente ombre, luci ridotte, pixel ratio 1).
- **Audio** (`audio/SoundEngine.ts`): temi adattivi originali (titolo, hub, rulli, boss, speranza, finale) con organo, campane, basso e percussioni sintetiche; effetti per attacchi, infusione, sigilli, danni, salvataggi, boss.
- **PWA**: Workbox precacha tutto il bundle (21 voci, ~1,2 MB); service worker registrato con scope relativo; install prompt gestito da `src/pwa.ts`.

## Test e QA

- `npm test` — 21 test Vitest su 5 file: integrità di capitoli/ondate/boss/lettere/cutscene, salvataggi ed economia, matematica di luci/sigilli/potenziamenti, parità IT/EN con segnaposto, soglie dei tre finali.
- Playwright (`tools/quality/e2e/les-miserables-aube.spec.mjs`, 8 test desktop + mobile): titolo e lingua, prologo e cutscene, tutorial, pannelli hub, primo rullo con nemici; combattimento via tastiera, cambio luce, raccolta lettera, salvataggio civile, impostazioni e controlli touch; potenziamenti, compagni, biblioteca, replay teatrale, finale *L'Aube partagée*; ricarica offline dalla cache PWA.
- La QA usa un hook `window.__lmGame` (`debugSnapshot`, `debugAdvance`, `debugClearWave`) per avanzare in modo deterministico la simulazione su WebGL software; non altera il gioco normale.

## Crediti

Storia originale ispirata a *I miserabili* di Victor Hugo (1862, pubblico dominio). Nessun asset, testo o musica di adattamenti cinematografici o musicali. Personaggi, scenari, luci, musica e voci sono generati proceduralmente nel browser. Font: Cormorant Garamond e Inter, SIL Open Font License (testi delle licenze in `src/assets/fonts/`).
