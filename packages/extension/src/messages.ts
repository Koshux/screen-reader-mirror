import type { Interpretation } from "screen-reader-mirror";

/** The reading the panel asks for: the W3C default, or Chrome's (core's `browser: "chrome"`). */
export type Mode = "w3c" | "chrome";

/** What the injected script returns: plain data, so it crosses from the tab to the panel. */
export type ExtractResult = { ok: true; interpretation: Interpretation } | { ok: false; error: string };

/** The service worker's request to the panel: read this tab. */
export interface ReadMessage {
  type: "read";
  tabId: number;
}

/** The name of the function extract.ts leaves on the isolated world's global object. */
export const EXTRACT_GLOBAL = "__screenReaderMirrorExtract";
