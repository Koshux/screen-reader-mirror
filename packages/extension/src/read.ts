import type { Interpretation } from "screen-reader-mirror";
import type { ScriptingApi } from "./chrome";
import type { ExtractResult, HighlightAnswer, HighlightRequest, Mode, PageLook, SpokenLines } from "./messages";

/**
 * The outcome of reading a tab (SPEC-002 AC-7): the reading, a refusal by the browser (no access
 * to the tab, or a page extensions cannot run on), or an error thrown by the engine.
 */
export type ReadResult =
  | { status: "ok"; interpretation: Interpretation; spoken?: SpokenLines; look?: PageLook }
  | { status: "refused"; detail: string }
  | { status: "failed"; error: string };

/**
 * Runs in the tab. The browser receives this function as source text, so it stands alone: the
 * global's name is written out here and must match EXTRACT_GLOBAL in messages.ts.
 */
function callExtract(mode: string): unknown {
  const extract = (globalThis as Record<string, unknown>)["__screenReaderMirrorExtract"];
  return typeof extract === "function" ? extract(mode) : null;
}

/** Inject the engine into the tab's top frame and run it. Never throws. */
export async function readTab(scripting: ScriptingApi, tabId: number, mode: Mode): Promise<ReadResult> {
  let results: Array<{ result?: unknown }>;
  try {
    await scripting.executeScript({ target: { tabId }, files: ["extract.js"] });
    results = await scripting.executeScript({ target: { tabId }, func: callExtract as never, args: [mode] });
  } catch (error) {
    return { status: "refused", detail: error instanceof Error ? error.message : String(error) };
  }
  const result = results[0]?.result as ExtractResult | null | undefined;
  if (!result) return { status: "refused", detail: "the page returned nothing" };
  if (!result.ok) return { status: "failed", error: result.error };
  if (!result.spoken) return { status: "ok", interpretation: result.interpretation };
  return result.look
    ? { status: "ok", interpretation: result.interpretation, spoken: result.spoken, look: result.look }
    : { status: "ok", interpretation: result.interpretation, spoken: result.spoken };
}

/** The tab's answer to a highlight request, or "refused" when the browser no longer lets us in. */
export type HighlightResult = HighlightAnswer | "refused";

const ANSWERS: readonly HighlightAnswer[] = ["shown", "not-visible", "outside", "cleared", "stale"];

/**
 * Runs in the tab, as `callExtract` does: the name is written out and must match HIGHLIGHT_GLOBAL
 * in messages.ts. A tab with no highlight function has navigated since it was read.
 */
function callHighlight(request: unknown): unknown {
  const highlight = (globalThis as Record<string, unknown>)["__screenReaderMirrorHighlight"];
  return typeof highlight === "function" ? highlight(request) : "stale";
}

/** Ask the tab to show, dim, or remove the highlight (SPEC-012). Never throws. */
export async function highlightTab(scripting: ScriptingApi, tabId: number, request: HighlightRequest): Promise<HighlightResult> {
  let results: Array<{ result?: unknown }>;
  try {
    results = await scripting.executeScript({ target: { tabId }, func: callHighlight as never, args: [request] });
  } catch {
    return "refused";
  }
  const answer = results[0]?.result;
  return ANSWERS.find((known) => known === answer) ?? "stale";
}
