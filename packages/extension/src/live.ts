/**
 * The live NVDA view's connection (SPEC-010, ADR-0006). This is the only file in the extension
 * allowed a network call, and the only address it may use is the user's own machine,
 * 127.0.0.1: the local helper the user started with `pnpm nvda:listen`. It is called only
 * after the user chooses the live view and presses Connect.
 */

import { ABOUT, type About } from "./messages";

export interface Pairing {
  port: number;
  code: string;
}

/** How a connection ended, or failed to start. */
export type LiveEnd = "stopped" | "unreachable" | "wrong-code" | "locked" | "refused" | "lost";

export interface LiveHandlers {
  /** The helper accepted the code. `nvda` is NVDA's version when the helper could read it. */
  onOpen(nvda: string | null, sender: Sender): void;
  /**
   * One thing NVDA said: its separate announcements, in order, and what they were about when
   * the sender can tell (SPEC-014).
   */
  onSpeech(parts: string[], about?: About): void;
  /** NVDA was restarted. */
  onRestart(): void;
}

/** What the sender says of itself when it greets. */
export interface Sender {
  /** The NVDA add-on's version, or null for the terminal helper and older add-ons. */
  addon: string | null;
  /** True when it says what each utterance was about. */
  about: boolean;
}

/** Messages from the helper are small; a longer line is not one of ours. */
const MAX_LINE = 64 * 1024;
/** The helper pings every 10 seconds; silence for this long means the connection is dead. */
const SILENCE_MS = 30_000;

/** Read the pairing string the helper prints, "<port>-<code>". Spaces and case are forgiven. */
export function parsePairing(text: string): Pairing | null {
  const match = /^(\d{2,5})-([A-Z2-9]{16})$/.exec(text.replace(/\s+/g, "").toUpperCase());
  if (!match) return null;
  const port = Number(match[1]);
  return port >= 1024 && port <= 65535 ? { port, code: match[2]! } : null;
}

/** The one address this extension connects to. */
export function speechUrl(port: number): string {
  return `http://127.0.0.1:${port}/speech`;
}

/**
 * Connect to the helper and call the handlers until the connection ends or `signal` aborts.
 * Never throws; resolves with how it ended.
 */
export async function listen(
  pairing: Pairing,
  handlers: LiveHandlers,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<LiveEnd> {
  let response: Response;
  try {
    response = await request(speechUrl(pairing.port), {
      headers: { Authorization: `Bearer ${pairing.code}` },
      cache: "no-store",
      credentials: "omit",
      signal,
    });
  } catch {
    return signal.aborted ? "stopped" : "unreachable";
  }
  if (response.status === 401) return "wrong-code";
  if (response.status === 429) return "locked";
  if (!response.ok || !response.body) return "refused";

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  let opened = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let silent = false;
  const watch = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      silent = true;
      void reader.cancel();
    }, SILENCE_MS);
  };
  try {
    watch();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      watch();
      rest += decoder.decode(value, { stream: true });
      const lines = rest.split("\n");
      rest = lines.pop() ?? "";
      if (rest.length > MAX_LINE) return "refused";
      for (const line of lines) {
        const message = parseMessage(line);
        if (!message) continue;
        if (message.type === "hello") {
          opened = true;
          handlers.onOpen(message.nvda, { addon: message.addon, about: message.about });
        } else if (!opened) {
          return "refused"; // not our helper: it greets first
        } else if (message.type === "speech") {
          handlers.onSpeech(message.parts, message.about);
        } else if (message.type === "restart") {
          handlers.onRestart();
        }
      }
    }
  } catch {
    // The read failed: aborted by the user, or the helper went away.
  } finally {
    clearTimeout(timer);
  }
  if (signal.aborted) return "stopped";
  return opened || silent ? "lost" : "refused";
}

type Message =
  | { type: "hello"; nvda: string | null; addon: string | null; about: boolean }
  | { type: "speech"; parts: string[]; about?: About }
  | { type: "restart" }
  | { type: "ping" };

/** A message of the expected shape, or null. Anything else from the stream is ignored. */
function parseMessage(line: string): Message | null {
  if (line.trim() === "" || line.length > MAX_LINE) return null;
  let data: unknown;
  try {
    data = JSON.parse(line);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const m = data as Record<string, unknown>;
  if (m.type === "hello") {
    return {
      type: "hello",
      nvda: typeof m.nvda === "string" ? m.nvda.slice(0, 40) : null,
      addon: typeof m.addon === "string" && /^\d+(\.\d+){1,3}$/.test(m.addon) ? m.addon : null,
      about: m.about === true,
    };
  }
  if (m.type === "restart" || m.type === "ping") return { type: m.type };
  if (m.type === "speech" && Array.isArray(m.parts) && m.parts.every((part) => typeof part === "string")) {
    // NVDA does not speak an empty string; a sender that passes one on is tidied here. A
    // string of one space is kept: it is what NVDA says for an empty control.
    const message: Message = { type: "speech", parts: (m.parts as string[]).filter((part) => part !== "") };
    // One of the three words, or nothing: any other value is dropped, never shown.
    const about = ABOUT.find((word) => word === m.about);
    if (about) message.about = about;
    return message;
  }
  return null;
}
