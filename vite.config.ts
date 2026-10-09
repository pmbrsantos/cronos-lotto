// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { fileURLToPath } from "node:url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const BUFFER = fileURLToPath(new URL("./node_modules/buffer/index.js", import.meta.url));

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    // Wallet libraries require("buffer"); point it at the browser package instead of Node's (externalized) builtin.
    plugins: [{
      name: "browser-buffer",
      enforce: "pre" as const,
      resolveId(id: string) {
        if (this.environment?.name === "client" && (id === "buffer" || id === "buffer/" || id === "node:buffer")) return BUFFER;
      },
    }],
    resolve: { alias: [{ find: /^(node:)?buffer\/?$/, replacement: BUFFER }] },
    optimizeDeps: { include: ["buffer"] },
  },
});
