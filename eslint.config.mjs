// Flat config (ESLint 9). Intentionally lean: TypeScript correctness + a guardrail
// against accidental network calls in the client-side core (see .claude/rules/infrastructure.md).
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    // docs/design holds design exports: references to view, not code that ships.
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/coverage/**",
      "**/*.tsbuildinfo",
      "docs/design/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": "warn",
    },
  },
  {
    // Node CommonJS scripts: the Claude enforcement hooks. They use require/process by design.
    files: ["**/*.cjs"],
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        require: "readonly",
        module: "writable",
        exports: "writable",
        process: "readonly",
        __dirname: "readonly",
        __filename: "readonly",
        console: "readonly",
      },
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "no-undef": "off",
    },
  },
  {
    // Node ESM dev scripts (the Chrome accessibility-tree oracle). Node globals by design.
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
        fetch: "readonly",
        WebSocket: "readonly",
        setTimeout: "readonly",
        URL: "readonly",
      },
    },
  },
  {
    // The core engine must stay client-side and offline. Flag any sign of a network
    // client sneaking in. Targets that legitimately need the network (cli, web server)
    // override this in their own config.
    // The extension bundles the engine and runs in the browser: the same rule applies (SPEC-002 AC-8).
    files: ["packages/core/**/*.ts", "packages/extension/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "core and the extension must not make network calls — it runs fully client-side (see ADR-0001)." },
        { name: "XMLHttpRequest", message: "core and the extension must not make network calls — it runs fully client-side (see ADR-0001)." },
      ],
    },
  },
  {
    // The one exception (ADR-0006, SPEC-010): the live NVDA view connects to the local helper on
    // 127.0.0.1, and only this file may. A test checks that no other address appears in it.
    files: ["packages/extension/src/live.ts"],
    rules: { "no-restricted-globals": "off" },
  },
  {
    // Node ESM sources of the CLI package (the local helper). Node globals by design.
    files: ["packages/cli/**/*.mjs"],
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
        Buffer: "readonly",
        setInterval: "readonly",
        clearInterval: "readonly",
        setTimeout: "readonly",
        URL: "readonly",
      },
    },
  },
);
