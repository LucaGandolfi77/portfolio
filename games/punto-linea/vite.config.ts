import { defineConfig } from "vite";

/**
 * Base path: relative in local builds ("./"), or BASE_PATH=/portfolio/games/punto-linea/
 * when the portfolio build script publishes the game on GitHub Pages.
 */
function resolveBase(): string {
  const raw = process.env.BASE_PATH?.trim();
  if (!raw || raw === "/") return "./";
  return `/${raw.replace(/^\/+|\/+$/g, "")}/`;
}

export default defineConfig({
  base: resolveBase(),
  server: { host: true, port: 5178 },
  preview: { host: true, port: 4178 },
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 900
  }
});
