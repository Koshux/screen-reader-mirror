/**
 * `speak()`: the words a screen reader says for a page, line by line (SPEC-009). The reading
 * order comes from the same walk as `linearize()`; the wording is one module per screen reader
 * under `profiles/`, so phrasing never lives in the linearizer.
 */
import type { InterpretationNode } from "./types";
import { walkWithStream, type LinearizeOptions } from "./linearize";
import { nvdaLines, NVDA_CHECKED_AGAINST } from "./profiles/nvda";

export interface SpeakOptions extends Omit<LinearizeOptions, "browser"> {
  /** Whose words to produce. Only "nvda" today; any other value throws a `RangeError`. */
  screenReader: "nvda";
}

export interface SpokenLine {
  /** What is said on one press of the Down Arrow, as one string. */
  text: string;
  /** The same words as the separate announcements that make it up, as the screen reader makes them. */
  parts: string[];
  /** The range of `nodes` this line speaks: [at, end). */
  at: number;
  end: number;
}

export interface Spoken {
  lines: SpokenLine[];
  /** The reading order the lines are built on: `linearize(root, { ...options, browser: "chrome" })`. */
  nodes: InterpretationNode[];
  /** The recording the wording was checked against. */
  checkedAgainst: { screenReader: string; version: string; browser: string; date: string };
  /** Roles met on the page that the recording has no words for; their lines lack a role word. */
  unrecorded: string[];
}

/**
 * What NVDA says for each press of the Down Arrow in browse mode, with default settings, in
 * Chrome. The wording is a model checked against a recording (`checkedAgainst`), not a capture
 * of live speech: where the page uses something the recording does not cover, `unrecorded`
 * says so. The tree is read as Chrome gives it, since that is what NVDA is given.
 */
export function speak(root: Element, options: SpeakOptions): Spoken {
  const { screenReader, ...rest } = options ?? {};
  if (screenReader !== "nvda") {
    throw new RangeError(`speak(): unknown screenReader ${JSON.stringify(screenReader)}; only "nvda" is supported`);
  }
  const walk = walkWithStream(root, { ...rest, browser: "chrome" });
  const { lines, unrecorded } = nvdaLines(walk);
  return {
    lines: lines.map((line) => ({ text: lineText(line.parts), parts: line.parts, at: line.at, end: line.end })),
    nodes: walk.nodes,
    checkedAgainst: { ...NVDA_CHECKED_AGAINST },
    unrecorded,
  };
}

/** The parts as one string: blank parts dropped, each trimmed, joined by a single space. */
function lineText(parts: string[]): string {
  return parts.map((part) => part.trim()).filter(Boolean).join(" ");
}
