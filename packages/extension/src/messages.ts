import type { Interpretation, Spoken } from "screen-reader-mirror";

/**
 * The reading the panel asks for: the W3C default, Chrome's (core's `browser: "chrome"`), or the
 * words NVDA says in Chrome, line by line (core's `speak()`, SPEC-009 AC-6).
 */
export type Mode = "w3c" | "chrome" | "nvda";

/**
 * What the NVDA add-on says an utterance was about (SPEC-014): a page of this extension itself,
 * some other document that has an address, or anything else. One word, never an address.
 */
export type About = "tool" | "web" | "other";
export const ABOUT: readonly About[] = ["tool", "web", "other"];

/** The spoken lines without their nodes, which are the interpretation's own. */
export type SpokenLines = Omit<Spoken, "nodes">;

/**
 * What the injected script returns: plain data, so it crosses from the tab to the panel. In the
 * "nvda" mode the interpretation is Chrome's and `spoken` holds the lines over its nodes.
 */
export type ExtractResult =
  | { ok: true; interpretation: Interpretation; spoken?: SpokenLines; look?: PageLook }
  | { ok: false; error: string };

/**
 * The computed style properties read from the page for the re-built page in the site's look
 * (SPEC-013). A fixed list, and none of them can name a file to load. `text-transform` is not
 * here: the lines already carry their text in its shown case.
 */
export const TEXT_PROPERTIES = [
  "color", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-decoration-line",
] as const;
/** The same, for a link or control that is drawn as a box of its own. */
export const BOX_PROPERTIES = [
  "background-color", "border-top-width", "border-top-style", "border-top-color", "border-radius",
  "padding-top", "padding-right", "padding-bottom", "padding-left",
] as const;

/** How one line's element looks on the page. Values are computed style strings, not trusted. */
export interface Look {
  /** TEXT_PROPERTIES by name. */
  text: Record<string, string>;
  /** The colour behind the element, or "" when the page sets none. */
  background: string;
  /** BOX_PROPERTIES by name, for a link or control with a background or border of its own. */
  box?: Record<string, string>;
}

/** The looks of the spoken lines, in their order, and the fonts the page loaded itself. */
export interface PageLook {
  lines: Look[];
  webFonts: string[];
}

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
  /**
   * "expected": the words are not NVDA's. They are worked out from the page, for stepping
   * through it with no screen reader (SPEC-014 AC-22), and are drawn so that they cannot be
   * taken for words that were heard.
   */
  kind?: "expected";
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
