// Follow a text file another program is writing, line by line (SPEC-010 AC-2). Reads only.
import { closeSync, openSync, readSync, statSync } from "node:fs";
import { StringDecoder } from "node:string_decoder";

/**
 * Call `onLine` for each whole line added to the file after this call. Nothing already in the
 * file is read. The file is polled, since a watcher is not reliable on Windows for a file
 * another program keeps open. When the file gets shorter it was replaced: `onReplaced` is
 * called and reading starts again from the top of the new file. A missing file is waited for.
 *
 * @param {string} path
 * @param {(line: string) => void} onLine
 * @param {{ interval?: number, onReplaced?: () => void }} [options]
 * @returns {{ stop: () => void, poll: () => void }}
 */
export function followFile(path, onLine, options = {}) {
  const { interval = 150, onReplaced } = options;
  let offset = sizeOf(path) ?? 0;
  let existed = sizeOf(path) !== null;
  let rest = "";
  let decoder = new StringDecoder("utf8");

  const poll = () => {
    const size = sizeOf(path);
    if (size === null) return;
    if (!existed) {
      // The file appeared after we started: all of it is new.
      existed = true;
      offset = 0;
    }
    if (size < offset) {
      offset = 0;
      rest = "";
      decoder = new StringDecoder("utf8");
      onReplaced?.();
    }
    if (size === offset) return;
    let fd;
    try {
      fd = openSync(path, "r");
      const buffer = Buffer.alloc(size - offset);
      const read = readSync(fd, buffer, 0, buffer.length, offset);
      offset += read;
      rest += decoder.write(buffer.subarray(0, read));
    } catch {
      return; // locked for a moment, or gone: try again on the next poll
    } finally {
      if (fd !== undefined) closeSync(fd);
    }
    const lines = rest.split(/\r?\n/);
    rest = lines.pop() ?? ""; // an unfinished line waits for its end
    for (const line of lines) onLine(line);
  };

  const timer = setInterval(poll, interval);
  timer.unref?.();
  return { stop: () => clearInterval(timer), poll };
}

function sizeOf(path) {
  try {
    return statSync(path).size;
  } catch {
    return null;
  }
}
