# Stato dei lavori (per riprendere dopo un'interruzione)

- Ramo `claude/cinecitta-forensics-71a7f4`, basato su `origin/main`. Niente push/PR senza ok dell'utente.
- File pesanti e temporanei: `/Volumes/PortableSSD/portfolio-roma-forensics-tmp/` (mai richiesti dal gioco). Variabili in `env.sh` lì dentro.
- [x] Design, pipeline Blender, motore, quattro casi, finale, giornalieri, PWA, test
- [x] Partite automatiche (casi 1-4, it/en, esiti vero/di scena/perso, telefono/piccolo/orizzontale/desktop, Chromium e WebKit), prove con il dito, offline, cancelli del repository
- [x] Extra: Il raccordo del giorno
- [ ] Da fare da una persona: provare su un iPhone vero, ascoltare musica ed effetti, scegliere il titolo

## Per continuare

- Server locale: `python3 tools/serve.py 8877`. Gli script Playwright vogliono `PLAYWRIGHT=/percorso/playwright/index.mjs`.
- Dopo aver cambiato un set o le posizioni dei reperti: `node tools/stills.mjs <set>`; dopo aver aggiunto file: `node tools/sw-assets.mjs`.
- Idee non fatte: un quinto caso; altri tipi di prova; voci recitate.
