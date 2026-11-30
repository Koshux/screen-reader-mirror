import { defineConfig } from "tsup";

// Three files for the unpacked extension in dist/. The content script and the panel are plain
// scripts (IIFE) with everything bundled in, the engine included; the service worker is a module.
// Not minified: the injected call in read.ts is passed to the browser as source text.
const shared = {
  platform: "browser" as const,
  target: "es2022",
  noExternal: [/.*/],
  minify: false,
  sourcemap: false,
  dts: false,
  clean: false,
  outExtension: () => ({ js: ".js" }),
};

export default defineConfig([
  { ...shared, entry: { background: "src/background.ts" }, format: ["esm"], publicDir: "public" },
  { ...shared, entry: { panel: "src/panel.ts", extract: "src/extract.ts" }, format: ["iife"] },
]);
