# Nota di avanzamento (per chi riprende)

Ramo `claude/paris-steampunk-hunt`, worktree `/Volumes/PortableSSD/portfolio-worktrees/paris-steampunk`. File temporanei in `/Volumes/PortableSSD/portfolio-paris-steampunk-tmp/`. Niente push, PR o merge senza l'OK dell'utente.

## Come è fatto
- `src/data/`: tutto ciò che è numero o testo. `city.js` + `districts/` descrivono la città una volta sola (collisioni, percorsi, disegno, mappa).
- `src/sim/`: la simulazione senza disegno (passo 1/60, `Sim.step(input)`, eventi con `drain()`). Gira in Node.
- `src/render/`, `src/ui/`, `src/audio/`: leggono la simulazione, non la cambiano.
- `blender/`: modelli, scheletri e clip da script; scrivono `models/*.csp` e `src/data/sockets.js`.
- `test/_bot.mjs` + `scripts/hunts.mjs`: un finto umano (riflessi 250 ms, mira tremante) che misura le cacce.

## Stato
- [x] Design, simulazione della caccia, vista provvisoria
- [ ] Fetta verticale: Colombe, Lampionaia, Lavandaia, Canale
- [ ] Gioco completo
- [ ] Rifinitura, prove, catalogo

## Ogni meccanica chiesta, e che forma ha qui
| Richiesta | Qui |
|---|---|
| corsa, schivata, accucciarsi, arrampicata, tetti, cavi | fatto nella simulazione: scavalco e salto automatici, pluviali, cavi della posta |
| branchi, sensi, allarmi, mestieri | lampionaie che riaccendono i lampioni, lavandaie in branco, macchine che bevono agli idranti |
| scansione | il diapason: voci, percorsi, tubi |
| componenti staccabili | ogni parte toglie abilità (`off`) e sposta la lancetta |
| elementi | gelo, olio, brace, scintilla + bagnato; gelo poi brace = sbalzo termico, olio + fuoco = incendio |
| furtività | luce dei lampioni, vapore che nasconde, rumore; lampioni che si rompono |
| trappole e lacci | un solo attrezzo, l'Argano: filo fra due punti qualsiasi |
| mira lenta | mentre si tiene la nota, finché dura il fiato |
| accordare e cavalcare | gioco di tre note; Staffetta cavalcabile |
| raccolta, creazione, migliorie, abilità, abiti, mercanti | da fare |
| missioni, secondarie, contratti, punti d'ascolto, officine | da fare |
| giorno, notte, meteo | ore del giorno pronte, meteo da fare |
| difficoltà e modo storia | Storia / Caccia / Virtuosa |
