# Nota di avanzamento (per chi riprende)

Ramo `claude/paris-steampunk-hunt`, worktree `/Volumes/PortableSSD/portfolio-worktrees/paris-steampunk`. File temporanei in `/Volumes/PortableSSD/portfolio-paris-steampunk-tmp/`. Niente push, PR o merge senza l'OK dell'utente.

## Come è fatto
- `src/data/`: tutto ciò che è numero o testo. `city.js` + `districts/` descrivono la città una volta sola (collisioni, percorsi, disegno, mappa).
- `src/sim/`: la simulazione senza disegno (passo 1/60, `Sim.step(input)`, eventi con `drain()`). Gira in Node.
- `src/render/`, `src/ui/`, `src/audio/`: leggono la simulazione, non la cambiano.
- `blender/`: modelli, scheletri e clip da script; scrivono `models/*.csp` e `src/data/sockets.js`.
- `test/_bot.mjs` + `scripts/hunts.mjs`: un finto umano (riflessi 250 ms, mira tremante) che misura le cacce.

## Stato (0.2.0, completo dall'inizio alla fine)
- [x] Quattro quartieri, tre sale sotterranee, otto specie di macchine e tre grandi, sei persone
- [x] Dieci missioni con tre finali, cinque incarichi, otto contratti, abilità, migliorie, cappotti, scambi, salvataggi
- [x] Musica dal vivo, menu, opzioni, due lingue, telefono in orizzontale e verticale, tastiera, mouse, gamepad
- [x] PWA, catalogo, test

## Prove
- `node --test test/*.test.mjs`: campagna intera, cacce e tre grandi combattute da un finto umano, testi nelle due lingue, elenco dei file, e una camminata che controlla che ogni tubo, tetto, cassetta, persona e meta si possa raggiungere.
- `tools/quality/e2e/citta-scordata.spec.mjs`: prima caccia con i soli pollici, salvataggio e ricarica, menu, senza rete (solo Chromium).
- Dopo aver aggiunto o tolto file: `node scripts/files.mjs`.
- Parametri utili nell'indirizzo: `?at=x,z&y=..&yaw=..`, `?m=m4`, `?q=bassa|media|alta`, `?lang=en`, `?fixed`, `?nosw`.

## Dopo il finale
`src/sim/after.js` (`sim.city`): silenzio spegne i lampioni lontani dalle persone e addormenta le macchine, tranne le specie chieste da contratti e missioni; La e accordo rendono le macchine pacifiche finché non le si colpisce (`sim.peace`; `sim.calm` è un'altra cosa, è l'opzione grafica).

## Abitanti
`src/sim/crowd.js` (regole, dadi propri: con o senza folla la caccia è identica, c'è un test), `src/data/doors.js` (portoni usabili: stesso calcolo della facciata), `src/render/crowdview.js` (disegno), `blender/cs/crowd.py` (cinque corpi, vestiti sulle parti 10 e 11 ricolorate dal gioco). Numero massimo per qualità: 4, 8, 12. Si può salire se un iPhone vero regge.

## Trappole già incontrate
- Mai una proprietà di nome `then` su oggetti restituiti da `page.evaluate`: diventano promesse.
- I tubi sono solo un dato: se la testa non arriva sopra il bordo, non portano da nessuna parte. Li controlla `reach.test.mjs`.
- +x è a sinistra sullo schermo quando si guarda verso +z; sottoterra è z > 236.

## Tagliato di proposito
Nuoto, piantare campi ovunque, più di una macchina cavalcabile, armature a pezzi, macchine doppiate con nomi diversi.

## Da verificare con persone vere
iPhone reale (fotogrammi, calore, audio), ascolto della musica, difficoltà.
