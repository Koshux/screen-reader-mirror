/**
 * CSS `text-transform` on the reading (SPEC-008). Chrome gives a screen reader the text as it is
 * shown, so "Become a member" styled `uppercase` is read, and may be spelled out, in capitals.
 * AccName 1.2 reads a text node's contents as written; CSS Text 3 notes that accessibility
 * interfaces may convey the apparent casing, and the engine does so in both modes.
 */

export type TextCase = "uppercase" | "lowercase" | "capitalize";

const CASES: ReadonlySet<string> = new Set(["uppercase", "lowercase", "capitalize"]);

/** The case keyword in a computed `text-transform`, or null. Other keywords (`full-width`) are ignored. */
export function caseOf(style: CSSStyleDeclaration | null): TextCase | null {
  const value = style?.getPropertyValue("text-transform") ?? "";
  for (const token of value.trim().toLowerCase().split(/\s+/)) {
    if (CASES.has(token)) return token as TextCase;
  }
  return null;
}

/** The nearest `lang` attribute, which decides language-specific casing (Turkish dotted İ). */
export function langOf(el: Element): string | undefined {
  for (let e: Element | null = el; e; e = e.parentElement) {
    const lang = e.getAttribute("lang");
    if (lang) return lang;
  }
  return undefined;
}

// A word, for `capitalize`, runs over letters, digits, underscores, and apostrophes, as Chrome
// treats it: "e-mail" has two words, "it's" and "über_x" one each, and "3rd" starts with a digit.
const WORD_CHAR = /[\p{L}\p{N}_'’]/u;
const FIRST_LETTERS = /(^|[^\p{L}\p{N}_'’])(\p{L})/gu;

/**
 * The text in the given case. `before` is the character in front of it ("" at the start of a
 * line): when it is part of a word, `capitalize` treats the text as continuing that word.
 */
export function applyCase(text: string, kind: TextCase | null, lang?: string, before = ""): string {
  if (!kind || text === "") return text;
  if (kind === "uppercase") return upper(text, lang);
  if (kind === "lowercase") return lower(text, lang);
  const continues = before !== "" && WORD_CHAR.test(before);
  return text.replace(FIRST_LETTERS, (match, lead: string, letter: string, offset: number) =>
    offset === 0 && lead === "" && continues ? match : lead + upper(letter, lang),
  );
}

function upper(text: string, lang: string | undefined): string {
  try {
    return lang ? text.toLocaleUpperCase(lang) : text.toUpperCase();
  } catch {
    return text.toUpperCase(); // not a language tag the runtime accepts
  }
}

function lower(text: string, lang: string | undefined): string {
  try {
    return lang ? text.toLocaleLowerCase(lang) : text.toLowerCase();
  } catch {
    return text.toLowerCase();
  }
}
