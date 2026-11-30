#!/usr/bin/env node
// SPEC-009: turn an NVDA log into the committed recording of the reference page.
//
//   node scripts/nvda-log.mjs <nvda.log> --browser "Chrome 150" [--date 2026-11-30] [--out <file>]
//
// The log must be at NVDA's input/output level (docs/manual-checks/nvda-capture.md). That level
// also records every key the operator types, so this script keeps as little as it can: only the
// last stretch between the page's own "SRM capture start." and "SRM capture end." lines, and in
// it only what NVDA said after a Down Arrow press (and what its automatic reading said before
// the first press). Other keys are counted, never written. Nothing outside the stretch is read
// into the output. No network.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const START = "SRM capture start.";
const END = "SRM capture end.";
const here = dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUT = join(here, "..", "packages", "core", "test", "fixtures", "nvda", "nvda-reading.json");

/**
 * The spoken strings in one "Speaking [...]" log line. The list is a Python repr: quoted
 * strings are speech; anything else (LangChangeCommand, CallbackCommand, ...) is a command.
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

/** The recording in a log's text: the last complete stretch between the two marker lines. */
export function readRecording(log) {
  const rows = log.split(/\r?\n/);
  const version = /Starting NVDA version (\S+)/.exec(log)?.[1] ?? "unknown";
  const says = (row, marker) => (spokenParts(row) ?? []).some((part) => part.trim() === marker);

  let end = -1;
  for (let i = rows.length - 1; i >= 0 && end < 0; i--) if (says(rows[i], END)) end = i;
  // The page may be read more than once (a reload); the stretch is the one that reaches the end.
  let start = -1;
  for (let i = end; i >= 0 && start < 0; i--) if (says(rows[i], START)) start = i;
  if (start < 0 || end < 0) throw new Error(`no stretch from "${START}" to "${END}" in the log`);
  // The end marker is spoken once per press that reaches it; keep the first.
  for (let i = start; i < end; i++) if (says(rows[i], END)) end = i;

  const lines = [];
  let how = "say-all"; // until the first Down Arrow, NVDA is reading the page by itself
  let position = -1; // which line the cursor is on, so an Up then Down does not add a line twice
  let listening = true;
  let otherKeys = 0;
  for (let i = start; i <= end; i++) {
    const row = rows[i];
    if (row.startsWith("Input: ")) {
      const key = row.slice(row.indexOf(":", 7) + 1).trim();
      if (key === "downArrow") {
        if (how === "say-all") {
          how = "down";
          position = lines.length - 1;
        }
        position++;
        listening = true;
      } else {
        if (key === "upArrow") position--;
        else otherKeys++;
        listening = false; // speech after any other key is not a line of the reading
      }
      continue;
    }
    const parts = spokenParts(row);
    if (!parts || parts.length === 0 || !listening) continue;
    if (how === "say-all") {
      lines.push({ how, parts });
    } else if (position < lines.length) {
      // A line read again: after Up then Down, or the first press repeating where say-all stopped.
      if (lines[position].parts.join("\u0000") === parts.join("\u0000")) lines[position].how = "down";
      else lines.splice(position, lines.length - position, { how, parts });
    } else {
      lines.push({ how, parts });
    }
    if (how === "down") listening = false; // one utterance per press
  }
  // The first press speaks the line say-all stopped on; keep it once.
  for (let i = 1; i < lines.length; i++) {
    if (lines[i - 1].how === "say-all" && lines[i].how === "down" &&
        lines[i - 1].parts.join("\u0000") === lines[i].parts.join("\u0000")) {
      lines.splice(i - 1, 1);
      break;
    }
  }
  return { version, lines, otherKeys };
}

function main(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) args[argv[i].slice(2)] = argv[++i];
    else args._.push(argv[i]);
  }
  if (args._.length !== 1 || !args.browser) {
    console.error('usage: node scripts/nvda-log.mjs <nvda.log> --browser "Chrome 150" [--date YYYY-MM-DD] [--out <file>]');
    process.exit(2);
  }
  const { version, lines, otherKeys } = readRecording(readFileSync(args._[0], "utf8"));
  const recording = {
    page: "packages/core/test/fixtures/probes/nvda-reading.html",
    checkedAgainst: {
      screenReader: "NVDA",
      version,
      browser: args.browser,
      date: args.date ?? new Date().toISOString().slice(0, 10),
    },
    // how: "down" is what NVDA said for one press of the Down Arrow; "say-all" is a line its
    // automatic reading spoke before the first press.
    lines,
  };
  const out = args.out ?? DEFAULT_OUT;
  writeFileSync(out, JSON.stringify(recording, null, 2) + "\n");
  const down = lines.filter((line) => line.how === "down").length;
  console.log(`${lines.length} lines (${down} by Down Arrow), NVDA ${version}, ${otherKeys} other key presses ignored -> ${out}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
