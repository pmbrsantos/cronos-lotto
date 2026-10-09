// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { fileURLToPath } from "node:url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const mod = (p: string) => fileURLToPath(new URL(`./node_modules/${p}`, import.meta.url));
// Browser versions of Node built-ins that the wallet libraries require().
const SHIMS: Record<string, string> = { buffer: mod("buffer/index.js"), events: mod("events/events.js") };
const shimFor = (id: string) => SHIMS[id.replace(/^node:/, "").replace(/\/$/, "")];

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    // Wallet libraries require Node built-ins; serve browser packages instead of empty stubs in the client build.
    plugins: [{
      name: "browser-buffer",
      enforce: "pre" as const,
      apply: "build" as const, // dev uses optimizeDeps; raw CJS paths break ESM imports there
      resolveId(id: string) {
        return this.environment?.name === "client" ? shimFor(id) : undefined;
      },
    }],
    optimizeDeps: { include: ["buffer", "events"] },
  },
});
