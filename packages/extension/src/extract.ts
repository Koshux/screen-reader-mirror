/**
 * Injected into the tab on demand (SPEC-002 §3). Runs the engine on the live DOM and returns
 * plain data. It runs in the extension's isolated world, so the page's scripts cannot see or
 * replace the function, and it makes no network call.
 */
import { interpret, speak } from "screen-reader-mirror";
import { EXTRACT_GLOBAL, type ExtractResult, type Mode } from "./messages";

function extract(mode: Mode): ExtractResult {
  try {
    if (mode === "nvda") {
      // NVDA reads Chrome's tree, so the mismatches shown beside its words are Chrome's too.
      const { lines, checkedAgainst, unrecorded } = speak(document.body, { screenReader: "nvda" });
      return { ok: true, interpretation: interpret(document.body, { browser: "chrome" }), spoken: { lines, checkedAgainst, unrecorded } };
    }
    return { ok: true, interpretation: interpret(document.body, mode === "chrome" ? { browser: "chrome" } : {}) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

(globalThis as Record<string, unknown>)[EXTRACT_GLOBAL] = extract;
