// The command-line tool: Mech Sketch's solver and exporter for Node, in one
// file with the solver's .wasm inside it. It is built into mechcalc's
// package, which runs it to bring figures up to date when Node is there.
//   npm run build:cli
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { planegcsWasm } from "./vite.config";

export default defineConfig({
  plugins: [planegcsWasm()],
  // The app's public folder (icons, the landing page) is no part of the tool.
  publicDir: false,
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  build: {
    ssr: fileURLToPath(new URL("./src/cli.ts", import.meta.url)),
    outDir: fileURLToPath(new URL("./mechcalc/src/mechcalc/", import.meta.url)),
    emptyOutDir: false,
    target: "node18",
    minify: true,
    rollupOptions: { output: { entryFileNames: "mech-sketch-cli.mjs", inlineDynamicImports: true, banner: "#!/usr/bin/env node" } },
  },
  ssr: { noExternal: true, target: "node" },
});
