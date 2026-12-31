# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- **Pi Agents Studio tab**: console mobile-first per `labs/pi-agents` con
  - catalogo dei 24 agenti risolto da `.pi/agents/*.md` + `tracker/agents.json`,
    con ruolo, tool, thinking, tag, statistiche run e ultime voci di log;
  - chat dedicata per agente: il bridge avvia `pi --mode rpc` nella root Studio con
    profilo dell’agente in `--append-system-prompt`, allowlist `--tools` e
    `--thinking` dal frontmatter; `Generic Pi chat` ripristina l’agente workspace;
  - editor memoria con allowlist (profili, activity log con append datato,
    `AGENTS.md`, `BRIEF.md`, `CHANGELOG.md`), conferma prima del salvataggio e
    scrittura atomica;
  - vista dipendenze: DAG dei playbook per livelli, validazione agenti/needs/cicli,
    autorità e limiti, panoramica dipendenze tra agenti;
  - vista run/progetti: progetti bloccati o da attenzionare, card prodotto, run del
    tracker con step/agenti/modelli/artefatti e telemetria modelli;
  - form di lancio playbook tramite Studio Director (`agent_team`) e pulsanti
    `Tracker check` / `Rebuild tracker`;
  - snapshot offline in localStorage per consultare agenti, memoria aperta, grafici e
    run quando il bridge non è raggiungibile.
- **API HTTP `/api/studio/*`** (overview, agents, graphs, projects, runs, memory
  read/write, tracker) con CORS e protezione tramite `PI_PWA_TOKEN`; `/healthz`
  riporta `studioRoot` e `studioAvailable`.
- **Messaggi WebSocket** `studio_select_agent`, `studio_clear_agent`,
  `studio_run_playbook`, con risposte `studio_agent` e `studio_kickoff`.
- **Variabili ambiente** `PI_AGENTS_ROOT`, `PYTHON_BIN` e test Node `test:studio`
  con fixture temporanea + verifica del workspace reale.
- Aggiornati manifest, service worker (con `studio.js` e bypass delle API live) e
  README con uso mobile, API e sicurezza.

### Changed

- `AgentBridge` e `spawnPiRpc` accettano argomenti extra, nome e `noSession`, così
  ogni agente Studio può essere avviato con prompt/tool/thinking dedicati.
- La vista chat e la nuova vista Studio sono separate da tab Chat / Studio; la pillola
  agente attivo e il messaggio di kickoff compaiono nel transcript.
- Aumentata la versione a 0.2.0 Alpha e aggiornata la descrizione catalogo.

### Fixed

- Corretto l’ordine di caricamento degli script (`debug.js` prima di `ws-client.js`)
  che causava `window.Dbg` non definito all’avvio.
- Il service worker non intercetta più `/api/*` e `/healthz`, evitando risposte
  stantie durante refresh, memoria e stato offline.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
