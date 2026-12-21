import { defineConfig } from "vite";

/**
 * Base path: in locale resta relativo ("./", come games/bucio), così la
 * build funziona servita da una sottocartella (e2e su dist/). Sulla GitHub
 * Page del portfolio la build-site passa
 * BASE_PATH=/portfolio/projects/giardino-ore-fredde/ (blocco "portfolio").
 */
function resolveBase(): string {
  const raw = process.env.BASE_PATH?.trim();
  if (!raw || raw === "/") return "./";
  return `/${raw.replace(/^\/+|\/+$/g, "")}/`;
}

export default defineConfig({
  base: resolveBase(),
  server: { host: true, port: 5177 },
  preview: { host: true, port: 4177 },
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 800
  }
});
