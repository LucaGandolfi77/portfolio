import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string): string => readFileSync(join(ROOT, p), "utf8");

describe("PWA contract", () => {
  const sw = read("public/sw.js");
  const manifest = JSON.parse(read("public/manifest.webmanifest")) as {
    id: string; name: string; short_name: string; display: string; start_url: string; scope: string; icons: Array<{ src: string; sizes: string; purpose?: string }>;
  };
  const pkg = JSON.parse(read("package.json")) as {
    name: string; version: string; portfolio: Record<string, string>; versioning: Record<string, string>; scripts: Record<string, string>;
  };

  it("declares package, versioning and portfolio metadata", () => {
    expect(pkg.name).toBe("punto-linea");
    expect(pkg.version).toBe("0.2.0");
    expect(pkg.versioning).toMatchObject({ id: "punto-linea", type: "game", status: "alpha", releaseDate: "2026-12-21" });
    expect(pkg.portfolio).toMatchObject({ build: "build", test: "test", out: "dist", publishAt: "games/punto-linea" });
    expect(pkg.scripts.kit).toContain("build_kit.py");
    expect(pkg.scripts.plates).toContain("render_plates.py");
    expect(pkg.scripts.env).toContain("render_env.py");
  });

  it("provides a valid installable manifest", () => {
    expect(manifest.id).toBe("./");
    expect(manifest.start_url).toBe("./");
    expect(manifest.scope).toBe("./");
    expect(manifest.display).toBe("standalone");
    expect(manifest.name).toContain("PUNTO · LINEA");
    expect(manifest.short_name).toBe("Punto Linea");
    const sizes = manifest.icons.map((i) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(manifest.icons.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("versions the offline service worker for punto-linea", () => {
    expect(sw).toContain('const __VERSIONED_APP_ID = "punto-linea";');
    expect(sw).toContain('const __VERSIONED_APP_VERSION = "0.2.0";');
    expect(sw).toContain("__VERSIONED_BUILD_ID");
    expect(sw).toContain('const __VERSIONED_LEGACY_NAMES = ["punto-linea-v1"];');
    expect(sw).toContain("versioning:start");
    expect(sw).toContain("versioning:end");
    expect(sw).toContain("versioning:cleanup");
    expect(sw).toContain('event.data.type === "warm-heavy"');
    expect(sw).toContain("./models/kit-punto-linea.glb");
    for (let n = 1; n <= 5; n += 1) {
      expect(sw).toContain(`./art/backdrop-notte${n}.webp`);
      expect(sw).toContain(`./art/backdrop-notte${n}-sm.webp`);
    }
    for (const env of ["sereno", "notte", "tempesta", "alba"]) expect(sw).toContain(`./art/env-${env}.webp`);
    expect(sw).not.toContain("warm-manga");
    expect(sw).not.toContain("giardino");
  });

  it("keeps index.html installable and base-path safe", () => {
    const html = read("index.html");
    expect(html).toContain('rel="manifest" href="./manifest.webmanifest"');
    expect(html).toContain('rel="icon" href="./icon.svg"');
    expect(html).toContain('src="/src/main.ts"');
    expect(html).toContain("PUNTO · LINEA");
    expect(html).toContain("apple-touch-icon");
    const vite = read("vite.config.ts");
    expect(vite).toContain("process.env.BASE_PATH");
    expect(vite).toContain('if (!raw || raw === "/") return "./"');
    const main = read("src/main.ts");
    expect(main).toContain('register("./sw.js")');
    expect(main).toContain('postMessage({ type: "warm-heavy", small })');
  });
});
