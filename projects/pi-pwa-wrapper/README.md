# Pi Agents Studio — Pi PWA wrapper

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A dependency-light PWA shell around the [Pi coding agent](https://pi.dev) with a
mobile-friendly **Pi Agents Studio** console for the Faro Studio workspace
(`labs/pi-agents`). It gives you both a chat UI and a management view in the browser
— and as an installable app — over Pi's RPC mode:

- **Streaming transcript**: text, thinking, tool calls and results rendered as they arrive
- **Workspace picker**: choose which directory the agent reads / runs bash in / edits
- **Models & thinking**: switch model or reasoning level from the toolbar
- **Images**: attach screenshots/photos with your message (sent to the model)
- **Extension UI**: `select` / `confirm` / `input` / `editor` dialogs plus
  `notify` / `setStatus` / `setWidget` / `setTitle` from Pi extensions
- **Slash commands**: type `/` for a palette of local commands (`/help /compact /stats /new /clear /logs /server /reconnect`) plus every command the agent registers (extensions/skills); `Tab`/arrows to pick
- **Queue controls**: steer (interrupt after the current tool batch), follow-up, abort
- **Diagnostics**: `Logs` button and `/server` dialog with health checks; the bridge exposes `GET /healthz` and `GET /api/logs` (ring buffer)
- **Session tools**: new session, token/cost stats, context-compaction notices
- **PWA**: manifest + service worker + icons — install it as a standalone app
- **Pi Agents Studio tab**:
  - **Agents**: discovers all 24 Faro Studio agents (`project:*` + `package:*`) from
    `.pi/agents/*.md` and `tracker/agents.json`, with roles, tool permissions, tags,
    thinking level, run statistics, playbook usage and recent activity logs;
  - **Chat with an agent**: spawns `pi --mode rpc` in the pi-agents workspace with
    that agent's profile appended to the system prompt, its `--tools` allowlist and
    its `--thinking` level from the frontmatter; `Generic Pi chat` restores the normal
    workspace agent;
  - **Memory**: allowlisted Markdown editor for agent profiles, activity logs
    (with a dated "Append note" helper), shared `AGENTS.md`, product `BRIEF.md` and
    `CHANGELOG.md`; saving asks for confirmation and writes atomically;
  - **Dependencies**: parses `graphs/*.json`, builds step DAGs by level, validates
    missing agents / missing `needs` / cycles, shows authority flags, limits and the
    agent dependency overview;
  - **Playbooks & runs**: projects needing attention, project cards, tracker runs with
    per-step agent/status/model/artifact, and model telemetry; a kickoff form can
    launch a playbook through the Studio Director (`agent_team` tool);
  - **Tracker actions**: `Tracker check` and `Rebuild tracker` call
    `python3 bin/tracker.py check|build` from the server;
  - **Offline snapshot**: the last loaded Studio dataset and opened memory documents
    are cached in localStorage for read-only consultation when the bridge is offline.

```
┌──────────────────────┐   WebSocket (JSON)   ┌──────────────────────────────┐   JSONL over   ┌──────────────┐
│  Browser / PWA app   │ ◄──────────────────► │  server/index.js             │ ◄────────────► │  pi --mode   │
│  public/ (chat UI)   │                      │  one AgentBridge per client  │   stdin/stdout │  rpc         │
└──────────────────────┘                      └──────────────────────────────┘                └──────────────┘
```

Each browser connection gets its own `pi --mode rpc` subprocess, so multiple tabs/users
are isolated. In **Chat** the agent works in the workspace you pick (the server's root
directory or one of its subdirectories); selecting a Studio agent restarts that
connection's subprocess inside `PI_AGENTS_ROOT` with the selected agent's profile and
tools. The Studio Director launches playbooks via the existing `agent_team` tool, so
the usual Faro Studio pipeline rules continue to apply.

## Requirements

- Node.js ≥ 18
- [Pi](https://pi.dev) installed and available as `pi` on PATH (or point the server at
  it with `PI_BINARY`, e.g. the path to the npm global `.../dist/bundle/cli.js`)
- Model credentials Pi can use (set the usual env vars, or run `pi auth` first)

## Quick start

```bash
npm install
npm start            # http://localhost:8787
```

Open http://localhost:8787 in a browser, pick a workspace from the dropdown, and chat.
Click **Studio** in the top bar to open the Pi Agents Studio console: browse agents,
open their memory, inspect playbooks/dependencies and launch runs.

The Studio root defaults to `../../labs/pi-agents` relative to this project. Override
it with `PI_AGENTS_ROOT` if your workspace lives elsewhere.

To try the demo extension that exercises the PWA dialogs:

```bash
PI_ARGS="--extension $(pwd)/examples-extension/pwa-demo.js" npm start
# then send  /pwa-select   /pwa-confirm   /pwa-input   /pwa-editor   /pwa-widget
```

### Install as an app & mobile use

On the site, use the browser menu **Install app / Add to Home screen**, or trigger the
install prompt if the browser offers it. The service worker caches the UI shell so it
loads offline (chatting, Studio refresh and memory writes still need the server).

The PWA is responsive and works from a phone or tablet, but the bridge server must run
on a machine with `pi` and its credentials. For access outside localhost, expose the
bridge over HTTPS (VPN/Tailscale or a reverse proxy/tunnel) and set `PI_PWA_TOKEN`:
a static HTTPS PWA cannot open a plain `http://192.168.x.x` WebSocket (mixed content),
and the token protects both WebSocket and `/api/studio/*` writes.

### Slash commands

Type `/` in the composer to see a palette:

- **Local** (handled by the wrapper itself): `/help`, `/compact`, `/stats`, `/new`,
  `/clear`, `/logs`, `/server`, `/reconnect`
- **Agent-registered** (extensions, skills, prompt templates — fetched via Pi's
  `get_commands`): e.g. `/pwa-ping`, `/pwa-select`, … when the demo extension is loaded
- Anything else starting with `/` is forwarded to the agent as a normal prompt
  (Pi RPC treats unknown slash text as a plain user message)

`Tab` completes the highlighted suggestion, arrows move, Enter sends.

### When the page is hosted statically (e.g. on the portfolio)

The PWA UI can be served from any static host, but the agent bridge is a Node server.
Point the app at a running bridge with the **Server** toolbar button (or `/server`,
or `?server=http://host:8787` in the URL). The dialog can verify the target via
`GET /healthz`. When no bridge is reachable the status pill shows offline and clicking
it retries.

### Diagnostics & logging

- **`Logs` button** — client log ring (connection, commands, errors, unhandled
  exceptions/promise rejections) with copy/clear; “+ server log” pulls the server ring.
- **`GET /healthz`** — pi resolution, client count, root, uptime.
- **`GET /api/logs`** — last ~500 log lines from the server ring buffer.
- The server prints timestamped logs per connection: spawn state, every RPC command,
  response outcomes, extension-UI dialogs, per-connection event/counter summary on close.

### Security notes

- The agent runs **real shell commands as your user** inside the chosen workspace.
  It can read and modify files there. That is the point — treat it like running `pi`.
- Sessions are ephemeral: when the browser tab closes, the per-tab agent process is
  terminated. The on-screen transcript is persisted locally (localStorage) so history
  survives reloads, but the agent itself starts fresh on the next visit.
- Attachment images are sent to the model provider, base64 inline, exactly like Pi's
  own prompt-image support.
- Log lines may contain prompt text and tool results. Don't expose `/api/logs` or the
  WebSocket to untrusted users; set `PI_PWA_TOKEN` when sharing on a network.
- Studio memory writes are restricted to an allowlist of Markdown docs discovered in
  `PI_AGENTS_ROOT` (shared manual, agent profiles/logs, product briefs/changelogs),
  require `PI_PWA_TOKEN` when configured, and are written atomically. The UI asks for
  confirmation before saving.
- `GET /api/studio/*` and `PUT /api/studio/memory/:id` send CORS headers so a static
  PWA deployment can talk to a bridge on another origin; keep the bridge behind
  HTTPS/VPN and a token.

## Configuration (environment)

| Variable          | Default              | Purpose                                                        |
| ----------------- | -------------------- | -------------------------------------------------------------- |
| `PORT`            | `8787`               | HTTP + WebSocket port                                          |
| `HOST`            | `0.0.0.0`            | Bind address                                                   |
| `PI_PWA_ROOT`     | server working dir   | Root directory browsed for workspaces                          |
| `PI_AGENTS_ROOT`  | `../../labs/pi-agents` | Faro Studio pi-agents workspace for the Studio tab           |
| `PYTHON_BIN`      | `python3`            | Python executable for `Tracker check` / `Rebuild tracker`      |
| `PI_PWA_TOKEN`    | *(unset)*            | If set, WebSocket and `/api/studio/*` require `?token=…`       |
| `PI_BINARY`       | auto-detect          | Override the pi executable (or path to its `cli.js`)           |
| `PI_ARGS`         | *(unset)*            | Extra CLI args for each agent, e.g. `--extension /path/x.ts`   |
| `NODE_ENV`        | *(unset)*            | Currently unused (kept for future logging controls)            |

The token is meant to stop casual access on a LAN, **not** to secure the agent from a
malicious client: whoever can reach the WebSocket can ask the agent to run shell
commands. Run the server on a machine you trust and keep it off the public internet,
or put it behind your own reverse proxy / VPN.

## Browser ⇄ server protocol

The WebSocket endpoint is `/ws`. Both directions use JSON messages with a `kind` field.

Client → server:

| kind             | payload                                   | effect                          |
| ---------------- | ----------------------------------------- | ------------------------------- |
| `rpc`            | `{ msg }`                                 | forward one Pi RPC command      |
| `list_workspaces`|                                           | list root + subdirectories      |
| `set_workspace`  | `{ path }`                                | restart agent in that directory |
| `restart`        |                                           | fresh agent session             |
| `status`         |                                           | ask for agent status            |
| `studio_select_agent` | `{ ref }`                           | restart Pi as that Studio agent |
| `studio_clear_agent`  |                                     | restore generic workspace agent |
| `studio_run_playbook` | `{ graph, project, extra }`         | restart as Studio Director and send the kickoff prompt |

Server → client:

| kind            | payload                                             |
| --------------- | --------------------------------------------------- |
| `hello`         | `{ root, pi, time }`                                |
| `workspaces`    | `{ entries: [{name, path, isRoot}] }`               |
| `status`        | `{ phase: starting\|running\|exited\|failed, cwd }` |
| `agent_event`   | `{ event }` — one parsed Pi RPC event/response      |
| `agent_stderr`  | `{ text }`                                          |
| `error`         | `{ message }`                                       |
| `studio_agent`  | `{ agent }` or `{ agent: null }`                    |
| `studio_kickoff`| `{ message, graph, project }`                       |

Everything Pi emits on stdout (responses, `message_update`, `tool_execution_*`,
`agent_*`, `extension_ui_request`, …) is re-emitted verbatim as `agent_event`, so the
wrapper stays forward-compatible with Pi's RPC protocol — see the Pi docs
(`docs/rpc.md`) for the event reference. Dialog-type `extension_ui_request`s are
rendered by the PWA; the user's answer is sent back with a Pi `extension_ui_response`.

### Studio HTTP API

When `PI_PWA_TOKEN` is set, `/api/studio/*` requires `x-pi-token: <token>` or
`?token=<token>`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/studio/overview` | Counts, blocked projects, model telemetry, tracker summary |
| GET | `/api/studio/agents` | 24 agents with profile/log metadata and step stats |
| GET | `/api/studio/agents/:ref` | Agent detail + parsed activity log entries |
| GET | `/api/studio/graphs` | Playbooks, steps, edges, validation, agent dependencies |
| GET | `/api/studio/projects` | Tracker projects + brief/changelog presence + related runs |
| GET | `/api/studio/runs` | Tracker runs + model telemetry |
| GET | `/api/studio/memory` | Allowlisted memory document index |
| GET | `/api/studio/memory/:id` | Read one document (`shared:agents`, `agent:<slug>:profile\|log`, `product:<slug>:brief\|changelog`) |
| PUT | `/api/studio/memory/:id` | Replace document content `{ content }` (max 512 KB, atomic write) |
| POST | `/api/studio/tracker/check` | Run `python3 bin/tracker.py check` |
| POST | `/api/studio/tracker/build` | Run `python3 bin/tracker.py build` |

`GET /healthz` also reports `studioRoot` and `studioAvailable`.

## Layout

```
pi-pwa-wrapper/
├── package.json
├── README.md
├── server/
│   ├── index.js         # static server + WebSocket bridge + /healthz + /api/logs
│   ├── agent-bridge.js  # one pi RPC subprocess per connection
│   ├── pi.js            # pi discovery / spawn + JSONL framing
│   ├── workspaces.js    # safe workspace listing under a root
│   ├── studio.js        # pi-agents parser, memory allowlist, agent runtime, tracker
│   └── log.js           # ring-buffer logger backing /api/logs
├── public/
│   ├── index.html
│   ├── manifest.webmanifest
│   ├── sw.js            # offline app shell
│   ├── css/style.css
│   ├── js/
│   │   ├── ws-client.js # resilient WebSocket client (server override + logging)
│   │   ├── render.js    # bubbles + small safe markdown renderer
│   │   ├── debug.js     # client log ring + global error capture
│   │   ├── studio.js    # Studio console: agents, memory, dependencies, runs
│   │   └── app.js       # state machine, streaming, dialogs, slash palette, views
│   └── icons/           # generated icons (scripts/make-icons.mjs)
├── examples-extension/
│   └── pwa-demo.js       # extension exercising all wrapper UI surfaces
├── test/
│   └── studio.test.mjs  # Node tests for studio parsers, memory, runtime, tracker
└── scripts/
    ├── make-icons.mjs   # regenerate PNG icons (no deps)
    ├── smoke.mjs        # end-to-end bridge check (needs a working model)
    └── smoke-ext.mjs    # extension-UI dialog round-trip check
```

## Development

Regenerate icons after changing `scripts/make-icons.mjs`:

```bash
npm run icons
```

Run the Studio unit tests (no model credentials needed):

```bash
npm run test:studio   # Node tests: parsers, graphs, memory allowlist, runtime, tracker
```

The end-to-end smoke checks need the pi CLI and, for `test:bridge`, a working model
credential:

```bash
npm run test:ext      # extension-UI dialog round trip
npm run test:bridge   # bridge + workspace switch + streaming prompt
```
