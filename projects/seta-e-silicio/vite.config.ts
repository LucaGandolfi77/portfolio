import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

/**
 * Base path: in locale resta relativo ("./", come games/bucio), così la
 * build funziona servita da una sottocartella (e2e su dist/). Sulla GitHub
 * Page del portfolio la build-site passa
 * BASE_PATH=/portfolio/projects/seta-e-silicio/ (blocco "portfolio").
 */
function resolveBase(): string {
  const raw = process.env.BASE_PATH?.trim();
  if (!raw || raw === "/") return "./";
  return `/${raw.replace(/^\/+|\/+$/g, "")}/`;
}

// I moduli condivisi in projects/_shared/narrative importano "three": il
// bare import va risolto dal node_modules del progetto, non dalla cartella
// condivisa (che non ne ha uno).
const threeRoot = fileURLToPath(new URL("./node_modules/three", import.meta.url));

export default defineConfig({
  base: resolveBase(),
  resolve: {
    alias: [
      { find: /^three$/, replacement: `${threeRoot}/build/three.module.js` },
      { find: /^three\/addons\/(.*)$/, replacement: `${threeRoot}/examples/jsm/$1` }
    ]
  },
  server: {
    host: true,
    port: 5176,
    // I moduli condivisi vivono fuori dalla root del progetto (projects/_shared):
    // il dev server deve poterli servire via /@fs/.
    fs: { allow: [".", "../.."] }
  },
  preview: { host: true, port: 4176 },
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 800
  }
});
