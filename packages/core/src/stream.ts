/**
 * The event stream a wording layer reads (SPEC-009 §3). The flat reading order says what is on
 * the page; to produce a screen reader's words a profile also needs where each element ends,
 * which text shares a line, and the text a name was built from. The walk in `linearize.ts` fills
 * the stream when `speak()` asks for it. Internal: not part of the public API.
 */

/** An element the walk visits, entered or left. Hidden elements never appear. */
export interface ElementEvent {
  type: "enter" | "exit";
  el: Element;
  tag: string;
  /** The role the walk resolved, or null. */
  role: string | null;
  /** The index of the element's node in the reading order, or -1 when it has none. */
  node: number;
  /** The computed display; when it cannot be read, "block" or "inline" by the tag. */
  display: string;
  /** The display of the layout parent (a flex or grid container makes this element its item). */
  parentDisplay: string;
  /** True when the tag is block-level by default in HTML. */
  blockTag: boolean;
}

/**
 * A piece of text the browser gives a screen reader, in its `text-transform` case, with its
 * white space as written. This includes text the flat reading folds into a name (a heading's or
 * a link's own text). `node` is the reading-order node that holds it, or -1.
 */
export interface TextEvent {
  type: "text";
  text: string;
  holder: Element;
  node: number;
}

/** A `<br>`. */
export interface BreakEvent {
  type: "break";
}

export type StreamEvent = ElementEvent | TextEvent | BreakEvent;
