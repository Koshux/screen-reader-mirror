// @vitest-environment happy-dom
/**
 * SPEC-008: text and names follow CSS text-transform, as Chrome's tree gives them to a screen
 * reader, in both modes. Each case lives in fixtures/probes/text-transform.html, which shows 0
 * differing lines against Chrome (`pnpm ax:compare`, 2026-11-30).
 */
import { describe, it, expect, afterEach } from "vitest";
import { linearize, type LinearizeOptions } from "../src/index";
import { applyCase, caseOf } from "../src/textcase";
import { loadCase } from "./probes";

const PAGE = "text-transform.html";
const pairs = (name: string, options: LinearizeOptions = {}) =>
  linearize(loadCase(PAGE, name).root, options).map((n) => [n.role, n.name]);
/** The case in both modes, which must agree (AC-7). */
function inBoth(name: string) {
  const inDefault = pairs(name);
  expect(pairs(name, { browser: "chrome" })).toEqual(inDefault);
  return inDefault;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("text runs follow text-transform (AC-1)", () => {
  it("reads each piece in its holder's case, and leaves small-caps and plain text as written", () => {
    expect(inBoth("runs")).toEqual([
      ["text", "OPENING SOON"],
      ["text", "loud words"],
      ["text", "Malta Residents"],
      ["text", "SHOWN As Written HERE"],
      ["text", "BEFOREmidAFTER"],
      ["text", "Small caps"], // font-variant is not a text transform; Chrome leaves it too
      ["text", "Plain text"],
    ]);
  });
});

describe("names built from text follow it (AC-2)", () => {
  it("cases a name from content, a label, aria-labelledby, a caption, and a legend, piece by piece", () => {
    const names = pairs("names");
    expect(names.slice(0, 10)).toEqual([
      ["link", "BECOME A MEMBER"],
      ["button", "SAVE draft"],
      ["heading", "HARM REDUCTION FIRST"],
      ["text", "EMAIL"],
      ["textbox", "EMAIL"],
      ["text", "TOTAL DUE"],
      ["textbox", "TOTAL DUE"],
      ["table", "PRICES"],
      ["caption", ""],
      ["text", "PRICES"],
    ]);
    // A row's name holds one cased cell and one plain one.
    expect(names).toContainEqual(["row", "Tea TWO"]);
    expect(names.slice(-3)).toEqual([
      ["group", "DELIVERY"],
      ["text", "DELIVERY"],
      ["textbox", "Street"],
    ]);
    // Chrome mode differs only where SPEC-006 says (no rowgroup, rows not named); the casing is the same.
    const inChrome = pairs("names", { browser: "chrome" });
    expect(inChrome.filter(([role]) => role !== "row" && role !== "rowgroup")).toEqual(
      names.filter(([role]) => role !== "row" && role !== "rowgroup"),
    );
  });
});

describe("text from an attribute stays as written (AC-3)", () => {
  it("leaves aria-label, alt, placeholder, title, and an input's value alone", () => {
    expect(inBoth("attributes")).toEqual([
      ["button", "Close panel"],
      ["link", "Logo mark HOME"], // the alt as written, the link's own text in capitals
      ["img", "Logo mark"],
      ["textbox", "Search here"],
      ["textbox", "Tip text"],
      ["button", "Send it"],
    ]);
  });
});

describe("capitalize (AC-4)", () => {
  it("raises the first letter of each word, and treats a word split across elements as one", () => {
    expect(inBoth("capitalize")).toEqual([
      ["text", "E-Mail It's O'clock 3rd Über_x (Malta) A.B"],
      ["text", "Malta Island"],
      ["heading", "Getting Started Now"],
      ["button", "Sign Into It"],
    ]);
  });

  it("applies the word rule to a piece given the character before it", () => {
    expect(applyCase("lta", "capitalize", undefined, "a")).toBe("lta");
    expect(applyCase("lta", "capitalize", undefined, " ")).toBe("Lta");
    expect(applyCase("lta", "capitalize")).toBe("Lta");
    expect(applyCase(" in", "capitalize", undefined, "n")).toBe(" In");
    expect(applyCase("Abc", null)).toBe("Abc");
  });
});

describe("language (AC-5)", () => {
  it("uses the nearest lang attribute, and the default casing for a tag it cannot use", () => {
    expect(inBoth("language")).toEqual([
      ["text", "İSTANBUL"],
      ["text", "STRASSE"],
      ["text", "PLAIN"],
    ]);
    expect(applyCase("Iğne", "lowercase", "tr")).toBe("ığne");
  });
});

describe("no style, no change (AC-6)", () => {
  it("reads text and names as written when style cannot be read", () => {
    const options: LinearizeOptions = { getComputedStyle: () => null };
    expect(pairs("runs", options).map(([, name]) => name)).toContain("Opening soon");
    expect(pairs("names", options)[0]).toEqual(["link", "Become a member"]);
  });

  it("reads only the case keywords of a computed value", () => {
    const style = (value: string) => ({ getPropertyValue: () => value }) as unknown as CSSStyleDeclaration;
    expect(caseOf(style("uppercase"))).toBe("uppercase");
    expect(caseOf(style("full-width capitalize"))).toBe("capitalize");
    expect(caseOf(style("none"))).toBeNull();
    expect(caseOf(style("full-width"))).toBeNull();
    expect(caseOf(null)).toBeNull();
  });
});
