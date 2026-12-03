// @vitest-environment happy-dom
/**
 * SPEC-012 AC-3, AC-4, AC-9, AC-13: matching what NVDA really says to the lines the page is
 * expected to give, and what the panel then asks the tab for. The real speech is the recording
 * in core's fixtures (NVDA 2026.3.1, Chrome 158); the expected lines are `speak()` on its page.
 */
import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { speak } from "../../core/src/index";
import { containerDifference, containerPhrases, coreText, actionFor, followingText, matchUtterance, MISSES_FOR_HINT, nextRequest, NO_ABOUT_NOTE, normalize, similarity, REREAD_MS, stepText, stepTo, subjectOf, SUBJECT_TAGS, tallyAfter, type Following, type Tally } from "../src/follow";

const fixtures = join(__dirname, "..", "..", "core", "test", "fixtures");
const recording = JSON.parse(readFileSync(join(fixtures, "nvda", "nvda-reading.json"), "utf8")) as { lines: Array<{ parts: string[] }> };
const said = (parts: string[]): string => parts.map((part) => part.trim()).filter(Boolean).join(" ");

afterEach(() => {
  document.body.innerHTML = "";
});

describe("matchUtterance (AC-3)", () => {
  const lines = ["banner landmark", "link Home", "link Source", "heading level 1 Title", "link Source", "A paragraph of plain text here"];

  it("matches the same words, whatever the case and spacing, and leaves out \"visited\"", () => {
    expect(matchUtterance(lines, -1, "  Banner   landmark ")).toEqual({ index: 0, exact: true });
    expect(matchUtterance(lines, 0, "visited link Home")).toEqual({ index: 1, exact: true });
    expect(normalize(" Visited  LINK  Home ")).toBe("link home");
  });

  it("takes the next such line after the position first, so a repeated line is matched in turn", () => {
    expect(matchUtterance(lines, 1, "link Source")).toEqual({ index: 2, exact: true });
    expect(matchUtterance(lines, 2, "link Source")).toEqual({ index: 4, exact: true });
  });

  it("goes back to the nearest earlier line when there is none ahead", () => {
    expect(matchUtterance(lines, 4, "link Source")).toEqual({ index: 4, exact: true });
    expect(matchUtterance(lines, 5, "link Source")).toEqual({ index: 4, exact: true });
    expect(matchUtterance(lines, 5, "banner landmark")).toEqual({ index: 0, exact: true });
  });

  it("matches a line said with a word changed, as not exact", () => {
    expect(matchUtterance(lines, 4, "A paragraph of plain words here")).toEqual({ index: 5, exact: false });
    expect(matchUtterance(lines, 2, "heading level 1 Title link")).toEqual({ index: 3, exact: false });
  });

  it("matches the same words in another order, as NVDA says them for the Tab key", () => {
    expect(matchUtterance(["heading level 2 Projects", "link Read the full story"], -1, "Read the full story link")).toEqual({ index: 1, exact: false });
  });

  it("matches nothing for unrelated speech, an empty utterance, or a changed short line", () => {
    expect(matchUtterance(lines, 2, "Inbox 3 unread messages Outlook")).toBeNull();
    expect(matchUtterance(lines, 2, "   ")).toBeNull();
    expect(matchUtterance(lines, 0, "link House")).toBeNull();
    expect(matchUtterance([], -1, "anything at all here")).toBeNull();
  });

  it("looks for a line said differently only near the position", () => {
    const far = [...Array.from({ length: 30 }, (_, i) => `filler line number ${i} alpha`), "A paragraph of plain text here"];
    expect(matchUtterance(far, 0, "A paragraph of plain words here")).toBeNull();
    expect(matchUtterance(far, 25, "A paragraph of plain words here")).toEqual({ index: 30, exact: false });
  });

  it("measures likeness as shared words over all words", () => {
    expect(similarity("a b c d", "a b c d")).toBe(1);
    expect(similarity("a b c d", "a b c e")).toBe(3 / 5);
    expect(similarity("", "a")).toBe(0);
  });
});

describe("the recording against its page (AC-4)", () => {
  it("matches every recorded utterance to a line, exactly, moving forward through the page", () => {
    document.body.innerHTML = readFileSync(join(fixtures, "probes", "nvda-reading.html"), "utf8");
    const lines = speak(document.body, { screenReader: "nvda" }).lines.map((line) => line.text);
    let position = -1;
    for (const { parts } of recording.lines) {
      const match = matchUtterance(lines, position, said(parts));
      expect(match, said(parts)).not.toBeNull();
      expect(match!.exact, said(parts)).toBe(true);
      expect(match!.index, said(parts)).toBeGreaterThan(position);
      position = match!.index;
    }
  });
});

describe("what the panel asks the tab for (AC-9, AC-12, AC-13)", () => {
  const following = (position: number): Following => ({
    position,
    lines: [
      { text: "main landmark heading level 1 James Lanzon", at: 0, end: 2 },
      { text: "link Source", at: 2, end: 3 },
      { text: "A paragraph of plain text here", at: 3, end: 4 },
    ],
  });

  it("shows a matched line with NVDA's own words, and moves the position", () => {
    expect(nextRequest(following(-1), "main landmark  heading  level 1  James Lanzon")).toEqual({
      request: { at: 0, end: 2, words: "main landmark  heading  level 1  James Lanzon" },
      position: 0,
    });
  });

  it("adds the expected words when NVDA's differ", () => {
    expect(nextRequest(following(1), "A paragraph of plain words here")).toEqual({
      request: { at: 3, end: 4, words: "A paragraph of plain words here", expected: "A paragraph of plain text here" },
      position: 2,
    });
    // "visited" is not a difference: it cannot be known from the page.
    expect(nextRequest(following(0), "visited link Source").request).toEqual({ at: 2, end: 3, words: "visited link Source" });
  });

  it("never sends the words of speech that matches no line: it only dims, and stays where it was", () => {
    const step = nextRequest(following(1), "Password field, 12 characters, Bank of Somewhere");
    expect(step).toEqual({ request: "dim", position: 1 });
    expect(JSON.stringify(step)).not.toContain("Password");
  });

  it("reads the tab again when the page changed, but not twice in a short time", () => {
    expect(actionFor("stale", 10_000, 0)).toBe("reread");
    expect(actionFor("stale", 10_000, 10_000 - REREAD_MS + 1)).toBe("none");
    expect(actionFor("stale", 10_000, 10_000 - REREAD_MS)).toBe("reread");
  });

  it("stops when the browser refuses, and does nothing for the other answers", () => {
    expect(actionFor("refused", 10_000, 0)).toBe("stop");
    for (const answer of ["shown", "not-visible", "outside", "cleared"] as const) expect(actionFor(answer, 10_000, 0)).toBe("none");
  });
});

describe("the line under the bar (AC-11)", () => {
  const none: Tally = { matched: 0, unmatched: 0, missesInARow: 0 };

  it("counts what matched and what did not, and the misses in a row", () => {
    let tally = tallyAfter(none, true);
    tally = tallyAfter(tally, false);
    tally = tallyAfter(tally, false);
    expect(tally).toEqual({ matched: 1, unmatched: 2, missesInARow: 2 });
    expect(tallyAfter(tally, true)).toEqual({ matched: 2, unmatched: 2, missesInARow: 0 });
  });

  it("says how many lines were read, then how much of the speech belongs to the page", () => {
    expect(followingText(72, none)).toBe("Following the page: 72 lines read from it. Move through that page with NVDA.");
    expect(followingText(1, { matched: 1, unmatched: 0, missesInARow: 0 })).toBe(
      "Following the page: 1 line read from it. Of 1 thing NVDA has said since, 1 matched a line and 0 did not.",
    );
  });

  it("says what to do when nothing has matched for a while, and stops saying it after a match", () => {
    let tally = none;
    for (let i = 0; i < MISSES_FOR_HINT - 1; i++) tally = tallyAfter(tally, false);
    expect(followingText(72, tally)).not.toContain("press the toolbar icon");
    tally = tallyAfter(tally, false);
    expect(followingText(72, tally)).toContain("if NVDA is on another page, or the page has changed a lot, press the toolbar icon");
    expect(followingText(72, tallyAfter(tally, true))).not.toContain("press the toolbar icon");
  });
});

describe("what an utterance was about (SPEC-014 AC-7)", () => {
  it("is the page only for a web document while the followed tab is in front", () => {
    expect(subjectOf("web", true)).toBe("page");
    expect(subjectOf("web", false)).toBe("elsewhere"); // another tab in front
  });

  it("is this panel for the tool's own pages, wherever the tab is", () => {
    expect(subjectOf("tool", true)).toBe("panel");
    expect(subjectOf("tool", false)).toBe("panel");
  });

  it("is elsewhere for anything else, and not known when the sender does not say", () => {
    expect(subjectOf("other", true)).toBe("elsewhere");
    expect(subjectOf("other", false)).toBe("elsewhere");
    expect(subjectOf(undefined, true)).toBe("unknown");
    expect(subjectOf(undefined, false)).toBe("unknown");
  });

  it("has a tag for each kind that is not the page", () => {
    expect(SUBJECT_TAGS).toEqual({ panel: "this panel", elsewhere: "elsewhere" });
  });
});

describe("not following (SPEC-014 AC-11, AC-13)", () => {
  const some: Tally = { matched: 12, unmatched: 3, missesInARow: 0 };

  it("says what NVDA is reading instead, and keeps the page's count", () => {
    expect(followingText(72, some, "panel")).toBe(
      "Not following: NVDA is reading this panel. Your page: 72 lines read from it. Of 15 things NVDA has said since, 12 matched a line and 3 did not.",
    );
    expect(followingText(72, some, "elsewhere")).toMatch(/^Not following: NVDA is reading something else\. Your page: 72 lines read from it\./);
    expect(followingText(1, { matched: 0, unmatched: 0, missesInARow: 0 }, "panel")).toBe("Not following: NVDA is reading this panel. Your page: 1 line read from it.");
  });

  it("goes back to following, word for word as before", () => {
    expect(followingText(72, some, null)).toBe(followingText(72, some));
    expect(followingText(72, some)).toMatch(/^Following the page: 72 lines read from it\./);
  });

  it("does not advise pressing the toolbar icon while NVDA is not on the page", () => {
    let tally: Tally = { matched: 0, unmatched: 0, missesInARow: 0 };
    for (let i = 0; i < MISSES_FOR_HINT; i++) tally = tallyAfter(tally, false);
    expect(followingText(72, tally)).toContain("press the toolbar icon");
    expect(followingText(72, tally, "elsewhere")).not.toContain("press the toolbar icon");
  });

  it("has a note for a sender that cannot tell, naming the version that can", () => {
    expect(NO_ABOUT_NOTE).toContain("cannot tell words about this panel from words about your page");
    expect(NO_ABOUT_NOTE).toContain("0.2.0");
  });
});

describe("stepping through the expected lines with no screen reader (SPEC-014 AC-22)", () => {
  it("moves on and back one line, and stops at the ends", () => {
    expect(stepTo(3, -1, "next")).toBe(0);
    expect(stepTo(3, 0, "next")).toBe(1);
    expect(stepTo(3, 2, "next")).toBe(2);
    expect(stepTo(3, 2, "previous")).toBe(1);
    expect(stepTo(3, 0, "previous")).toBe(0);
    expect(stepTo(3, -1, "previous")).toBe(-1);
  });

  it("goes to a chosen line, and stays put for one that does not exist", () => {
    expect(stepTo(3, -1, 2)).toBe(2);
    expect(stepTo(3, 1, 0)).toBe(0);
    for (const bad of [3, -1, 1.5, Number.NaN]) expect(stepTo(3, 1, bad), String(bad)).toBe(1);
    expect(stepTo(0, -1, "next")).toBe(-1);
    expect(stepTo(0, -1, 0)).toBe(-1);
  });

  it("says where the reader is, and what to do at the start", () => {
    expect(stepText(-1, 72)).toBe("72 lines. Press Next, or choose a line, to see it on your page.");
    expect(stepText(-1, 1)).toBe("1 line. Press Next, or choose a line, to see it on your page.");
    expect(stepText(2, 72)).toBe("Line 3 of 72.");
    expect(stepText(2, 72, "shown")).toBe("Line 3 of 72.");
    expect(stepText(-1, 0)).toBe("This page has no lines.");
  });

  it("says when the element cannot be shown, and what to do when the page has changed", () => {
    expect(stepText(2, 72, "not-visible")).toBe("Line 3 of 72. Its element is not visible on the page.");
    expect(stepText(2, 72, "outside")).toBe("Line 3 of 72. Its element is outside the part of the page in view.");
    for (const answer of ["stale", "refused"] as const) expect(stepText(2, 72, answer)).toContain("press the toolbar icon");
  });
});

describe("moving up the page: a container announced on another line (operator, 2026-12-03)", () => {
  // The operator's page. Moving down, NVDA says the landmark on its first line, ABSystem.
  // Moving up, it says it on the last line, JL, and nothing about it on ABSystem.
  const lines = [
    { text: "same page link Skip to main content", parts: ["same page", "link", "Skip to main content"], at: 0, end: 1 },
    { text: "navigation landmark same page link current page ABSystem", parts: ["navigation landmark", "same page", "link", "current page", "ABSystem"], at: 1, end: 2 },
    { text: "Search plants, batches, strains... edit", parts: ["Search plants, batches, strains...", "edit"], at: 2, end: 3 },
    { text: "menu button collapsed subMenu Notifications", parts: ["menu button", "collapsed", "subMenu", "Notifications"], at: 3, end: 4 },
    { text: "menu button collapsed subMenu JL", parts: ["menu button", "collapsed", "subMenu", "JL"], at: 4, end: 5 },
    { text: "list with 2 items link Home", parts: ["list", "with 2 items", "link", "Home"], at: 5, end: 6 },
    { text: "link About", parts: ["link", "About"], at: 6, end: 7 },
  ];
  const said = (parts: string[]): string => parts.join(" ");

  it("finds the container announcements in an utterance", () => {
    expect(containerPhrases(["navigation landmark", "link", "ABSystem"])).toEqual(["navigation landmark"]);
    expect(containerPhrases(["out of list", "menu button", "collapsed", "subMenu", "Open Navigation Menu"])).toEqual(["out of list"]);
    expect(containerPhrases(["link", "Home"])).toEqual([]);
  });

  it("compares the rest of the words, leaving out the announcements and visited", () => {
    expect(coreText(["navigation landmark", "same page", "link", "current page", "ABSystem"])).toBe("same page link current page absystem");
    expect(coreText(["link", "visited", "same page", "current page", "ABSystem"])).toBe("link same page current page absystem");
  });

  it("says which announcement is on one side only when the rest is the same", () => {
    expect(containerDifference(["navigation landmark", "menu button", "collapsed", "subMenu", "JL"], lines[4]!.parts)).toEqual({ missing: [], added: ["navigation landmark"] });
    expect(containerDifference(["menu button", "collapsed", "subMenu", "JL"], ["navigation landmark", "menu button", "collapsed", "subMenu", "JL"])).toEqual({ missing: ["navigation landmark"], added: [] });
  });

  it("is not that when another word differs, or when nothing does", () => {
    expect(containerDifference(["navigation landmark", "menu button", "expanded", "subMenu", "JL"], lines[4]!.parts)).toBeNull();
    expect(containerDifference(lines[4]!.parts, lines[4]!.parts)).toBeNull();
    // An utterance that is only an announcement has no words to compare.
    expect(containerDifference(["navigation landmark"], ["navigation landmark"])).toBeNull();
  });

  it("counts the line as heard, with the difference, and without the expected words as a mismatch", () => {
    const following: Following = { lines, position: 5 };
    const parts = ["navigation landmark", "menu button", "collapsed", "subMenu", "JL"];
    const step = nextRequest(following, said(parts), parts);
    expect(step.position).toBe(4);
    expect(step.context).toEqual({ missing: [], added: ["navigation landmark"] });
    expect(step.request).toEqual({ at: 4, end: 5, words: said(parts) });
  });

  it("finds a short line whose list was announced elsewhere, which likeness alone would miss", () => {
    const following: Following = { lines, position: 6 };
    const parts = ["link", "Home"];
    // Without the parts the two-word line matches nothing.
    expect(nextRequest({ lines, position: 6 }, said(parts)).request).toBe("dim");
    const step = nextRequest(following, said(parts), parts);
    expect(step.position).toBe(5);
    expect(step.context).toEqual({ missing: ["list with 2 items"], added: [] });
  });

  it("still reports a real difference in the words as a difference", () => {
    const parts = ["menu button", "expanded", "subMenu", "Notifications"];
    const step = nextRequest({ lines, position: 4 }, said(parts), parts);
    expect(step.position).toBe(3);
    expect(step.context).toBeUndefined();
    expect(step.request).toEqual({ at: 3, end: 4, words: said(parts), expected: lines[3]!.text });
  });

  it("leaves an exact match, and speech that is no line, as they were", () => {
    expect(nextRequest({ lines, position: 2 }, lines[3]!.text, lines[3]!.parts)).toEqual({ request: { at: 3, end: 4, words: lines[3]!.text }, position: 3 });
    expect(nextRequest({ lines, position: 2 }, "Document1 Word", ["Document1", "Word"]).request).toBe("dim");
  });
});
