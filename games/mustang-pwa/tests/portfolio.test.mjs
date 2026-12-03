import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("upstream Mustang PWA suites pass inside the portfolio", () => {
    const result = spawnSync(process.execPath, ["tests/run-all.mjs"], {
        cwd: root,
        encoding: "utf8",
        timeout: 120_000,
        env: { ...process.env, MUSTANG_QUICK: "1" },
    });
    assert.equal(result.status, 0, [result.stdout, result.stderr].filter(Boolean).join("\n"));
});
