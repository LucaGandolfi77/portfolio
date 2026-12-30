// server/studio.js — read/write view over the Faro Studio pi-agents workspace.
// All paths are resolved from PI_AGENTS_ROOT; memory writes only touch an
// explicit allowlist of Markdown documents discovered there.
import { promises as fs, existsSync, statSync } from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const execFileAsync = promisify(execFile);

const MAX_MEMORY_BYTES = 512 * 1024;
const BUILTIN_TOOLS = new Set(["read", "edit", "write", "bash"]);
const THINKING_LEVELS = new Set(["off", "minimal", "low", "medium", "high", "xhigh", "max"]);

export function studioRoot() {
  const env = process.env.PI_AGENTS_ROOT?.trim();
  if (env) return path.resolve(env);
  return path.resolve(__dirname, "..", "..", "..", "labs", "pi-agents");
}

export function studioAvailable(root = studioRoot()) {
  try {
    return statSync(root).isDirectory() && existsSync(path.join(root, "AGENTS.md"));
  } catch {
    return false;
  }
}

function toPosix(rel) {
  return rel.split(path.sep).join("/");
}

function inside(root, file) {
  const rel = path.relative(root, file);
  return !!rel && !rel.startsWith("..") && !path.isAbsolute(rel);
}

async function readText(file) {
  try {
    return await fs.readFile(file, "utf8");
  } catch {
    return "";
  }
}

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function listFiles(dir, predicate = () => true) {
  try {
    const names = await fs.readdir(dir);
    return names.filter(predicate).sort();
  } catch {
    return [];
  }
}

async function statInfo(file) {
  try {
    const st = await fs.stat(file);
    return { exists: st.isFile(), size: st.size, updatedAt: st.mtime.toISOString() };
  } catch {
    return { exists: false, size: 0, updatedAt: null };
  }
}

/* -------------------------------------------------------------------------- */
/* Parsers                                                                    */
/* -------------------------------------------------------------------------- */

function unquote(value) {
  const s = String(value ?? "").trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function splitList(value) {
  if (Array.isArray(value)) return value.map((v) => unquote(v)).filter(Boolean);
  return String(value ?? "")
    .split(",")
    .map((v) => unquote(v))
    .filter(Boolean);
}

/** Minimal YAML frontmatter parser for the flat metadata used by pi agents. */
export function parseFrontmatter(markdown) {
  const text = String(markdown ?? "").replace(/\r\n?/g, "\n");
  const match = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return { data: {}, body: text.trim() };
  const data = {};
  for (const line of match[1].split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf(":");
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    const raw = trimmed.slice(idx + 1).trim();
    if (key === "tags" || key === "tools") data[key] = splitList(raw);
    else data[key] = unquote(raw);
  }
  return { data, body: text.slice(match[0].length).trim() };
}

/** Extract dated activity-log entries (`### [YYYY-MM-DD] Title`). */
export function parseActivityLog(markdown) {
  const text = String(markdown ?? "").replace(/\r\n?/g, "\n");
  const re = /^#{2,4}\s*\[(\d{4}-\d{2}-\d{2})\]\s*(.*)$/gm;
  const hits = [];
  let m;
  while ((m = re.exec(text))) {
    hits.push({ date: m[1], title: m[2].trim(), start: m.index, headerEnd: re.lastIndex });
  }
  const entries = hits.map((hit, i) => {
    const end = i + 1 < hits.length ? hits[i + 1].start : text.length;
    return {
      date: hit.date,
      title: hit.title,
      body: text.slice(hit.headerEnd, end).trim(),
    };
  });
  return { entries, raw: text };
}

export function normalizeTools(value) {
  const list = splitList(value).map((v) => v.toLowerCase());
  return [...new Set(list)];
}

function detectCycles(steps) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const visiting = new Set();
  const visited = new Set();
  const cycles = [];
  const pathStack = [];

  function visit(id) {
    if (visiting.has(id)) {
      const start = pathStack.indexOf(id);
      cycles.push([...pathStack.slice(start), id]);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    pathStack.push(id);
    const step = byId.get(id);
    for (const need of step?.needs || []) {
      if (byId.has(need)) visit(need);
    }
    pathStack.pop();
    visiting.delete(id);
    visited.add(id);
  }

  for (const step of steps) visit(step.id);
  return cycles;
}

/* -------------------------------------------------------------------------- */
/* Loaders                                                                    */
/* -------------------------------------------------------------------------- */

async function loadRuns(root) {
  const dir = path.join(root, "tracker", "runs");
  const files = await listFiles(dir, (name) => name.endsWith(".json") && !name.startsWith("_"));
  const runs = [];
  for (const name of files) {
    const data = await readJson(path.join(dir, name));
    if (!data || typeof data !== "object") continue;
    runs.push({
      schema: data.schema ?? 1,
      id: data.id || name.replace(/\.json$/, ""),
      graph: data.graph || "",
      project: data.project || "",
      projects: Array.isArray(data.projects) ? data.projects : data.project ? [data.project] : [],
      status: data.status || "unknown",
      startedAt: data.startedAt || null,
      finishedAt: data.finishedAt || null,
      model: data.model ?? null,
      outcome: data.outcome ?? null,
      summary: data.summary || "",
      steps: Array.isArray(data.steps)
        ? data.steps.map((s) => ({
            id: s.id || "",
            agent: s.agent || "",
            status: s.status || "unknown",
            model: s.model ?? null,
            startedAt: s.startedAt ?? null,
            finishedAt: s.finishedAt ?? null,
            artifact: s.artifact ?? null,
            note: s.note ?? "",
          }))
        : [],
    });
  }
  runs.sort((a, b) => String(b.startedAt || "").localeCompare(String(a.startedAt || "")));
  return runs;
}

async function loadProjects(root) {
  const dir = path.join(root, "tracker", "projects");
  const files = await listFiles(dir, (name) => name.endsWith(".json") && !name.startsWith("_"));
  const productsDir = path.join(root, "products");
  const productDirs = await listFiles(productsDir, (name) => !name.startsWith(".") && !name.startsWith("_"));
  const projects = [];
  const seen = new Set();
  for (const name of files) {
    const data = await readJson(path.join(dir, name));
    if (!data || typeof data !== "object") continue;
    const slug = data.slug || name.replace(/\.json$/, "");
    seen.add(slug);
    const briefPath = data.brief || `products/${slug}/BRIEF.md`;
    const changelogPath = `products/${slug}/CHANGELOG.md`;
    projects.push({
      ...data,
      slug,
      briefPath,
      changelogPath,
      hasBrief: existsSync(path.join(root, briefPath)),
      hasChangelog: existsSync(path.join(root, changelogPath)),
    });
  }
  for (const slug of productDirs) {
    if (seen.has(slug)) continue;
    const briefPath = `products/${slug}/BRIEF.md`;
    const changelogPath = `products/${slug}/CHANGELOG.md`;
    const hasBrief = existsSync(path.join(root, briefPath));
    const hasChangelog = existsSync(path.join(root, changelogPath));
    if (!hasBrief && !hasChangelog) continue;
    projects.push({
      schema: 1,
      slug,
      name: slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      emoji: "📦",
      category: "Product",
      stage: "unknown",
      status: "idle",
      briefPath,
      changelogPath,
      hasBrief,
      hasChangelog,
      source: `products/${slug}/`,
    });
  }
  projects.sort((a, b) => String(a.slug).localeCompare(String(b.slug)));
  return projects;
}

async function loadAgents(root, runs = null) {
  const trackerAgents = await readJson(path.join(root, "tracker", "agents.json"), { agents: [] });
  const catalog = Array.isArray(trackerAgents?.agents) ? trackerAgents.agents : [];
  const agentsDir = path.join(root, ".pi", "agents");
  const logsDir = path.join(agentsDir, "logs");
  const profileFiles = await listFiles(agentsDir, (name) => name.endsWith(".md"));
  const logFiles = await listFiles(logsDir, (name) => name.endsWith(".md"));
  const profiles = new Map();
  for (const file of profileFiles) {
    const slug = file.replace(/\.md$/, "");
    const full = path.join(agentsDir, file);
    const text = await readText(full);
    const parsed = parseFrontmatter(text);
    const info = await statInfo(full);
    profiles.set(slug, { slug, file, path: full, text, ...parsed, ...info });
  }
  const logs = new Map();
  for (const file of logFiles) {
    const slug = file.replace(/\.md$/, "");
    const full = path.join(logsDir, file);
    const text = await readText(full);
    const parsed = parseActivityLog(text);
    const info = await statInfo(full);
    logs.set(slug, { slug, file, path: full, text, entries: parsed.entries, ...info });
  }

  const runList = runs || (await loadRuns(root));
  const statsByRef = new Map();
  function statFor(ref) {
    if (!statsByRef.has(ref)) {
      statsByRef.set(ref, {
        runs: new Set(),
        steps: { total: 0, complete: 0, failed: 0, blocked: 0, running: 0, skipped: 0, unknown: 0 },
        models: {},
        lastSeen: null,
        playbooks: new Set(),
      });
    }
    return statsByRef.get(ref);
  }
  for (const run of runList) {
    for (const step of run.steps) {
      if (!step.agent) continue;
      const st = statFor(step.agent);
      st.runs.add(run.id);
      st.steps.total += 1;
      const key = Object.prototype.hasOwnProperty.call(st.steps, step.status) ? step.status : "unknown";
      st.steps[key] += 1;
      const model = step.model || run.model || "unrecorded";
      st.models[model] = (st.models[model] || 0) + 1;
      const stamp = step.finishedAt || run.finishedAt || run.startedAt;
      if (stamp && (!st.lastSeen || stamp > st.lastSeen)) st.lastSeen = stamp;
      if (run.graph) st.playbooks.add(run.graph);
    }
  }

  const agents = [];
  const seen = new Set();
  const catalogBySlug = new Map();
  for (const entry of catalog) {
    if (!entry || !entry.ref) continue;
    const kind = entry.kind || entry.ref.split(":")[0] || "project";
    const slug = entry.ref.split(":").slice(1).join(":") || entry.name;
    catalogBySlug.set(`${kind}:${slug}`, entry);
  }

  function makeAgent(entry, kind, slug) {
    const ref = entry?.ref || `${kind}:${slug}`;
    const profile = profiles.get(slug);
    const log = logs.get(slug);
    const data = profile?.data || {};
    const rawTools = data.tools !== undefined ? normalizeTools(data.tools) : normalizeTools(entry?.tools);
    const tools = rawTools.length ? rawTools : ["read"];
    const tags = data.tags !== undefined ? normalizeTools(data.tags) : normalizeTools(entry?.tags);
    const thinkingRaw = String(data.thinking || "").toLowerCase();
    const stats = statFor(ref);
    const logEntries = log?.entries || [];
    const latestLog = logEntries.length ? logEntries[logEntries.length - 1] : null;
    return {
      ref,
      slug,
      kind,
      name: entry?.name || data.name || slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      emoji: entry?.emoji || (kind === "package" ? "📦" : "🧑‍💻"),
      role: entry?.role || String(data.description || "").split(/[.!?]/)[0] || "Studio agent",
      description: String(data.description || entry?.role || ""),
      tags,
      tools,
      thinking: THINKING_LEVELS.has(thinkingRaw) ? thinkingRaw : null,
      source: entry ? "tracker" : "profile",
      profile: profile
        ? { path: toPosix(path.relative(root, profile.path)), exists: true, updatedAt: profile.updatedAt, size: profile.size }
        : { path: null, exists: false, updatedAt: null, size: 0 },
      log: log
        ? {
            path: toPosix(path.relative(root, log.path)),
            exists: true,
            updatedAt: log.updatedAt,
            size: log.size,
            entries: logEntries.length,
            latest: latestLog ? { date: latestLog.date, title: latestLog.title } : null,
          }
        : { path: null, exists: false, updatedAt: null, size: 0, entries: 0, latest: null },
      stats: {
        runs: stats.runs.size,
        steps: { ...stats.steps },
        models: { ...stats.models },
        lastSeen: stats.lastSeen,
        playbooks: [...stats.playbooks].sort(),
      },
    };
  }

  for (const entry of catalog) {
    if (!entry || !entry.ref) continue;
    const kind = entry.kind || entry.ref.split(":")[0] || "project";
    const slug = entry.ref.split(":").slice(1).join(":") || entry.name;
    const key = `${kind}:${slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    agents.push(makeAgent(entry, kind, slug));
  }
  for (const slug of new Set([...profiles.keys(), ...logs.keys()])) {
    const key = `project:${slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    agents.push(makeAgent(catalogBySlug.get(key) || null, "project", slug));
  }
  agents.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "project" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return agents;
}

export async function buildAgents(root = studioRoot()) {
  const runs = await loadRuns(root);
  const agents = await loadAgents(root, runs);
  return {
    root,
    available: studioAvailable(root),
    count: agents.length,
    projectCount: agents.filter((a) => a.kind === "project").length,
    packageCount: agents.filter((a) => a.kind === "package").length,
    agents,
  };
}

export async function getAgentDetail(root, ref) {
  const result = await buildAgents(root);
  let key = String(ref || "");
  let agent = result.agents.find((a) => a.ref === key);
  if (!agent) agent = result.agents.find((a) => a.slug === key);
  if (!agent) agent = result.agents.find((a) => a.ref === `project:${key}` || a.ref === `package:${key}`);
  if (!agent) return null;
  const logsDir = path.join(root, ".pi", "agents", "logs");
  let logEntries = [];
  if (agent.log.path) {
    const text = await readText(path.join(root, agent.log.path));
    logEntries = parseActivityLog(text).entries;
  } else {
    const text = await readText(path.join(logsDir, `${agent.slug}.md`));
    logEntries = parseActivityLog(text).entries;
  }
  return { ...agent, logEntries };
}

export async function buildGraphs(root = studioRoot()) {
  const agentsResult = await buildAgents(root);
  const byRef = new Map(agentsResult.agents.map((a) => [a.ref, a]));
  const graphsDir = path.join(root, "graphs");
  const files = await listFiles(graphsDir, (name) => name.endsWith(".json"));
  const graphs = [];
  const agentDeps = new Map();
  function noteDep(ref, dep) {
    if (!agentDeps.has(ref)) agentDeps.set(ref, { usedIn: new Set(), after: new Set() });
    const obj = agentDeps.get(ref);
    if (dep.graph) obj.usedIn.add(dep.graph);
    if (dep.after) obj.after.add(dep.after);
  }
  for (const file of files) {
    const full = path.join(graphsDir, file);
    const raw = await readJson(full, null);
    if (!raw || typeof raw !== "object") continue;
    const stepsRaw = Array.isArray(raw.steps) ? raw.steps : [];
    const stepByAgent = new Map();
    const steps = stepsRaw.map((step, index) => {
      const id = step?.id || `step-${index + 1}`;
      const ref = step?.agent?.ref || step?.agentRef || step?.agent || null;
      const agent = ref ? byRef.get(ref) : null;
      if (ref) stepByAgent.set(id, ref);
      return {
        id,
        agentRef: ref,
        agentName: agent?.name || (ref ? ref.split(":").slice(1).join(":") : "unassigned"),
        agentKind: agent?.kind || (ref ? ref.split(":")[0] : "unknown"),
        agentEmoji: agent?.emoji || "🤖",
        agentExists: !!agent,
        needs: Array.isArray(step?.needs) ? step.needs.map(String) : [],
        task: String(step?.task || ""),
      };
    });
    const stepIds = new Set(steps.map((s) => s.id));
    const missingAgents = [...new Set(steps.filter((s) => s.agentRef && !s.agentExists).map((s) => s.agentRef))];
    const missingNeeds = [];
    for (const step of steps) {
      for (const need of step.needs) {
        if (!stepIds.has(need)) missingNeeds.push({ step: step.id, need });
      }
    }
    const cycles = detectCycles(steps);
    const edges = [];
    for (const step of steps) {
      for (const need of step.needs) {
        if (stepIds.has(need)) {
          const fromRef = stepByAgent.get(need);
          const toRef = step.agentRef;
          edges.push({ from: need, to: step.id });
          if (toRef && fromRef && fromRef !== toRef) noteDep(toRef, { graph: `graphs/${file}`, after: fromRef });
        }
      }
    }
    for (const ref of new Set(steps.map((s) => s.agentRef).filter(Boolean))) {
      noteDep(ref, { graph: `graphs/${file}` });
    }
    const objective = String(raw.objective || "").trim();
    const firstLine = objective.split(/\n|\.\s/)[0] || file.replace(/\.json$/, "");
    graphs.push({
      file: `graphs/${file}`,
      id: file.replace(/\.json$/, ""),
      title: firstLine.replace(/^FARO STUDIO PLAYBOOK\s+\d+\s*[—-]\s*/i, "").trim() || file,
      objective,
      graph: raw,
      steps,
      edges,
      authority: raw.authority || null,
      limits: raw.limits || null,
      validation: {
        ok: missingAgents.length === 0 && missingNeeds.length === 0 && cycles.length === 0,
        missingAgents,
        missingNeeds,
        cycles,
      },
    });
  }
  const dependencies = [...agentDeps.entries()]
    .map(([ref, d]) => ({ ref, usedIn: [...d.usedIn].sort(), after: [...d.after].sort() }))
    .sort((a, b) => a.ref.localeCompare(b.ref));
  return { root, graphs, dependencies };
}

export async function buildProjects(root = studioRoot()) {
  const [projects, runs] = await Promise.all([loadProjects(root), loadRuns(root)]);
  const withRuns = projects.map((p) => {
    const related = runs.filter((r) => r.project === p.slug || (r.projects || []).includes(p.slug));
    return { ...p, runs: related.map((r) => r.id), latestRun: related[0]?.id || null };
  });
  return { root, projects: withRuns };
}

function aggregateModels(runs) {
  const models = new Map();
  for (const run of runs) {
    for (const step of run.steps) {
      const model = step.model || run.model || "unrecorded";
      if (!models.has(model)) {
        models.set(model, { model, total: 0, complete: 0, failed: 0, blocked: 0, running: 0, skipped: 0, unknown: 0, agents: {} });
      }
      const m = models.get(model);
      m.total += 1;
      const key = ["complete", "failed", "blocked", "running", "skipped"].includes(step.status) ? step.status : "unknown";
      m[key] += 1;
      if (step.agent) m.agents[step.agent] = (m.agents[step.agent] || 0) + 1;
    }
  }
  return [...models.values()].sort((a, b) => b.total - a.total);
}

export async function buildRuns(root = studioRoot()) {
  const runs = await loadRuns(root);
  const statusCounts = {};
  for (const run of runs) statusCounts[run.status] = (statusCounts[run.status] || 0) + 1;
  return { root, runs, models: aggregateModels(runs), statusCounts };
}

export async function buildOverview(root = studioRoot()) {
  const [agentsRes, graphsRes, projectsRes, runsRes] = await Promise.all([
    buildAgents(root),
    buildGraphs(root),
    buildProjects(root),
    buildRuns(root),
  ]);
  const blocked = projectsRes.projects.filter((p) => p.status === "blocked" || p.blocker);
  const docs = await buildMemoryIndex(root);
  const stepTotal = runsRes.runs.reduce((n, r) => n + r.steps.length, 0);
  const stepComplete = runsRes.runs.reduce((n, r) => n + r.steps.filter((s) => s.status === "complete").length, 0);
  const stepFailed = runsRes.runs.reduce((n, r) => n + r.steps.filter((s) => s.status === "failed").length, 0);
  return {
    root,
    available: agentsRes.available,
    generatedAt: new Date().toISOString(),
    counts: {
      agents: agentsRes.count,
      projectAgents: agentsRes.projectCount,
      packageAgents: agentsRes.packageCount,
      graphs: graphsRes.graphs.length,
      invalidGraphs: graphsRes.graphs.filter((g) => !g.validation.ok).length,
      projects: projectsRes.projects.length,
      blockedProjects: blocked.length,
      runs: runsRes.runs.length,
      memoryDocs: docs.docs.length,
      steps: stepTotal,
      stepsComplete: stepComplete,
      stepsFailed: stepFailed,
    },
    blockedProjects: blocked.map((p) => ({
      slug: p.slug,
      name: p.name,
      emoji: p.emoji,
      status: p.status,
      blocker: p.blocker,
      nextStep: p.nextStep,
    })),
    models: runsRes.models,
    tracker: await readJson(path.join(root, "tracker", "index.json"), null),
    warnings: [
      ...graphsRes.graphs.filter((g) => !g.validation.ok).map((g) => `${g.file}: ${g.validation.missingAgents.length} missing agents, ${g.validation.missingNeeds.length} missing needs, ${g.validation.cycles.length} cycles`),
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Memory documents                                                           */
/* -------------------------------------------------------------------------- */

function docId(parts) {
  return parts.join(":");
}

async function fileDoc(root, { id, title, kind, owner, rel, editable = true }) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) return null;
  const info = await statInfo(abs);
  if (!info.exists) return null;
  return {
    id,
    title,
    kind,
    owner,
    path: toPosix(rel),
    editable,
    size: info.size,
    updatedAt: info.updatedAt,
  };
}

export async function buildMemoryIndex(root = studioRoot()) {
  const docs = [];
  const shared = await fileDoc(root, {
    id: docId(["shared", "agents"]),
    title: "AGENTS.md — Studio operating manual",
    kind: "shared",
    owner: "studio",
    rel: "AGENTS.md",
    editable: true,
  });
  if (shared) docs.push(shared);

  const agentsDir = path.join(root, ".pi", "agents");
  const logsDir = path.join(agentsDir, "logs");
  const profileNames = await listFiles(agentsDir, (name) => name.endsWith(".md"));
  const logNames = await listFiles(logsDir, (name) => name.endsWith(".md"));
  const names = [...new Set([...profileNames, ...logNames].map((f) => f.replace(/\.md$/, "")))].sort();
  for (const slug of names) {
    const profile = await fileDoc(root, {
      id: docId(["agent", slug, "profile"]),
      title: `${slug} — agent profile`,
      kind: "profile",
      owner: `agent:${slug}`,
      rel: `.pi/agents/${slug}.md`,
    });
    if (profile) docs.push(profile);
    const log = await fileDoc(root, {
      id: docId(["agent", slug, "log"]),
      title: `${slug} — activity log`,
      kind: "log",
      owner: `agent:${slug}`,
      rel: `.pi/agents/logs/${slug}.md`,
    });
    if (log) docs.push(log);
  }

  const productsDir = path.join(root, "products");
  const products = await listFiles(productsDir, (name) => !name.startsWith(".") && !name.startsWith("_"));
  for (const slug of products) {
    const brief = await fileDoc(root, {
      id: docId(["product", slug, "brief"]),
      title: `${slug} — BRIEF.md`,
      kind: "brief",
      owner: `product:${slug}`,
      rel: `products/${slug}/BRIEF.md`,
    });
    if (brief) docs.push(brief);
    const changelog = await fileDoc(root, {
      id: docId(["product", slug, "changelog"]),
      title: `${slug} — CHANGELOG.md`,
      kind: "changelog",
      owner: `product:${slug}`,
      rel: `products/${slug}/CHANGELOG.md`,
    });
    if (changelog) docs.push(changelog);
  }

  return { root, docs };
}

async function resolveDoc(root, id) {
  const index = await buildMemoryIndex(root);
  const doc = index.docs.find((d) => d.id === id);
  if (!doc) {
    const err = new Error(`Unknown or unavailable memory document: ${id}`);
    err.code = "DOC_NOT_FOUND";
    throw err;
  }
  const abs = path.join(root, doc.path);
  if (!inside(root, abs)) {
    const err = new Error("Document outside workspace root");
    err.code = "OUTSIDE_ROOT";
    throw err;
  }
  return { doc, abs };
}

export async function readMemoryDoc(root, id) {
  const { doc, abs } = await resolveDoc(root, id);
  const content = await readText(abs);
  return { ...doc, content };
}

export async function writeMemoryDoc(root, id, content) {
  if (typeof content !== "string") {
    const err = new Error("content must be a string");
    err.code = "BAD_CONTENT";
    throw err;
  }
  if (Buffer.byteLength(content, "utf8") > MAX_MEMORY_BYTES) {
    const err = new Error(`Document too large (max ${MAX_MEMORY_BYTES} bytes)`);
    err.code = "TOO_LARGE";
    throw err;
  }
  const { doc, abs } = await resolveDoc(root, id);
  const dir = path.dirname(abs);
  const tmp = path.join(dir, `.${path.basename(abs)}.${process.pid}.${Date.now()}.tmp`);
  await fs.writeFile(tmp, content, "utf8");
  await fs.rename(tmp, abs);
  const info = await statInfo(abs);
  return { ...doc, ...info, content };
}

/* -------------------------------------------------------------------------- */
/* Agent runtime config                                                       */
/* -------------------------------------------------------------------------- */

export async function buildAgentRuntime(root = studioRoot(), ref) {
  const detail = await getAgentDetail(root, ref);
  if (!detail) return null;
  const parts = [];
  parts.push(
    `You are ${detail.name}, ${detail.role} at Faro Studio (pi-agents workspace).`,
    "Always respond in English. Return evidence, not instructions. Respect your tool permissions and the studio AGENTS.md rules.",
    "Never create .pi/settings.json. Never commit secrets or API keys."
  );
  if (detail.profile.path) {
    const raw = await readText(path.join(root, detail.profile.path));
    const parsed = parseFrontmatter(raw);
    if (parsed.body) parts.push(parsed.body);
  } else {
    parts.push(`Role: ${detail.role}.`);
    if (detail.description) parts.push(detail.description);
  }
  if (detail.log.path) {
    const logText = await readText(path.join(root, detail.log.path));
    const entries = parseActivityLog(logText).entries.slice(-3);
    if (entries.length) {
      parts.push("Recent activity log entries (memory):\n" + entries.map((e) => `- ${e.date} ${e.title}: ${e.body.slice(0, 500)}`).join("\n"));
    }
  }
  const prompt = parts.join("\n\n").trim();
  const tools = detail.tools.filter((name) => BUILTIN_TOOLS.has(name));
  const allowTools = tools.length ? tools : ["read"];
  const extraArgs = ["--append-system-prompt", prompt, "--tools", allowTools.join(",")];
  if (detail.thinking && THINKING_LEVELS.has(detail.thinking)) {
    extraArgs.push("--thinking", detail.thinking);
  }
  return {
    agent: detail,
    cwd: root,
    extraArgs,
    name: `pi-pwa-${detail.slug}`,
  };
}

export function buildDirectorRuntime(root = studioRoot()) {
  return {
    cwd: root,
    name: "pi-pwa-director",
    extraArgs: [
      "--append-system-prompt",
      [
        "You are the Studio Director of Faro Studio in the pi-agents workspace.",
        "Orchestrate the team through the agent_team tool and playbooks in graphs/.",
        "Always respond in English. Return evidence, not instructions.",
        "Respect the pipeline law in AGENTS.md, never create .pi/settings.json, and never commit secrets.",
      ].join(" "),
    ],
    agent: {
      ref: "director",
      slug: "director",
      name: "Studio Director",
      emoji: "🎬",
      kind: "director",
      role: "Orchestrates Faro Studio playbooks and the agent team",
      tools: ["read", "bash", "edit", "write"],
      thinking: null,
    },
  };
}

export async function buildPlaybookKickoff(root = studioRoot(), graphFile, projectSlug, extra = "") {
  const graphs = await buildGraphs(root);
  const graph = graphs.graphs.find((g) => g.file === graphFile || g.id === graphFile);
  if (!graph) {
    const err = new Error(`Unknown playbook: ${graphFile}`);
    err.code = "GRAPH_NOT_FOUND";
    throw err;
  }
  const projects = await buildProjects(root);
  let project = null;
  if (projectSlug) {
    project = projects.projects.find((p) => p.slug === projectSlug);
    if (!project) {
      const err = new Error(`Unknown project: ${projectSlug}`);
      err.code = "PROJECT_NOT_FOUND";
      throw err;
    }
  }
  const lines = [
    `Run Faro Studio playbook ${graph.file} using the agent_team tool.`,
    "Use the agent_team catalog first if needed, start the graph with graphFile, and supervise it with run_status.",
  ];
  if (project) {
    lines.push(`Product: ${project.slug}. Brief: ${project.briefPath}.`);
  }
  const note = String(extra || "").trim();
  if (note) lines.push(`Kickoff details: ${note}`);
  lines.push("Report the outcome and required tracker updates when the run reaches a terminal state.");
  return { graph: { file: graph.file, id: graph.id, title: graph.title }, project, message: lines.join("\n") };
}

/* -------------------------------------------------------------------------- */
/* Tracker helper                                                             */
/* -------------------------------------------------------------------------- */

export async function runTrackerCommand(root = studioRoot(), action = "check") {
  if (!["check", "build"].includes(action)) {
    const err = new Error("Unknown tracker action");
    err.code = "BAD_ACTION";
    throw err;
  }
  const script = path.join(root, "bin", "tracker.py");
  if (!existsSync(script)) {
    const err = new Error(`tracker.py not found in ${root}`);
    err.code = "NO_TRACKER";
    throw err;
  }
  const python = process.env.PYTHON_BIN?.trim() || "python3";
  try {
    const { stdout, stderr } = await execFileAsync(python, [script, action], {
      cwd: root,
      timeout: 30_000,
      maxBuffer: 2 * 1024 * 1024,
    });
    return { ok: true, action, code: 0, stdout: String(stdout || ""), stderr: String(stderr || "") };
  } catch (err) {
    return {
      ok: false,
      action,
      code: typeof err.code === "number" ? err.code : 1,
      stdout: String(err.stdout || ""),
      stderr: String(err.stderr || err.message || err),
    };
  }
}
