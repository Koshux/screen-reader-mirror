/**
 * Injected into the tab on demand (SPEC-002 §3). Runs the engine on the live DOM and returns
 * plain data. It runs in the extension's isolated world, so the page's scripts cannot see or
 * replace the function, and it makes no network call.
 */
import { interpret, speak } from "screen-reader-mirror";
import { EXTRACT_GLOBAL, HIGHLIGHT_GLOBAL, type ExtractResult, type HighlightRequest, type Mode } from "./messages";
import { Highlighter } from "./highlight";
import { linesLook } from "./look";

const globals = globalThis as Record<string, unknown>;
// The script is injected again for every read. An overlay left by the copy before this one is
// removed, so a tab never has two.
const previous = globals[HIGHLIGHT_GLOBAL];
if (typeof previous === "function") previous(null);
const highlighter = new Highlighter(document);

function extract(mode: Mode): ExtractResult {
  try {
    if (mode === "nvda") {
      // NVDA reads Chrome's tree, so the mismatches shown beside its words are Chrome's too.
      // The DOM nodes behind each node stay here, in the tab, for the highlight (SPEC-012 AC-5).
      const sources: Array<readonly Node[]> = [];
      const { lines, checkedAgainst, unrecorded } = speak(document.body, {
        screenReader: "nvda",
        onNode: (index, nodes) => {
          sources[index] = nodes;
        },
      });
      highlighter.setSources(sources);
      return {
        ok: true,
        interpretation: interpret(document.body, { browser: "chrome" }),
        spoken: { lines, checkedAgainst, unrecorded },
        // How each line's element looks, for the re-built page in the site's look (SPEC-013).
        look: linesLook(lines, sources, document),
      };
    }
    return { ok: true, interpretation: interpret(document.body, mode === "chrome" ? { browser: "chrome" } : {}) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

globals[EXTRACT_GLOBAL] = extract;
globals[HIGHLIGHT_GLOBAL] = (request: HighlightRequest) => {
  try {
    return highlighter.handle(request);
  } catch {
    return "stale";
  }
};
