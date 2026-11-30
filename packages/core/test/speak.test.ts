// @vitest-environment happy-dom
/**
 * SPEC-009: `speak()` gives what NVDA says for each press of the Down Arrow. The expected lines
 * are a recording of NVDA 2026.3.1 in Chrome 158 on fixtures/probes/nvda-reading.html, read from
 * NVDA's log by scripts/nvda-log.mjs into fixtures/nvda/nvda-reading.json.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, afterEach } from "vitest";
import { linearize, speak, type SpeakOptions } from "../src/index";
import { spokenParts, readRecording } from "../../../scripts/nvda-log.mjs";
import { loadCase } from "./probes";

const PAGE = "nvda-reading.html";
const NVDA: SpeakOptions = { screenReader: "nvda" };
const recording = JSON.parse(readFileSync(join(__dirname, "fixtures", "nvda", "nvda-reading.json"), "utf8")) as {
  checkedAgainst: { screenReader: string; version: string; browser: string; date: string };
  lines: Array<{ how: "down" | "say-all"; parts: string[] }>;
};
const recorded = recording.lines.map((line) => line.parts);

/** The recorded lines from the one starting with `first` to the one starting with `last`. */
function stretch(first: string, last: string): string[][] {
  const starts = (parts: string[], word: string) => parts.some((part) => part.includes(word));
  const from = recorded.findIndex((parts) => starts(parts, first));
  const to = recorded.findIndex((parts) => starts(parts, last));
  if (from < 0 || to < from) throw new Error(`no recorded stretch from "${first}" to "${last}"`);
  return recorded.slice(from, to + 1);
}

const partsOf = (name: string) => speak(loadCase(PAGE, name).root, NVDA).lines.map((line) => line.parts);
const fragment = (html: string) => {
  document.body.innerHTML = html;
  return speak(document.body, NVDA);
};

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the result (AC-1, AC-4)", () => {
  it("returns lines over the Chrome reading order, with ranges in order", () => {
    const { root } = loadCase(PAGE, "headings");
    const spoken = speak(root, NVDA);
    expect(spoken.nodes).toEqual(linearize(root, { browser: "chrome" }));
    let at = 0;
    for (const line of spoken.lines) {
      expect(line.at).toBeGreaterThanOrEqual(at);
      expect(line.end).toBeGreaterThan(line.at);
      expect(line.end).toBeLessThanOrEqual(spoken.nodes.length);
      at = line.at;
    }
    // The three lines of the h3 all point at the one heading node.
    const h3 = spoken.nodes.findIndex((node) => node.level === 3);
    expect(spoken.lines.filter((line) => line.at === h3).map((line) => line.text)).toEqual([
      "heading level 3 OSCAR",
      "heading level 3 PAPA",
      "heading level 3 QUEBEC",
    ]);
  });

  it("gives each line as one string and as NVDA's separate announcements", () => {
    const [line] = fragment(`<p>Read <a href="#x">this</a> now.</p>`).lines;
    expect(line?.parts).toEqual(["Read ", "same page", "link", "this", " now."]);
    expect(line?.text).toBe("Read same page link this now.");
  });

  it("refuses a screen reader it has no words for", () => {
    const options = { screenReader: "jaws" } as unknown as SpeakOptions;
    expect(() => speak(document.body, options)).toThrow(RangeError);
  });

  it("names the recording it was checked against", () => {
    expect(fragment("<p>x</p>").checkedAgainst).toEqual(recording.checkedAgainst);
    expect(recording.checkedAgainst).toEqual({ screenReader: "NVDA", version: "2026.3.1", browser: "Chrome 158", date: "2026-11-30" });
  });
});

describe("the reference page against the recording (AC-2)", () => {
  it("says what NVDA said, line for line", () => {
    loadCase(PAGE, "landmarks");
    const spoken = speak(document.body, NVDA);
    expect(spoken.lines.map((line) => line.parts)).toEqual(recorded);
    expect(spoken.unrecorded).toEqual([]);
  });
});

describe("each group of rules against its stretch of the recording (AC-3)", () => {
  it("landmarks and regions (R1, R2, R4, R17)", () => {
    expect(partsOf("landmarks")).toEqual(stretch("Alpha banner", "Lima content info"));
  });

  it("headings (R3)", () => {
    expect(partsOf("headings")).toEqual(stretch("Mike heading one", "Sierra role heading"));
  });

  it("text lines, the wrap, and flex rows (R19 to R24)", () => {
    expect(partsOf("text")).toEqual(stretch("Tango short", "Baker flex one"));
  });

  it("buttons, graphics, and a clickable element (R5, R6, R7, R15)", () => {
    expect(partsOf("controls")).toEqual(stretch("Dog button", "Peter shown details"));
  });

  it("lists (R8, R17)", () => {
    // The recording's last line of this stretch starts with the exit of the list before it.
    const expected = stretch("Queen one", "Uncle definition");
    expect(partsOf("lists")).toEqual(expected);
  });

  it("separator, quote, figure, group, status, and alert (R2, R9, R16, R17)", () => {
    const expected = stretch("Victor before the separator", "Alert message text");
    expected[0] = expected[0]!.filter((part) => part !== "out of list"); // the list is outside this case
    expect(partsOf("structure")).toEqual(expected);
  });

  it("form fields (R10 to R14)", () => {
    expect(partsOf("fields")).toEqual(stretch("Apple edit", "Mango submit"));
  });
});

describe("what was not recorded (AC-3b)", () => {
  it("reads a table and tabs as their content and lists their roles", () => {
    const spoken = fragment(
      `<table><tr><th>Tea</th><td>Two</td></tr></table><div role="tablist"><div role="tab">First</div></div>`,
    );
    expect(spoken.lines.map((line) => line.text).join(" ")).toContain("Tea");
    expect(spoken.unrecorded).toEqual(expect.arrayContaining(["table", "row", "tablist", "tab"]));
  });

  it("never puts a password in the words", () => {
    const spoken = fragment(`<p><label for="p">Secret</label> <input id="p" type="password" value="hunter2"></p>`);
    expect(JSON.stringify(spoken.lines)).not.toContain("hunter2");
    expect(spoken.unrecorded).toContain("password field");
  });
});

describe("content the walk already handles", () => {
  it("leaves out hidden content and a decorative image", () => {
    const spoken = fragment(`<p>Seen <span aria-hidden="true">unseen</span><img alt="" src="x.gif"> text</p><p hidden>Gone</p>`);
    expect(spoken.lines.map((line) => line.text)).toEqual(["Seen text"]);
  });

  it("drops a list's bullet when the page removes it", () => {
    const spoken = fragment(`<style>.bare li { list-style-type: none; }</style><ul class="bare"><li>One</li></ul>`);
    expect(spoken.lines.map((line) => line.parts)).toEqual([["list", "with 1 items", "One"]]);
  });
});

describe("linearize() is unchanged (AC-5)", () => {
  it("gives the same nodes with and without the stream", () => {
    const { root } = loadCase(PAGE, "fields");
    expect(speak(root, NVDA).nodes).toEqual(linearize(root, { browser: "chrome" }));
  });
});

describe("scripts/nvda-log.mjs", () => {
  it("reads the speech in a log line and leaves commands out", () => {
    expect(spokenParts(`Speaking [LangChangeCommand ('en_GB'), 'button', "it's", 'a\\nb', CallbackCommand(name=say-all:lineReached)]`)).toEqual([
      "button",
      "it's",
      "a\nb",
    ]);
    expect(spokenParts("Input: kb(desktop):downArrow")).toBeNull();
  });

  it("keeps only Down Arrow lines inside the marked stretch", () => {
    const log = [
      "Speaking ['before the stretch']",
      "Input: kb(desktop):x",
      "Speaking ['SRM capture start.']",
      "Input: kb(desktop):downArrow",
      "Speaking ['one']",
      "Input: kb(desktop):downArrow",
      "Speaking ['two']",
      "Input: kb(desktop):q",
      "Speaking ['typed']",
      "Input: kb(desktop):upArrow",
      "Speaking ['one']",
      "Input: kb(desktop):downArrow",
      "Speaking ['two']",
      "Input: kb(desktop):downArrow",
      "Speaking ['SRM capture end.']",
      "Speaking ['after the stretch']",
    ].join("\n");
    const { lines, otherKeys } = readRecording(log);
    expect(lines.map((line) => line.parts)).toEqual([["SRM capture start."], ["one"], ["two"], ["SRM capture end."]]);
    expect(otherKeys).toBe(1);
  });
});
