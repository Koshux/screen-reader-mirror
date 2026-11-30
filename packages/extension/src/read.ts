import type { Interpretation } from "screen-reader-mirror";
import type { ScriptingApi } from "./chrome";
import type { ExtractResult, Mode, SpokenLines } from "./messages";

/**
 * The outcome of reading a tab (SPEC-002 AC-7): the reading, a refusal by the browser (no access
 * to the tab, or a page extensions cannot run on), or an error thrown by the engine.
 */
export type ReadResult =
  | { status: "ok"; interpretation: Interpretation; spoken?: SpokenLines }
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
  return result.spoken
    ? { status: "ok", interpretation: result.interpretation, spoken: result.spoken }
    : { status: "ok", interpretation: result.interpretation };
}
