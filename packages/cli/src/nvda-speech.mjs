// Reading NVDA's log (SPEC-009, SPEC-010). At the input/output level NVDA writes one
// "Speaking [...]" line for each thing it says. No network, no file access here.

/**
 * The spoken strings in one "Speaking [...]" log line, or null when the line is not one. The
 * list is a Python repr: quoted strings are speech; anything else (LangChangeCommand,
 * CallbackCommand, ...) is a command and is left out.
 * @param {string} line
 * @returns {string[] | null}
 */
export function spokenParts(line) {
  const open = line.indexOf("[");
  if (!line.startsWith("Speaking ") || open < 0) return null;
  const parts = [];
  let i = open + 1;
  let depth = 0;
  while (i < line.length) {
    const ch = line[i];
    if ((ch === "'" || ch === '"') && depth === 0) {
      let text = "";
      i++;
      while (i < line.length && line[i] !== ch) {
        if (line[i] === "\\") {
          const [value, length] = unescape(line, i);
          text += value;
          i += length;
        } else {
          text += line[i++];
        }
      }
      i++;
      parts.push(text);
    } else {
      // Inside a command's brackets a quoted argument is not speech.
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      else if ((ch === "'" || ch === '"') && depth > 0) {
        i++;
        while (i < line.length && line[i] !== ch) i += line[i] === "\\" ? 2 : 1;
      }
      i++;
    }
  }
  return parts;
}

function unescape(line, i) {
  const next = line[i + 1];
  if (next === "n") return ["\n", 2];
  if (next === "t") return ["\t", 2];
  if (next === "x") return [String.fromCodePoint(parseInt(line.slice(i + 2, i + 4), 16)), 4];
  if (next === "u") return [String.fromCodePoint(parseInt(line.slice(i + 2, i + 6), 16)), 6];
  return [next, 2];
}
