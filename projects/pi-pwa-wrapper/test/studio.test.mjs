import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  buildAgentRuntime,
  buildAgents,
  buildDirectorRuntime,
  buildGraphs,
  buildMemoryIndex,
  buildOverview,
  buildPlaybookKickoff,
  buildProjects,
  buildRuns,
  getAgentDetail,
  parseActivityLog,
  parseFrontmatter,
  readMemoryDoc,
  runTrackerCommand,
  studioAvailable,
  studioRoot,
  writeMemoryDoc,
} from "../server/studio.js";

function write(root, rel, content) {
  const full = path.join(root, rel);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, content);
}

function makeFixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), "pi-studio-test-"));
  write(root, "AGENTS.md", "# Test studio\n\nOperating manual.\n");
  write(root, ".pi/agents/alice.md", [
    "---",
    "name: alice",
    "description: Product lead for test studio.",
    "tags: product, prd",
    "tools: read, edit",
    "thinking: high",
    "---",
    "You are Alice. Write crisp specs.",
  ].join("\n"));
  write(root, ".pi/agents/bob.md", [
    "---",
    "name: bob",
    "description: Builder agent.",
    "tools: bash",
    "---",
    "You are Bob. Implement carefully.",
  ].join("\n"));
  write(root, ".pi/agents/logs/alice.md", [
    "# Alice log",
    "### [2026-09-08] First entry",
    "- Did a thing",
    "### [2026-09-09] Second entry",
    "- Did more",
  ].join("\n"));
  write(root, "tracker/agents.json", JSON.stringify({
    schema: 1,
    agents: [
      { ref: "project:alice", name: "Alice", kind: "project", emoji: "📐", role: "Product lead", tools: ["read"] },
      { ref: "package:worker", name: "Worker", kind: "package", emoji: "🛠️", role: "Authorized implementer", tools: ["read", "edit", "write", "bash"] },
    ],
  }));
  write(root, "tracker/runs/r1-demo.json", JSON.stringify({
    schema: 1,
    id: "r1-demo",
    graph: "graphs/01-flow.json",
    project: "demo",
    status: "complete",
    startedAt: "2026-09-09T10:00:00Z",
    finishedAt: "2026-09-09T10:10:00Z",
    model: "m1",
    outcome: "GO",
    summary: "Demo run",
    steps: [
      { id: "spec", agent: "project:alice", status: "complete", model: "m1", artifact: "spec.md" },
      { id: "build", agent: "package:worker", status: "failed", model: null, note: "boom" },
    ],
  }));
  write(root, "tracker/runs/_template.json", "{}");
  write(root, "tracker/projects/demo.json", JSON.stringify({
    schema: 1,
    slug: "demo",
    name: "Demo",
    emoji: "🧪",
    stage: "build",
    status: "partial",
    blocker: "Needs build retry",
    nextStep: "Rerun build",
    brief: "products/demo/BRIEF.md",
    updatedAt: "2026-09-09T10:10:00Z",
  }));
  write(root, "graphs/01-flow.json", JSON.stringify({
    objective: "Demo flow: spec then build.",
    authority: { allowFilesystemRead: true, allowShellTools: true, allowMutationTools: true },
    limits: { concurrency: 2, timeoutSecondsPerStep: 300 },
    steps: [
      { id: "spec", agent: { ref: "project:alice" }, task: "Write spec" },
      { id: "build", agent: { ref: "package:worker" }, needs: ["spec"], task: "Build it" },
    ],
  }));
  write(root, "graphs/02-bad.json", JSON.stringify({
    objective: "Bad graph",
    steps: [
      { id: "a", agent: { ref: "project:ghost" }, needs: ["missing"] },
      { id: "b", agent: { ref: "project:alice" }, needs: ["c"] },
      { id: "c", agent: { ref: "project:alice" }, needs: ["b"] },
    ],
  }));
  write(root, "products/demo/BRIEF.md", "# Demo\nBrief content\n");
  write(root, "products/demo/CHANGELOG.md", "# Changelog\n- v0.1\n");
  write(root, "products/_template/BRIEF.md", "# Template\n");
  write(root, "bin/tracker.py", "import sys\nprint('tracker ' + sys.argv[1])\n");
  return root;
}

test("frontmatter and activity log parsers", () => {
  const parsed = parseFrontmatter("---\nname: zoe\ntags: a, b\ntools: read, bash\nthinking: medium\n---\nBody text");
  assert.equal(parsed.data.name, "zoe");
  assert.deepEqual(parsed.data.tags, ["a", "b"]);
  assert.deepEqual(parsed.data.tools, ["read", "bash"]);
  assert.equal(parsed.body, "Body text");
  assert.deepEqual(parseFrontmatter("no frontmatter").data, {});
  const log = parseActivityLog("# Log\n### [2026-01-01] One\n- a\n### [2026-01-02] Two\n- b");
  assert.equal(log.entries.length, 2);
  assert.equal(log.entries[1].title, "Two");
  assert.match(log.entries[0].body, /- a/);
});

test("agents, runs, projects and overview fixtures", async () => {
  const root = makeFixture();
  try {
    assert.equal(studioAvailable(root), true);
    const agents = await buildAgents(root);
    assert.equal(agents.available, true);
    assert.equal(agents.count, 3);
    const alice = agents.agents.find((a) => a.ref === "project:alice");
    const bob = agents.agents.find((a) => a.ref === "project:bob");
    const worker = agents.agents.find((a) => a.ref === "package:worker");
    assert.equal(alice.name, "Alice");
    assert.deepEqual(alice.tools, ["read", "edit"]);
    assert.equal(alice.thinking, "high");
    assert.equal(alice.log.entries, 2);
    assert.equal(alice.stats.steps.complete, 1);
    assert.deepEqual(bob.tools, ["bash"]);
    assert.equal(worker.stats.steps.failed, 1);
    assert.equal(worker.profile.exists, false);

    const detail = await getAgentDetail(root, "alice");
    assert.equal(detail.ref, "project:alice");
    assert.equal(detail.logEntries.length, 2);
    assert.equal(await getAgentDetail(root, "nobody"), null);

    const runs = await buildRuns(root);
    assert.equal(runs.runs.length, 1);
    assert.equal(runs.runs[0].id, "r1-demo");
    assert.equal(runs.models.length, 1);
    assert.equal(runs.models[0].model, "m1");
    assert.equal(runs.models[0].failed, 1);

    const projects = await buildProjects(root);
    assert.equal(projects.projects.length, 1);
    assert.equal(projects.projects[0].slug, "demo");
    assert.equal(projects.projects[0].latestRun, "r1-demo");
    assert.equal(projects.projects[0].hasBrief, true);
    assert.equal(projects.projects[0].hasChangelog, true);

    const overview = await buildOverview(root);
    assert.equal(overview.counts.agents, 3);
    assert.equal(overview.counts.graphs, 2);
    assert.equal(overview.counts.projects, 1);
    assert.equal(overview.counts.blockedProjects, 1);
    assert.equal(overview.counts.runs, 1);
    assert.ok(overview.counts.memoryDocs >= 5);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("graph dependencies and validation detect issues", async () => {
  const root = makeFixture();
  try {
    const graphs = await buildGraphs(root);
    const good = graphs.graphs.find((g) => g.file === "graphs/01-flow.json");
    assert.equal(good.validation.ok, true);
    assert.equal(good.steps.length, 2);
    assert.deepEqual(good.edges, [{ from: "spec", to: "build" }]);
    assert.equal(good.authority.allowMutationTools, true);
    const bad = graphs.graphs.find((g) => g.file === "graphs/02-bad.json");
    assert.equal(bad.validation.ok, false);
    assert.deepEqual(bad.validation.missingAgents, ["project:ghost"]);
    assert.deepEqual(bad.validation.missingNeeds, [{ step: "a", need: "missing" }]);
    assert.ok(bad.validation.cycles.length >= 1);
    const dep = graphs.dependencies.find((d) => d.ref === "package:worker");
    assert.deepEqual(dep.usedIn, ["graphs/01-flow.json"]);
    assert.deepEqual(dep.after, ["project:alice"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("memory allowlist reads, writes and rejects unsafe ids", async () => {
  const root = makeFixture();
  try {
    const index = await buildMemoryIndex(root);
    const ids = index.docs.map((d) => d.id);
    assert.ok(ids.includes("shared:agents"));
    assert.ok(ids.includes("agent:alice:profile"));
    assert.ok(ids.includes("agent:alice:log"));
    assert.ok(ids.includes("product:demo:brief"));
    assert.ok(!ids.some((id) => id.includes("_template")));

    const doc = await readMemoryDoc(root, "agent:alice:log");
    assert.match(doc.content, /Second entry/);
    const saved = await writeMemoryDoc(root, "agent:alice:log", `${doc.content}\n### [2026-09-10] Third\n- ok\n`);
    assert.match(saved.content, /Third/);
    assert.match(readFileSync(path.join(root, ".pi/agents/logs/alice.md"), "utf8"), /Third/);
    await assert.rejects(() => readMemoryDoc(root, "agent:../secret"), /Unknown or unavailable/);
    await assert.rejects(() => writeMemoryDoc(root, "agent:alice:log", 42), /content must be a string/);
    await assert.rejects(() => writeMemoryDoc(root, "shared:agents", "x".repeat(600 * 1024)), /too large/i);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("agent runtime, director kickoff and tracker helper", async () => {
  const root = makeFixture();
  try {
    const rt = await buildAgentRuntime(root, "project:alice");
    assert.equal(rt.cwd, root);
    assert.equal(rt.name, "pi-pwa-alice");
    assert.ok(rt.extraArgs.includes("--append-system-prompt"));
    const prompt = rt.extraArgs[rt.extraArgs.indexOf("--append-system-prompt") + 1];
    assert.match(prompt, /You are Alice/);
    assert.match(prompt, /Write crisp specs/);
    assert.match(prompt, /First entry|Second entry/);
    assert.equal(rt.extraArgs[rt.extraArgs.indexOf("--tools") + 1], "read,edit");
    assert.equal(rt.extraArgs[rt.extraArgs.indexOf("--thinking") + 1], "high");

    const worker = await buildAgentRuntime(root, "package:worker");
    assert.equal(worker.extraArgs[worker.extraArgs.indexOf("--tools") + 1], "read,edit,write,bash");
    assert.equal(worker.extraArgs.includes("--thinking"), false);
    assert.equal(await buildAgentRuntime(root, "nobody"), null);

    const director = buildDirectorRuntime(root);
    assert.equal(director.name, "pi-pwa-director");
    assert.equal(director.agent.ref, "director");

    const kickoff = await buildPlaybookKickoff(root, "graphs/01-flow.json", "demo", "Owned files: index.html");
    assert.match(kickoff.message, /graphs\/01-flow\.json/);
    assert.match(kickoff.message, /products\/demo\/BRIEF\.md/);
    assert.match(kickoff.message, /Owned files: index\.html/);
    await assert.rejects(() => buildPlaybookKickoff(root, "graphs/missing.json", "demo"), /Unknown playbook/);
    await assert.rejects(() => buildPlaybookKickoff(root, "graphs/01-flow.json", "missing"), /Unknown project/);

    const check = await runTrackerCommand(root, "check");
    assert.equal(check.ok, true);
    assert.match(check.stdout, /tracker check/);
    await assert.rejects(() => runTrackerCommand(root, "destroy"), /Unknown tracker action/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("real Faro Studio workspace is discoverable", async () => {
  const root = studioRoot();
  if (!studioAvailable(root)) return;
  const overview = await buildOverview(root);
  assert.ok(overview.counts.agents >= 24, `expected >=24 agents, got ${overview.counts.agents}`);
  assert.ok(overview.counts.graphs >= 7, `expected >=7 graphs, got ${overview.counts.graphs}`);
  assert.ok(overview.counts.projects >= 9, `expected >=9 projects, got ${overview.counts.projects}`);
  assert.ok(overview.counts.memoryDocs >= 30);
  const graphs = await buildGraphs(root);
  assert.ok(graphs.graphs.every((g) => g.validation.ok), "Faro Studio graphs should validate");
});
