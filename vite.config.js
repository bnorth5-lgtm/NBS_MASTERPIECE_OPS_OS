import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

import { masterpieceDevMiddleware } from "./server/masterpieceDevApi.js";

const OPS_ROOT = path.dirname(fileURLToPath(import.meta.url));

function masterpieceOpsApiPlugin() {
  const mw = masterpieceDevMiddleware({ opsDir: OPS_ROOT });
  return {
    name: "masterpiece-ops-local-api",
    configureServer(server) {
      server.middlewares.use(mw);
    },
    configurePreviewServer(server) {
      server.middlewares.use(mw);
    },
  };
}

export default defineConfig({
  plugins: [react(), masterpieceOpsApiPlugin()],
  server: {
    proxy: {
      "/openclaw-gateway": {
        target: "http://127.0.0.1:18789",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/openclaw-gateway/, "") || "/",
      },
    },
  },
  preview: {
    proxy: {
      "/openclaw-gateway": {
        target: "http://127.0.0.1:18789",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/openclaw-gateway/, "") || "/",
      },
    },
  },
});
