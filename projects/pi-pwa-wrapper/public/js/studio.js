/* studio.js — Pi Agents Studio view: agents, memory, dependencies, runs & playbooks. */
(function () {
  "use strict";

  const SNAP_KEY = "pi-pwa:studio:snapshot:v1";
  const D = window.Dbg || { log() {}, warn() {}, error() {}, info() {} };
  const api = () => window.piWS;

  const state = {
    mounted: false,
    shown: false,
    loading: false,
    offline: false,
    snapshotAt: null,
    syncText: "",
    syncKind: "",
    data: null,
    tab: "agents",
    selectedAgent: null,
    agentKind: "all",
    agentQuery: "",
    agentDetails: {},
    selectedGraph: null,
    selectedProject: "",
    kickoffExtra: "",
    docId: null,
    docContent: "",
    docDirty: false,
    docCache: {},
    memoryFilter: "",
    memoryKind: "all",
    activeAgent: null,
    loadingDoc: false,
    error: "",
  };

  let els = {};

  /* ------------------------------------------------------------------ DOM helpers */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === "class") node.className = v;
        else if (k === "textContent") node.textContent = String(v);
        else if (k === "dataset") Object.assign(node.dataset, v);
        else if (k === "style") node.style.cssText = v;
        else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
        else if (k === "value") node.value = v;
        else if (k === "disabled" || k === "open" || k === "checked") node[k] = !!v;
        else node.setAttribute(k, v === true ? "" : v);
      }
    }
    if (children !== undefined && children !== null) append(node, children);
    return node;
  }

  function append(node, children) {
    const list = Array.isArray(children) ? children : [children];
    for (const c of list) {
      if (c === null || c === undefined || c === false) continue;
      if (c instanceof Node) node.append(c);
      else node.append(document.createTextNode(String(c)));
    }
    return node;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function fmtDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString(undefined, {
      year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit",
    });
  }

  function shortDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString(undefined, { month: "short", day: "2-digit" });
  }

  function badge(text, kind) {
    return el("span", { class: `studio-badge${kind ? " " + kind : ""}`, textContent: text });
  }

  /* ------------------------------------------------------------------ API */
  function apiUrl(path) {
    const ws = api();
    const base = ws && typeof ws.httpBase === "function" ? ws.httpBase() : location.origin;
    const token = ws && typeof ws.getToken === "function" ? ws.getToken() : "";
    const sep = path.includes("?") ? "&" : "?";
    return `${String(base).replace(/\/+$/, "")}/api/studio/${path}${token ? `${sep}token=${encodeURIComponent(token)}` : ""}`;
  }

  async function apiFetch(path, options = {}) {
    const ws = api();
    const token = ws && typeof ws.getToken === "function" ? ws.getToken() : "";
    const headers = { ...(options.headers || {}) };
    if (options.body) headers["Content-Type"] = "application/json";
    if (token) headers["x-pi-token"] = token;
    const res = await fetch(apiUrl(path), { ...options, headers, cache: "no-store" });
    let data = null;
    const text = await res.text();
    try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
    if (!res.ok) {
      const err = new Error((data && (data.error || data.message)) || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function fetchAll() {
    const [overview, agents, graphs, projects, runs, memory] = await Promise.all([
      apiFetch("overview"),
      apiFetch("agents"),
      apiFetch("graphs"),
      apiFetch("projects"),
      apiFetch("runs"),
      apiFetch("memory"),
    ]);
    return { overview, agents, graphs, projects, runs, memory };
  }

  /* ------------------------------------------------------------------ snapshot */
  function saveSnapshot() {
    if (!state.data) return;
    try {
      localStorage.setItem(SNAP_KEY, JSON.stringify({
        savedAt: state.offline ? state.snapshotAt : Date.now(),
        data: state.data,
        docCache: state.docCache,
      }));
    } catch (err) {
      D.warn("studio", `snapshot save failed: ${err}`);
    }
  }

  function loadSnapshot() {
    try {
      const raw = localStorage.getItem(SNAP_KEY);
      if (!raw) return false;
      const snap = JSON.parse(raw);
      if (!snap || !snap.data) return false;
      state.data = snap.data;
      state.docCache = snap.docCache && typeof snap.docCache === "object" ? snap.docCache : {};
      state.snapshotAt = snap.savedAt || null;
      state.offline = true;
      state.syncKind = "warn";
      state.syncText = `Offline snapshot · ${fmtDate(snap.savedAt)}`;
      return true;
    } catch {
      return false;
    }
  }

  async function refresh() {
    if (state.loading) return;
    state.loading = true;
    state.error = "";
    renderHeaderStatus();
    try {
      const data = await fetchAll();
      state.data = data;
      state.offline = false;
      state.snapshotAt = Date.now();
      state.syncKind = "ok";
      state.syncText = `Live · ${new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
      saveSnapshot();
      normalizeSelection();
      renderAll();
      D.log("studio", "studio data refreshed");
    } catch (err) {
      const hadData = !!state.data;
      if (!hadData) {
        loadSnapshot();
      } else {
        state.snapshotAt = state.snapshotAt || Date.now();
        saveSnapshot();
      }
      state.offline = true;
      state.error = String(err.message || err);
      state.syncKind = "warn";
      state.syncText = state.snapshotAt
        ? `Server unreachable · snapshot ${fmtDate(state.snapshotAt)}`
        : "Server unreachable";
      if (!state.docDirty) renderAll();
      else renderHeaderStatus();
      D.warn("studio", `refresh failed: ${err.message || err}`);
    } finally {
      state.loading = false;
      renderHeaderStatus();
    }
  }

  function normalizeSelection() {
    const data = state.data;
    if (!data) return;
    const agents = data.agents?.agents || [];
    if (state.activeAgent && !state.selectedAgent) state.selectedAgent = state.activeAgent.ref;
    if (!state.selectedAgent || !agents.some((a) => a.ref === state.selectedAgent)) {
      state.selectedAgent = agents[0]?.ref || null;
    }
    const graphs = data.graphs?.graphs || [];
    if (!state.selectedGraph || !graphs.some((g) => g.file === state.selectedGraph)) {
      state.selectedGraph = graphs[0]?.file || null;
    }
    const docs = data.memory?.docs || [];
    if (state.docId && !docs.some((d) => d.id === state.docId)) {
      state.docId = null;
      state.docContent = "";
      state.docDirty = false;
    }
    const projects = data.projects?.projects || [];
    if (state.selectedProject && !projects.some((p) => p.slug === state.selectedProject)) {
      state.selectedProject = "";
    }
  }

  /* ------------------------------------------------------------------ shell */
  function mount() {
    const view = document.getElementById("studio-view");
    if (!view || state.mounted) return;
    state.mounted = true;

    const shell = el("div", { class: "studio-shell" });
    const head = el("header", { class: "studio-head" });
    els.root = el("p", { class: "studio-root", id: "studio-root", textContent: "workspace: —" });
    const titleWrap = el("div", { class: "studio-title-wrap" }, [
      el("div", { class: "studio-kicker", textContent: "FARO STUDIO · PI AGENTS" }),
      el("h2", { class: "studio-title", textContent: "Agents Control Room" }),
      els.root,
    ]);
    const headActions = el("div", { class: "studio-head-actions" });
    els.sync = el("span", { class: "pill studio-sync", id: "studio-sync", textContent: "not loaded" });
    els.refreshBtn = el("button", { class: "btn", type: "button", id: "studio-refresh", textContent: "Refresh" });
    els.checkBtn = el("button", { class: "btn ghost", type: "button", id: "studio-tracker-check", textContent: "Tracker check" });
    els.buildBtn = el("button", { class: "btn ghost", type: "button", id: "studio-tracker-build", textContent: "Rebuild tracker" });
    headActions.append(els.sync, els.refreshBtn, els.checkBtn, els.buildBtn);
    head.append(titleWrap, headActions);

    els.kpis = el("section", { class: "studio-kpis", id: "studio-kpis", "aria-label": "Studio overview" });

    els.tabs = el("nav", { class: "studio-tabs", role: "tablist", "aria-label": "Studio sections" });
    const tabDefs = [
      ["agents", "Agents"],
      ["runs", "Runs & Projects"],
      ["dependencies", "Dependencies"],
      ["memory", "Memory"],
    ];
    els.tabButtons = {};
    for (const [key, label] of tabDefs) {
      const b = el("button", {
        class: "studio-tab", type: "button", role: "tab", "data-stab": key,
        "aria-selected": state.tab === key ? "true" : "false",
        textContent: label,
      });
      b.addEventListener("click", () => setTab(key));
      els.tabButtons[key] = b;
      els.tabs.append(b);
    }

    els.content = el("div", { class: "studio-content", id: "studio-content" });
    shell.append(head, els.kpis, els.tabs, els.content);
    clear(view);
    view.append(shell);

    els.refreshBtn.addEventListener("click", () => refresh());
    els.checkBtn.addEventListener("click", () => runTracker("check"));
    els.buildBtn.addEventListener("click", () => runTracker("build"));
  }

  function renderHeaderStatus() {
    if (!els.sync) return;
    els.sync.className = `pill studio-sync${state.syncKind ? " " + state.syncKind : ""}`;
    if (state.loading) els.sync.textContent = "syncing…";
    else els.sync.textContent = state.syncText || (state.data ? "ready" : "not loaded");
    if (els.refreshBtn) els.refreshBtn.disabled = state.loading;
    if (els.checkBtn) els.checkBtn.disabled = state.loading || state.offline;
    if (els.buildBtn) els.buildBtn.disabled = state.loading || state.offline;
    if (els.root) els.root.textContent = `workspace: ${state.data?.overview?.root || "—"}`;
  }

  function renderKPIs() {
    if (!els.kpis) return;
    clear(els.kpis);
    if (!state.data) {
      els.kpis.append(el("p", { class: "studio-empty", textContent: state.error || "No studio data yet. Press Refresh." }));
      return;
    }
    const c = state.data.overview?.counts || {};
    const items = [
      ["Agents", `${c.agents ?? "—"}`, `${c.projectAgents ?? 0} project · ${c.packageAgents ?? 0} package`],
      ["Playbooks", `${c.graphs ?? "—"}`, c.invalidGraphs ? `${c.invalidGraphs} with warnings` : "all valid"],
      ["Projects", `${c.projects ?? "—"}`, c.blockedProjects ? `${c.blockedProjects} need attention` : "all clear"],
      ["Runs", `${c.runs ?? "—"}`, `${c.stepsComplete ?? 0}/${c.steps ?? 0} steps complete`],
      ["Memory docs", `${c.memoryDocs ?? "—"}`, state.offline ? "snapshot" : "markdown"],
    ];
    for (const [label, value, sub] of items) {
      els.kpis.append(el("div", { class: "studio-kpi" }, [
        el("span", { class: "studio-kpi-label", textContent: label }),
        el("strong", { class: "studio-kpi-value", textContent: value }),
        el("span", { class: "studio-kpi-sub", textContent: sub }),
      ]));
    }
  }

  function setTab(tab) {
    if (!["agents", "runs", "dependencies", "memory"].includes(tab)) return;
    state.tab = tab;
    for (const [key, b] of Object.entries(els.tabButtons || {})) {
      b.setAttribute("aria-selected", key === tab ? "true" : "false");
      b.classList.toggle("active", key === tab);
    }
    renderContent();
    if (els.content) els.content.scrollTop = 0;
  }

  function renderAll() {
    renderHeaderStatus();
    renderKPIs();
    for (const [key, b] of Object.entries(els.tabButtons || {})) {
      b.setAttribute("aria-selected", key === state.tab ? "true" : "false");
      b.classList.toggle("active", key === state.tab);
    }
    renderContent();
  }

  function renderContent() {
    if (!els.content) return;
    if (!state.data) {
      clear(els.content);
      els.content.append(el("div", { class: "studio-empty" }, [
        el("p", {}, state.error || "No studio data yet."),
        el("button", { class: "btn primary", type: "button", textContent: "Retry", onclick: () => refresh() }),
      ]));
      return;
    }
    if (state.offline) {
      const note = el("div", { class: "studio-offline-note" }, [
        el("span", {}, `Offline snapshot from ${fmtDate(state.snapshotAt)} — connect to the bridge server to refresh or edit memory.`),
        el("button", { class: "btn", type: "button", textContent: "Reconnect", onclick: () => api()?.retry?.() }),
      ]);
      const bodyHost = el("div", { class: "studio-content-body" });
      renderTabInto(bodyHost);
      clear(els.content);
      els.content.append(note, bodyHost);
      return;
    }
    clear(els.content);
    renderTabInto(els.content);
  }

  function renderTabInto(host) {
    if (state.tab === "agents") renderAgents(host);
    else if (state.tab === "runs") renderRuns(host);
    else if (state.tab === "dependencies") renderDependencies(host);
    else if (state.tab === "memory") renderMemory(host);
  }

  /* ------------------------------------------------------------------ agents */
  function agentMap() {
    return new Map((state.data?.agents?.agents || []).map((a) => [a.ref, a]));
  }

  function renderAgents(host) {
    const agents = state.data.agents?.agents || [];
    const filterBar = el("div", { class: "studio-toolbar" });
    const search = el("input", {
      class: "studio-input", type: "search", placeholder: "Search agents, roles, tools…",
      value: state.agentQuery, "aria-label": "Search agents",
    });
    search.addEventListener("input", () => {
      state.agentQuery = search.value;
      renderAgentList();
    });
    const kindSel = el("select", { class: "studio-select", "aria-label": "Agent kind" }, [
      el("option", { value: "all", textContent: "All agents" }),
      el("option", { value: "project", textContent: "Project agents" }),
      el("option", { value: "package", textContent: "Packaged labor" }),
    ]);
    kindSel.value = state.agentKind;
    kindSel.addEventListener("change", () => { state.agentKind = kindSel.value; renderAgentList(); });
    const generic = el("button", {
      class: "btn ghost", type: "button", textContent: "Generic Pi chat",
      onclick: () => {
        api()?.send({ kind: "studio_clear_agent" });
        window.piPWA?.showView?.("chat");
        window.piPWA?.toast?.("Studio", "Switched to generic Pi chat.", "info");
      },
    });
    filterBar.append(search, kindSel, generic);

    const layout = el("div", { class: "studio-agents-layout" });
    els.agentList = el("div", { class: "studio-agent-list" });
    els.agentDetail = el("div", { class: "studio-agent-detail" });
    layout.append(els.agentList, els.agentDetail);
    host.append(filterBar, layout);
    renderAgentList();

    const selected = state.selectedAgent || agents[0]?.ref;
    if (selected) loadAgentDetail(selected);
    else els.agentDetail.append(el("p", { class: "studio-empty", textContent: "No agents found in this workspace." }));
  }

  function renderAgentList() {
    if (!els.agentList) return;
    const agents = state.data?.agents?.agents || [];
    const q = state.agentQuery.trim().toLowerCase();
    const list = agents.filter((a) => {
      if (state.agentKind !== "all" && a.kind !== state.agentKind) return false;
      if (!q) return true;
      return [a.name, a.ref, a.role, a.description, ...(a.tags || []), ...(a.tools || [])]
        .join(" ").toLowerCase().includes(q);
    });
    clear(els.agentList);
    els.agentList.append(el("div", { class: "studio-list-count", textContent: `${list.length} of ${agents.length} agents` }));
    if (!list.length) {
      els.agentList.append(el("p", { class: "studio-empty", textContent: "No agents match this filter." }));
      return;
    }
    for (const a of list) {
      const active = a.ref === state.selectedAgent || a.ref === state.activeAgent?.ref;
      const button = el("button", {
        class: `studio-agent-item${active ? " active" : ""}${a.ref === state.activeAgent?.ref ? " current" : ""}`,
        type: "button",
        dataset: { ref: a.ref },
      }, [
        el("span", { class: "studio-agent-emoji", textContent: a.emoji || "🤖" }),
        el("span", { class: "studio-agent-item-main" }, [
          el("span", { class: "studio-agent-name", textContent: a.name }),
          el("span", { class: "studio-agent-role", textContent: a.role }),
          el("span", { class: "studio-chips" }, [
            badge(a.kind === "project" ? "project" : "package", a.kind === "project" ? "blue" : "violet"),
            ...(a.tools || []).slice(0, 4).map((t) => badge(t, t === "bash" || t === "write" || t === "edit" ? "warn" : "")),
          ]),
        ]),
      ]);
      button.addEventListener("click", () => {
        state.selectedAgent = a.ref;
        renderAgentList();
        loadAgentDetail(a.ref);
      });
      els.agentList.append(button);
    }
  }

  async function loadAgentDetail(ref) {
    if (!els.agentDetail) return;
    clear(els.agentDetail);
    const summary = agentMap().get(ref);
    if (!summary) {
      els.agentDetail.append(el("p", { class: "studio-empty", textContent: "Agent not found." }));
      return;
    }
    els.agentDetail.append(el("div", { class: "studio-loading", textContent: `Loading ${summary.name}…` }));
    let detail = state.agentDetails[ref];
    if (!detail) {
      try {
        detail = await apiFetch(`agents/${encodeURIComponent(ref)}`);
        state.agentDetails[ref] = detail;
      } catch (err) {
        detail = { ...summary, logEntries: [] };
      }
    }
    if (state.selectedAgent !== ref) return;
    renderAgentDetail(detail);
  }

  function renderAgentDetail(agent) {
    if (!els.agentDetail) return;
    clear(els.agentDetail);
    const graphs = state.data?.graphs || {};
    const dep = (graphs.dependencies || []).find((d) => d.ref === agent.ref);
    const byRef = agentMap();
    const stats = agent.stats || { runs: 0, steps: {}, models: {}, playbooks: [] };
    const header = el("div", { class: "studio-detail-head" }, [
      el("div", { class: "studio-detail-avatar", textContent: agent.emoji || "🤖" }),
      el("div", { class: "studio-detail-title" }, [
        el("h3", {}, [agent.name, " ", badge(agent.kind, agent.kind === "project" ? "blue" : "violet")]),
        el("p", { class: "studio-muted", textContent: agent.role }),
        el("code", { class: "studio-ref", textContent: agent.ref }),
      ]),
    ]);
    const actions = el("div", { class: "studio-action-row" });
    const chatBtn = el("button", {
      class: "btn primary", type: "button", id: "studio-chat-agent",
      textContent: `Chat with ${agent.name}`,
      onclick: () => {
        if (!api()) return;
        api().send({ kind: "studio_select_agent", ref: agent.ref });
        window.piPWA?.showView?.("chat");
        window.piPWA?.toast?.("Studio agent", `Starting ${agent.name}…`, "info", 3500);
      },
    });
    const profileDoc = state.data.memory?.docs?.find((d) => d.id === `agent:${agent.slug}:profile`);
    const logDoc = state.data.memory?.docs?.find((d) => d.id === `agent:${agent.slug}:log`);
    actions.append(chatBtn);
    if (profileDoc) actions.append(el("button", {
      class: "btn", type: "button", textContent: "Open profile memory",
      onclick: () => openMemoryDoc(profileDoc.id),
    }));
    if (logDoc) actions.append(el("button", {
      class: "btn", type: "button", textContent: "Open activity log",
      onclick: () => openMemoryDoc(logDoc.id),
    }));

    const statCards = el("div", { class: "studio-detail-grid" }, [
      kpiMini("Runs", String(stats.runs ?? 0)),
      kpiMini("Steps done", `${stats.steps?.complete ?? 0}/${stats.steps?.total ?? 0}`),
      kpiMini("Failed", String(stats.steps?.failed ?? 0), (stats.steps?.failed ?? 0) > 0 ? "warn" : ""),
      kpiMini("Blocked", String(stats.steps?.blocked ?? 0), (stats.steps?.blocked ?? 0) > 0 ? "warn" : ""),
      kpiMini("Last seen", shortDate(stats.lastSeen)),
      kpiMini("Thinking", agent.thinking || "default"),
    ]);

    const info = el("div", { class: "studio-info-grid" });
    if (agent.description) info.append(el("div", { class: "studio-info-card" }, [
      el("div", { class: "studio-section-label", textContent: "Role & instructions" }),
      el("p", { class: "studio-md-text", textContent: agent.description }),
    ]));
    const chips = el("div", { class: "studio-info-card" }, [
      el("div", { class: "studio-section-label", textContent: "Capabilities" }),
      el("div", { class: "studio-chips" }, [
        ...(agent.tools || []).map((t) => badge(t, ["bash", "write", "edit"].includes(t) ? "warn" : "blue")),
        ...(agent.tags || []).map((t) => badge(t, "muted")),
      ]),
    ]);
    info.append(chips);
    if (dep && (dep.usedIn?.length || dep.after?.length)) {
      info.append(el("div", { class: "studio-info-card" }, [
        el("div", { class: "studio-section-label", textContent: "Playbooks & dependencies" }),
        el("p", { class: "studio-small", textContent: dep.usedIn?.length ? `Used in: ${dep.usedIn.join(", ")}` : "Not used in a playbook yet." }),
        el("p", { class: "studio-small studio-muted", textContent: dep.after?.length ? `Works after: ${dep.after.map((r) => byRef.get(r)?.name || r).join(", ")}` : "No upstream agent dependency." }),
      ]));
    }
    if (stats.playbooks?.length) {
      info.append(el("div", { class: "studio-info-card" }, [
        el("div", { class: "studio-section-label", textContent: "Recorded run playbooks" }),
        el("p", { class: "studio-small", textContent: stats.playbooks.join(", ") }),
      ]));
    }

    const logCard = el("div", { class: "studio-info-card" }, [
      el("div", { class: "studio-section-label", textContent: `Recent activity log (${agent.logEntries?.length || 0})` }),
    ]);
    if (agent.logEntries?.length) {
      const recent = agent.logEntries.slice(-4).reverse();
      for (const entry of recent) {
        logCard.append(el("details", { class: "studio-log-entry" }, [
          el("summary", {}, [badge(entry.date, "muted"), " ", entry.title || "Entry"]),
          el("p", { class: "studio-log-body", textContent: entry.body || "" }),
        ]));
      }
    } else {
      logCard.append(el("p", { class: "studio-small studio-muted", textContent: agent.log?.exists ? "No dated entries found." : "No activity log file for this agent." }));
    }

    els.agentDetail.append(header, actions, statCards, info, logCard);
  }

  function kpiMini(label, value, kind) {
    return el("div", { class: "studio-mini-kpi" }, [
      el("span", { class: "studio-kpi-label", textContent: label }),
      el("strong", { class: `studio-mini-value${kind ? " " + kind : ""}`, textContent: value }),
    ]);
  }

  /* ------------------------------------------------------------------ runs & projects */
  function statusBadge(status) {
    const s = String(status || "unknown").toLowerCase();
    const kind = s === "complete" || s === "ok" || s === "live" ? "ok"
      : s === "failed" || s === "blocked" ? "err"
      : s === "running" || s === "partial" ? "warn" : "muted";
    return badge(s, kind);
  }

  function renderRuns(host) {
    const projects = state.data.projects?.projects || [];
    const runs = state.data.runs?.runs || [];
    const models = state.data.runs?.models || [];
    const blocked = state.data.overview?.blockedProjects || [];

    if (blocked.length) {
      const alert = el("section", { class: "studio-alert-block" }, [
        el("h3", { class: "studio-section-title", textContent: `Projects needing attention (${blocked.length})` }),
      ]);
      for (const p of blocked) {
        alert.append(el("div", { class: "studio-alert-row" }, [
          el("span", { class: "studio-agent-emoji", textContent: p.emoji || "📦" }),
          el("div", {}, [
            el("strong", {}, `${p.name || p.slug} `),
            statusBadge(p.status || "blocked"),
            el("div", { class: "studio-small", textContent: p.blocker || "—" }),
            el("div", { class: "studio-small studio-muted", textContent: p.nextStep ? `Next: ${p.nextStep}` : "" }),
          ]),
        ]));
      }
      host.append(alert);
    }

    const projSection = el("section", { class: "studio-section" }, [
      el("h3", { class: "studio-section-title", textContent: `Projects (${projects.length})` }),
      el("div", { class: "studio-proj-grid" }),
    ]);
    const grid = projSection.querySelector(".studio-proj-grid");
    for (const p of projects) {
      grid.append(el("article", { class: "studio-card studio-proj-card" }, [
        el("div", { class: "studio-card-head" }, [
          el("span", { class: "studio-agent-emoji", textContent: p.emoji || "📦" }),
          el("div", {}, [
            el("strong", { textContent: p.name || p.slug }),
            el("div", { class: "studio-small studio-muted", textContent: p.category || p.slug }),
          ]),
          statusBadge(p.status || "idle"),
        ]),
        el("div", { class: "studio-chips" }, [
          badge(p.stage || "unknown", "blue"),
          ...(p.hasBrief ? [badge("BRIEF", "muted")] : []),
          ...(p.hasChangelog ? [badge("CHANGELOG", "muted")] : []),
        ]),
        p.blocker ? el("p", { class: "studio-small studio-warn-text", textContent: `Blocker: ${p.blocker}` }) : null,
        p.nextStep ? el("p", { class: "studio-small studio-muted", textContent: `Next: ${p.nextStep}` }) : null,
        p.briefPath ? el("code", { class: "studio-ref", textContent: p.briefPath }) : null,
      ]));
    }
    host.append(projSection);

    const runSection = el("section", { class: "studio-section" }, [
      el("h3", { class: "studio-section-title", textContent: `Runs (${runs.length})` }),
    ]);
    if (!runs.length) runSection.append(el("p", { class: "studio-empty", textContent: "No tracker run records yet." }));
    runs.forEach((run, index) => {
      const details = el("details", { class: "studio-card studio-run-card", open: index < 2 });
      const summary = el("summary", { class: "studio-run-summary" }, [
        el("span", { class: "studio-run-id", textContent: run.id }),
        statusBadge(run.status),
        el("span", { class: "studio-small studio-muted", textContent: `${run.project || "—"} · ${run.graph || "—"}` }),
        el("span", { class: "studio-small studio-muted", textContent: shortDate(run.finishedAt || run.startedAt) }),
      ]);
      details.append(summary);
      if (run.summary) details.append(el("p", { class: "studio-run-desc", textContent: run.summary }));
      if (run.outcome) details.append(el("p", { class: "studio-small" }, ["Outcome: ", el("strong", { textContent: run.outcome })]));
      if (run.steps?.length) {
        const table = el("table", { class: "studio-table" });
        table.append(el("thead", {}, el("tr", {}, [
          el("th", { textContent: "Step" }), el("th", { textContent: "Agent" }),
          el("th", { textContent: "Status" }), el("th", { textContent: "Model" }),
          el("th", { textContent: "Artifact / note" }),
        ])));
        const tbody = el("tbody");
        for (const step of run.steps) {
          tbody.append(el("tr", {}, [
            el("td", {}, el("code", { textContent: step.id || "—" })),
            el("td", { textContent: step.agent || "—" }),
            el("td", {}, statusBadge(step.status)),
            el("td", { class: "studio-small", textContent: step.model || run.model || "—" }),
            el("td", { class: "studio-small" }, [step.artifact ? `${step.artifact} · ` : "", step.note || ""]),
          ]));
        }
        table.append(tbody);
        details.append(table);
      }
      runSection.append(details);
    });
    host.append(runSection);

    if (models.length) {
      const modelSection = el("section", { class: "studio-section" }, [
        el("h3", { class: "studio-section-title", textContent: "Model telemetry" }),
      ]);
      const table = el("table", { class: "studio-table" });
      table.append(el("thead", {}, el("tr", {}, [
        el("th", { textContent: "Model" }), el("th", { textContent: "Steps" }),
        el("th", { textContent: "Complete" }), el("th", { textContent: "Failed" }),
        el("th", { textContent: "Blocked" }), el("th", { textContent: "Agents" }),
      ])));
      const tbody = el("tbody");
      for (const m of models) {
        tbody.append(el("tr", {}, [
          el("td", {}, el("code", { textContent: m.model })),
          el("td", { textContent: String(m.total) }),
          el("td", { textContent: String(m.complete) }),
          el("td", { class: m.failed ? "studio-err-text" : "", textContent: String(m.failed) }),
          el("td", { textContent: String(m.blocked) }),
          el("td", { class: "studio-small", textContent: Object.entries(m.agents || {}).map(([k, v]) => `${k.replace(/^[^:]+:/, "")}×${v}`).join(", ") }),
        ]));
      }
      table.append(tbody);
      modelSection.append(table);
      host.append(modelSection);
    }
  }

  /* ------------------------------------------------------------------ dependencies */
  function stepLevels(graph) {
    const byId = new Map((graph.steps || []).map((s) => [s.id, s]));
    const cache = new Map();
    function level(id, stack = new Set()) {
      if (cache.has(id)) return cache.get(id);
      if (stack.has(id)) return 0;
      const step = byId.get(id);
      if (!step || !step.needs?.length) return 0;
      stack.add(id);
      let max = -1;
      for (const need of step.needs) if (byId.has(need)) max = Math.max(max, level(need, stack));
      stack.delete(id);
      const val = max + 1;
      cache.set(id, val);
      return val;
    }
    for (const step of graph.steps || []) level(step.id);
    return cache;
  }

  function renderDependencies(host) {
    const graphs = state.data.graphs?.graphs || [];
    const deps = state.data.graphs?.dependencies || [];
    const byRef = agentMap();
    const layout = el("div", { class: "studio-deps-layout" });
    const list = el("div", { class: "studio-graph-list" });
    list.append(el("div", { class: "studio-list-count", textContent: `${graphs.length} playbooks` }));
    for (const g of graphs) {
      const btn = el("button", {
        class: `studio-graph-item${g.file === state.selectedGraph ? " active" : ""}`,
        type: "button",
      }, [
        el("span", { class: "studio-graph-title", textContent: g.title }),
        el("span", { class: "studio-small studio-muted", textContent: g.file }),
        el("span", { class: "studio-chips" }, [
          badge(`${g.steps?.length || 0} steps`, "muted"),
          g.validation?.ok ? badge("valid", "ok") : badge("warning", "err"),
        ]),
      ]);
      btn.addEventListener("click", () => {
        state.selectedGraph = g.file;
        state.selectedProject = "";
        state.kickoffExtra = "";
        renderContent();
      });
      list.append(btn);
    }
    const detail = el("div", { class: "studio-graph-detail" });
    const graph = graphs.find((g) => g.file === state.selectedGraph) || graphs[0];
    if (!graph) {
      detail.append(el("p", { class: "studio-empty", textContent: "No playbooks found in graphs/." }));
    } else {
      detail.append(el("div", { class: "studio-detail-head studio-graph-head" }, [
        el("div", { class: "studio-detail-title" }, [
          el("h3", { textContent: graph.title }),
          el("code", { class: "studio-ref", textContent: graph.file }),
        ]),
        graph.validation?.ok ? badge("valid DAG", "ok") : badge("needs attention", "err"),
      ]));
      if (graph.objective) detail.append(el("p", { class: "studio-run-desc", textContent: graph.objective }));

      const auth = graph.authority || {};
      detail.append(el("div", { class: "studio-chips" }, [
        badge(`read ${auth.allowFilesystemRead ? "on" : "off"}`, auth.allowFilesystemRead ? "blue" : "muted"),
        badge(`shell ${auth.allowShellTools ? "on" : "off"}`, auth.allowShellTools ? "warn" : "muted"),
        badge(`mutation ${auth.allowMutationTools ? "on" : "off"}`, auth.allowMutationTools ? "warn" : "muted"),
        graph.limits?.concurrency ? badge(`concurrency ${graph.limits.concurrency}`, "muted") : null,
        graph.limits?.timeoutSecondsPerStep ? badge(`timeout ${graph.limits.timeoutSecondsPerStep}s`, "muted") : null,
      ]));

      if (!graph.validation?.ok) {
        const issues = [];
        if (graph.validation?.missingAgents?.length) issues.push(`Missing agents: ${graph.validation.missingAgents.join(", ")}`);
        if (graph.validation?.missingNeeds?.length) issues.push(`Missing needs: ${graph.validation.missingNeeds.map((m) => `${m.step}→${m.need}`).join(", ")}`);
        if (graph.validation?.cycles?.length) issues.push(`Cycles: ${graph.validation.cycles.map((c) => c.join(" → ")).join("; ")}`);
        detail.append(el("div", { class: "studio-alert-row" }, [
          el("div", {}, [el("strong", { textContent: "Dependency validation" }), el("div", { class: "studio-small studio-err-text", textContent: issues.join(" · ") })]),
        ]));
      }

      const levels = stepLevels(graph);
      const maxLevel = Math.max(0, ...[...levels.values()]);
      const dag = el("div", { class: "studio-dag", style: `grid-template-columns: repeat(${maxLevel + 1}, minmax(180px, 1fr));` });
      for (let lvl = 0; lvl <= maxLevel; lvl++) {
        const col = el("div", { class: "studio-dag-col" }, [
          el("div", { class: "studio-section-label", textContent: `Level ${lvl}` }),
        ]);
        for (const step of (graph.steps || []).filter((s) => (levels.get(s.id) || 0) === lvl)) {
          const agent = step.agentRef ? byRef.get(step.agentRef) : null;
          col.append(el("div", { class: "studio-dag-node", dataset: { step: step.id } }, [
            el("div", { class: "studio-dag-step" }, [el("span", { textContent: step.agentEmoji || "🤖" }), " ", el("strong", { textContent: step.id })]),
            el("div", { class: "studio-small", textContent: `${step.agentEmoji || "🤖"} ${step.agentName || "unassigned"}` }),
            el("code", { class: "studio-ref", textContent: step.agentRef || "no agent" }),
            step.needs?.length ? el("div", { class: "studio-small studio-muted", textContent: `needs: ${step.needs.join(", ")}` }) : el("div", { class: "studio-small studio-muted", textContent: "entry step" }),
          ]));
        }
        dag.append(col);
      }
      detail.append(el("div", { class: "studio-section-label", textContent: "Dependency graph (steps arranged by level)" }), dag);

      const details = el("details", { class: "studio-card studio-step-tasks" }, [
        el("summary", { class: "studio-run-summary" }, el("strong", { textContent: `Step tasks (${graph.steps?.length || 0})` })),
      ]);
      for (const step of graph.steps || []) {
        details.append(el("div", { class: "studio-step-task" }, [
          el("div", {}, [el("code", { textContent: step.id }), " ", el("span", { class: "studio-small studio-muted", textContent: `→ ${step.agentRef || "unassigned"}` })]),
          el("p", { class: "studio-small studio-md-text", textContent: step.task || "" }),
        ]));
      }
      detail.append(details);

      const form = el("div", { class: "studio-kickoff" }, [
        el("div", { class: "studio-section-label", textContent: "Launch with Studio Director" }),
        el("div", { class: "studio-kickoff-row" }),
      ]);
      const row = form.querySelector(".studio-kickoff-row");
      const projSel = el("select", { class: "studio-select", "aria-label": "Project for kickoff" });
      projSel.append(el("option", { value: "", textContent: "No product / custom run" }));
      for (const p of state.data.projects?.projects || []) {
        projSel.append(el("option", { value: p.slug, textContent: `${p.emoji || "📦"} ${p.name || p.slug} (${p.slug})` }));
      }
      projSel.value = state.selectedProject || "";
      projSel.addEventListener("change", () => { state.selectedProject = projSel.value; });
      const extra = el("textarea", {
        class: "studio-textarea studio-kickoff-extra", rows: 2,
        placeholder: "Optional kickoff details: owned files, exclusions, validation commands…",
        "aria-label": "Kickoff details",
      });
      extra.value = state.kickoffExtra || "";
      extra.addEventListener("input", () => { state.kickoffExtra = extra.value; });
      const launch = el("button", {
        class: "btn primary", type: "button", textContent: "Launch playbook",
        disabled: state.offline,
        onclick: () => {
          if (state.offline || !api()) return;
          api().send({ kind: "studio_run_playbook", graph: graph.file, project: projSel.value, extra: extra.value });
          window.piPWA?.showView?.("chat");
          window.piPWA?.toast?.("Studio Director", `Launching ${graph.file}…`, "info", 4000);
        },
      });
      row.append(projSel, extra, launch);
      detail.append(form);
    }
    layout.append(list, detail);
    host.append(layout);

    if (deps.length) {
      const depSection = el("section", { class: "studio-section" }, [
        el("h3", { class: "studio-section-title", textContent: "Agent dependency overview" }),
        el("div", { class: "studio-dep-grid" }),
      ]);
      const grid = depSection.querySelector(".studio-dep-grid");
      for (const dep of deps) {
        const a = byRef.get(dep.ref);
        grid.append(el("div", { class: "studio-card studio-dep-card" }, [
          el("strong", {}, `${a?.emoji || "🤖"} ${a?.name || dep.ref}`),
          el("code", { class: "studio-ref", textContent: dep.ref }),
          el("div", { class: "studio-small studio-muted", textContent: `Used in: ${dep.usedIn.join(", ") || "—"}` }),
          el("div", { class: "studio-small", textContent: dep.after.length ? `Works after: ${dep.after.map((r) => byRef.get(r)?.name || r).join(", ")}` : "No upstream dependency" }),
        ]));
      }
      host.append(depSection);
    }
  }

  /* ------------------------------------------------------------------ memory */
  function memoryDocs() {
    return state.data?.memory?.docs || [];
  }

  function openMemoryDoc(id) {
    const doc = memoryDocs().find((d) => d.id === id);
    if (!doc) return;
    state.tab = "memory";
    setTab("memory");
    selectMemoryDoc(id);
  }

  async function selectMemoryDoc(id) {
    if (state.docDirty && state.docId && state.docId !== id) {
      const ok = window.piPWA && window.piPWA.confirm
        ? await window.piPWA.confirm("Discard changes?", "The current memory document has unsaved changes.")
        : window.confirm("Discard unsaved changes?");
      if (!ok) return;
      state.docDirty = false;
    }
    state.docId = id;
    state.loadingDoc = true;
    renderContent();
    try {
      const doc = await apiFetch(`memory/${encodeURIComponent(id)}`);
      state.docContent = doc.content || "";
      state.docDirty = false;
      state.docCache[id] = doc.content || "";
      state.loadingDoc = false;
      saveSnapshot();
      renderContent();
    } catch (err) {
      if (Object.prototype.hasOwnProperty.call(state.docCache, id)) {
        state.docContent = state.docCache[id];
        state.docDirty = false;
        state.loadingDoc = false;
        renderContent();
        window.piPWA?.toast?.("Memory", "Loaded cached copy (server unreachable).", "warn");
      } else {
        state.loadingDoc = false;
        state.docContent = "";
        renderContent();
        window.piPWA?.toast?.("Memory", String(err.message || err), "error");
      }
    }
  }

  function renderMemory(host) {
    const docs = memoryDocs();
    const layout = el("div", { class: "studio-memory-layout" });
    const side = el("div", { class: "studio-memory-side" });
    const bar = el("div", { class: "studio-memory-filters" });
    const search = el("input", {
      class: "studio-input", type: "search", placeholder: "Search memory files…",
      value: state.memoryFilter, "aria-label": "Search memory files",
    });
    search.addEventListener("input", () => { state.memoryFilter = search.value; renderMemoryList(); });
    const kindSel = el("select", { class: "studio-select", "aria-label": "Memory document kind" }, [
      el("option", { value: "all", textContent: "All docs" }),
      el("option", { value: "shared", textContent: "Shared" }),
      el("option", { value: "profile", textContent: "Agent profiles" }),
      el("option", { value: "log", textContent: "Activity logs" }),
      el("option", { value: "brief", textContent: "Product briefs" }),
      el("option", { value: "changelog", textContent: "Changelogs" }),
    ]);
    kindSel.value = state.memoryKind;
    kindSel.addEventListener("change", () => { state.memoryKind = kindSel.value; renderMemoryList(); });
    bar.append(search, kindSel);
    els.memoryList = el("div", { class: "studio-memory-list" });
    side.append(bar, els.memoryList);
    layout.append(side, renderMemoryEditor(docs));
    host.append(layout);
    renderMemoryList();
  }

  function renderMemoryList() {
    if (!els.memoryList) return;
    const docs = memoryDocs();
    const q = state.memoryFilter.trim().toLowerCase();
    const filtered = docs.filter((d) => {
      if (state.memoryKind !== "all" && d.kind !== state.memoryKind) return false;
      if (!q) return true;
      return [d.title, d.id, d.path, d.owner, d.kind].join(" ").toLowerCase().includes(q);
    });
    clear(els.memoryList);
    els.memoryList.append(el("div", { class: "studio-list-count", textContent: `${filtered.length} of ${docs.length} documents` }));
    if (!filtered.length) {
      els.memoryList.append(el("p", { class: "studio-empty", textContent: "No documents match this filter." }));
      return;
    }
    let lastKind = "";
    for (const doc of filtered) {
      if (doc.kind !== lastKind) {
        lastKind = doc.kind;
        els.memoryList.append(el("div", { class: "studio-section-label", textContent: doc.kind }));
      }
      const btn = el("button", {
        class: `studio-memory-item${doc.id === state.docId ? " active" : ""}`,
        type: "button",
      }, [
        el("span", { class: "studio-memory-title", textContent: doc.title }),
        el("span", { class: "studio-small studio-muted", textContent: doc.path }),
      ]);
      btn.addEventListener("click", () => selectMemoryDoc(doc.id));
      els.memoryList.append(btn);
    }
  }

  function renderMemoryEditor(docs) {
    const pane = el("div", { class: "studio-memory-editor-pane" });
    if (!state.docId) {
      pane.append(el("div", { class: "studio-empty" }, [
        el("p", { textContent: "Select a memory document from the list." }),
        el("p", { class: "studio-small studio-muted", textContent: "Profiles, activity logs, shared AGENTS.md, briefs and changelogs are editable with confirmation." }),
      ]));
      return pane;
    }
    const doc = docs.find((d) => d.id === state.docId);
    const title = doc ? doc.title : state.docId;
    const head = el("div", { class: "studio-memory-head" }, [
      el("div", {}, [
        el("h3", { textContent: title }),
        doc ? el("code", { class: "studio-ref", textContent: doc.path }) : null,
      ]),
      doc ? el("span", { class: "studio-small studio-muted", textContent: `updated ${fmtDate(doc.updatedAt)}` }) : null,
    ]);
    pane.append(head);
    if (state.loadingDoc) {
      pane.append(el("p", { class: "studio-loading", textContent: "Loading document…" }));
      return pane;
    }
    const editor = el("textarea", {
      class: "studio-memory-textarea", id: "studio-memory-editor",
      spellcheck: "false", "aria-label": `Edit ${title}`,
    });
    editor.value = state.docContent || "";
    editor.addEventListener("input", () => {
      state.docContent = editor.value;
      if (!state.docDirty) {
        state.docDirty = true;
        if (els.memorySave) els.memorySave.disabled = state.offline;
        if (els.memoryStatus) els.memoryStatus.textContent = "Unsaved changes";
      }
      autosizeEditor(editor);
    });
    els.memoryStatus = el("span", { class: "studio-small studio-muted", id: "studio-memory-status", textContent: state.docDirty ? "Unsaved changes" : "Saved" });
    els.memorySave = el("button", {
      class: "btn primary", type: "button", id: "studio-memory-save",
      textContent: "Save changes",
      disabled: !state.docDirty || state.offline,
      onclick: () => saveMemoryDocument(),
    });
    const reload = el("button", {
      class: "btn", type: "button", textContent: "Reload",
      onclick: () => {
        if (state.docDirty) {
          const ok = window.confirm("Discard unsaved changes and reload?");
          if (!ok) return;
        }
        state.docDirty = false;
        selectMemoryDoc(state.docId);
      },
    });
    const actions = el("div", { class: "studio-memory-actions" }, [
      els.memorySave, reload, els.memoryStatus,
      el("span", { class: "studio-memory-path", textContent: doc?.path || "" }),
    ]);
    pane.append(editor);
    if (doc?.kind === "log") {
      const noteInput = el("input", {
        class: "studio-input", type: "text",
        placeholder: "Quick append: dated activity-log entry…",
        "aria-label": "Append activity log entry",
      });
      const addBtn = el("button", {
        class: "btn", type: "button", textContent: "Append note",
        onclick: () => {
          const text = noteInput.value.trim();
          if (!text) return;
          const now = new Date();
          const pad = (n) => String(n).padStart(2, "0");
          const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
          const entry = `\n\n### [${today}] Session note\n- ${text}\n`;
          state.docContent = `${state.docContent.replace(/\s+$/, "")}${entry}`;
          state.docDirty = true;
          noteInput.value = "";
          editor.value = state.docContent;
          if (els.memorySave) els.memorySave.disabled = state.offline;
          if (els.memoryStatus) els.memoryStatus.textContent = "Unsaved changes";
          autosizeEditor(editor);
        },
      });
      pane.append(el("div", { class: "studio-log-append" }, [noteInput, addBtn]));
      pane.append(el("p", { class: "studio-small studio-muted", textContent: "Append adds a dated entry to the editor; press Save changes to write it to disk." }));
    }
    pane.append(actions);
    if (state.offline) pane.append(el("p", { class: "studio-small studio-warn-text", textContent: "Offline snapshot: editing is read-only until the bridge server reconnects." }));
    return pane;
  }

  function autosizeEditor(editor) {
    editor.style.height = "auto";
    editor.style.height = Math.max(260, Math.min(editor.scrollHeight + 4, 620)) + "px";
  }

  async function saveMemoryDocument() {
    if (!state.docId || state.offline) return;
    const doc = memoryDocs().find((d) => d.id === state.docId);
    const label = doc?.title || state.docId;
    const ok = window.piPWA && window.piPWA.confirm
      ? await window.piPWA.confirm("Save memory document?", `Write changes to ${label}?`)
      : window.confirm(`Write changes to ${label}?`);
    if (!ok) return;
    try {
      if (els.memorySave) els.memorySave.disabled = true;
      const saved = await apiFetch(`memory/${encodeURIComponent(state.docId)}`, {
        method: "PUT",
        body: JSON.stringify({ content: state.docContent }),
      });
      state.docDirty = false;
      state.docCache[state.docId] = state.docContent;
      const target = memoryDocs().find((d) => d.id === state.docId);
      if (target) {
        target.updatedAt = saved.updatedAt || new Date().toISOString();
        target.size = saved.size || target.size;
      }
      saveSnapshot();
      window.piPWA?.toast?.("Memory saved", `${label} updated.`, "success", 3500);
      renderContent();
    } catch (err) {
      if (els.memorySave) els.memorySave.disabled = false;
      window.piPWA?.toast?.("Save failed", String(err.message || err), "error");
    }
  }

  /* ------------------------------------------------------------------ tracker */
  async function runTracker(action) {
    if (state.offline) return;
    if (action === "build") {
      const ok = window.piPWA && window.piPWA.confirm
        ? await window.piPWA.confirm("Rebuild tracker?", "Regenerate tracker/index.json, TRACEABILITY.md and the dashboard snapshot from tracker/runs and tracker/projects.")
        : window.confirm("Rebuild tracker files?");
      if (!ok) return;
    }
    try {
      els.checkBtn.disabled = true;
      els.buildBtn.disabled = true;
      const result = await apiFetch(`tracker/${action}`, { method: "POST", body: "{}" });
      const out = (result.stdout || result.stderr || "").trim();
      window.piPWA?.toast?.(
        `Tracker ${action}`,
        out ? out.split("\n").slice(-4).join("\n") : result.ok ? "OK" : "Failed",
        result.ok ? "success" : "error",
        6000
      );
      await refresh();
    } catch (err) {
      window.piPWA?.toast?.("Tracker", String(err.message || err), "error");
    } finally {
      renderHeaderStatus();
    }
  }

  /* ------------------------------------------------------------------ active agent */
  function onStudioAgent(msg) {
    state.activeAgent = msg && msg.agent ? msg.agent : null;
    if (state.activeAgent) state.selectedAgent = state.activeAgent.ref;
    if (state.mounted && state.shown && state.data) {
      if (state.tab === "agents") {
        renderAgentList();
        if (state.activeAgent) loadAgentDetail(state.activeAgent.ref);
      }
    }
  }

  function renderActiveAgentPill(agent) {
    const pill = document.getElementById("active-agent-pill");
    if (!pill) return;
    if (!agent) {
      pill.classList.add("hidden");
      pill.textContent = "";
      return;
    }
    pill.classList.remove("hidden");
    pill.textContent = `${agent.emoji || "🤖"} ${agent.name || agent.ref}`;
    pill.title = `Active studio agent: ${agent.name || agent.ref}${agent.role ? " — " + agent.role : ""}`;
  }

  /* ------------------------------------------------------------------ public */
  function show() {
    mount();
    state.shown = true;
    if (!state.data) {
      if (!loadSnapshot()) {
        renderAll();
      } else {
        normalizeSelection();
        renderAll();
      }
    } else {
      renderAll();
    }
    if (api() && api().state === "open") refresh();
    D.log("studio", "studio view shown");
  }

  function hide() {
    state.shown = false;
  }

  function init() {
    if (!api()) return;
    api().on("state", (s) => {
      if (s === "open") {
        if (state.shown) refresh();
      }
    });
    api().on("kind:hello", (m) => {
      const payload = m.payload || {};
      if (payload.studioAvailable === false) {
        state.error = `Studio root not found (${payload.studioRoot || "PI_AGENTS_ROOT"}).`;
        if (state.shown) renderAll();
        return;
      }
      if (state.shown) refresh();
    });
    api().on("kind:studio_agent", (m) => {
      onStudioAgent(m);
      renderActiveAgentPill(state.activeAgent);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.Studio = { show, hide, refresh, getState: () => state, saveSnapshot };
})();
