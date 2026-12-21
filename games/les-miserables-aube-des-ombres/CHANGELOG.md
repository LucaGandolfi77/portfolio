# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.1.0] - 2026-12-21

### Added

- **Nuovo gioco portfolio**: *Les Misérables — L'Aube des Ombres*, action-adventure 3D gotico a teatro di carta ispirato a *I miserabili* di Victor Hugo, PWA offline italiano/inglese con co-op locale.
- **Cinque rulli**: Montreuil-sur-Mer, Montfermeil, Parigi, la barricata, le fogne; tre ondate di demoni, un boss, tre civili da salvare e due lettere per rullo.
- **Combattimento**: tre luci (Fiamma, Verità, Misericordia), debolezze dei demoni, sigilli da spezzare con la luce corretta, infusione dei proiettili attraverso candele, vetrate e incensieri; quattro eroi giocabili (Valjean, Cosette, Marius, Enjolras), scatto con invulnerabilità, Preghiera ad area, revive automatico.
- **Sei varianti di demone** (Ombra affamata, Corvo di malagurio, Spettro del debito, Argousin d'ombra, Sanguisuga della fame, Maschera del disprezzo) e **cinque boss** con fasi e debolezze multiple (L'Avare, Les Ogres, Le Masque de l'Ordre, L'Ombre de la Loi, Le Roi des Ombres).
- **Cutscene**: 16 scene in-engine (prologo, ingresso/boss/uscita di ogni rullo) più finale dinamico, con camera cinematografica, letterbox, didascalie IT/EN, avanzamento automatico, «Continua» e «Salta scena»; scelta di perdonare o consegnare Javert; Teatro delle Ombre per rivedere le scene.
- **Maison de Myriel**: hub con sei postazioni (Atelier con quattro potenziamenti, Compagnons con selezione eroi e co-op, Porte de Paris, Bibliothèque con 10 lettere, Teatro, Jardin de l'Aube con i salvati e la speranza).
- **Speranza e finali**: Aube accumulata con salvataggi, ondate e boss; tre finali dinamici (*L'Aube partagée*, *Le Matin des Justes*, *Le Devoir et la Nuit*) in base ad Aube, lettere e misericordia.
- **Presentazione**: diorama procedurale con fondali dipinti su canvas a strati, pavimenti, case, alberi, arredi, particellare (pioggia, braci, polvere); pupazzi di carta articolati e demoni con occhi emissivi, barre vita e telegrafi; audio Web Audio adattivo originale (organo, campane, archi, boss, speranza).
- **Accessibilità e input**: tastiera + mouse, doppio stick touch, gamepad per due giocatori, `prefers-reduced-motion`, scosse e numeri di danno disattivabili, target touch ≥ 44 px, salvataggi solo locali (`lesmiserables.aube.*`).
- **PWA**: Vite 8 + Three.js + `vite-plugin-pwa` Workbox, icone 192/512/maskable/favicon e screenshot generati con sharp, precache offline di 21 file.
- **Test**: 21 test Vitest (contenuti, stato, combat, i18n, finali) e 4 test Playwright su desktop e mobile (titolo/localizzazione/cutscene/hub, combattimento/obiettivi/settings/touch, potenziamenti/teatro/finale, offline PWA).
