import type { Interpretation, Spoken } from "screen-reader-mirror";

/**
 * The reading the panel asks for: the W3C default, Chrome's (core's `browser: "chrome"`), or the
 * words NVDA says in Chrome, line by line (core's `speak()`, SPEC-009 AC-6).
 */
export type Mode = "w3c" | "chrome" | "nvda";

/** The spoken lines without their nodes, which are the interpretation's own. */
export type SpokenLines = Omit<Spoken, "nodes">;

/**
 * What the injected script returns: plain data, so it crosses from the tab to the panel. In the
 * "nvda" mode the interpretation is Chrome's and `spoken` holds the lines over its nodes.
 */
export type ExtractResult =
  | { ok: true; interpretation: Interpretation; spoken?: SpokenLines }
  | { ok: false; error: string };

/** The service worker's request to the panel: read this tab. */
export interface ReadMessage {
  type: "read";
  tabId: number;
}

/** The name of the function extract.ts leaves on the isolated world's global object. */
export const EXTRACT_GLOBAL = "__screenReaderMirrorExtract";

/** The name of the highlight function extract.ts leaves beside it (SPEC-012). */
export const HIGHLIGHT_GLOBAL = "__screenReaderMirrorHighlight";

/** Outline the nodes [at, end) of the last "nvda" read, with NVDA's words in a label. */
export interface ShowRequest {
  at: number;
  end: number;
  /** What NVDA said, shown as text. */
  words: string;
  /** The predicted words, when NVDA's differ from them. */
  expected?: string;
}

/**
 * What the panel asks the tab's highlight for: show a line, dim what is shown (speech that is
 * not this page's, whose words are never sent), or null to remove it and forget the page's nodes.
 */
export type HighlightRequest = ShowRequest | "dim" | null;

/**
 * The tab's answer. "stale" means the page is not the one that was read: its nodes are gone, or
 * no read has been kept. "not-visible" and "outside" still show the label.
 */
export type HighlightAnswer = "shown" | "not-visible" | "outside" | "cleared" | "stale";
