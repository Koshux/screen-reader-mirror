// @vitest-environment happy-dom
/** SPEC-002 AC-8, AC-9: least privilege, no network, and a panel page a screen reader can use. */
import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

const root = join(__dirname, "..");
const manifest = JSON.parse(readFileSync(join(root, "public", "manifest.json"), "utf8"));

describe("the manifest (AC-8)", () => {
  it("asks for the three permissions and nothing else", () => {
    expect([...manifest.permissions].sort()).toEqual(["activeTab", "scripting", "sidePanel"]);
    const absent = [
      "host_permissions", "optional_permissions", "optional_host_permissions", "content_scripts",
      "externally_connectable", "content_security_policy",
    ];
    for (const key of absent) expect(manifest[key], key).toBeUndefined();
  });

  it("is Manifest V3 with a side panel, a module service worker, and the shortcut", () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.side_panel.default_path).toBe("panel.html");
    expect(manifest.background).toEqual({ service_worker: "background.js", type: "module" });
    expect(manifest.action.default_popup).toBeUndefined(); // a popup would stop onClicked firing
    expect(manifest.commands._execute_action.suggested_key.default).toBe("Alt+Shift+M");
  });
});

// SPEC-010 AC-8, ADR-0006: one file may connect, and only to the user's own machine.
const LIVE = "live.ts";
const ADDRESS = /\b(?:https?|wss?):\/\/[^\s"'`)]+/g;

describe("no network (AC-8)", () => {
  const NETWORK = /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|import\s*\(\s*["'`]https?:/;
  const files = (dir: string, ext: string) =>
    existsSync(join(root, dir))
      ? readdirSync(join(root, dir)).filter((f) => f.endsWith(ext)).map((f) => join(root, dir, f))
      : [];

  it("has no network call in its sources, except the one file for the local helper", () => {
    const sources = files("src", ".ts");
    expect(sources.length).toBeGreaterThan(5);
    for (const file of sources) {
      if (basename(file) === LIVE) continue;
      const source = readFileSync(file, "utf8");
      expect(NETWORK.test(source), file).toBe(false);
      expect(source.match(ADDRESS), file).toBeNull();
    }
  });

  it("connects only to 127.0.0.1 in that one file, with a single request", () => {
    const source = readFileSync(join(root, "src", LIVE), "utf8");
    expect(source.match(ADDRESS)).toEqual(["http://127.0.0.1:${port}/speech"]);
    expect(source).not.toMatch(/XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts/);
    // The request function is named once, as the default the tests replace.
    expect(source.match(/\bfetch\b/g)).toHaveLength(2); // `typeof fetch = fetch`
    expect(source.match(/\brequest\(/g)).toHaveLength(1);
  });

  it("has no network call in the built files, apart from the panel's one address", () => {
    const built = files("dist", ".js");
    expect(built.map((f) => basename(f)).sort()).toEqual(["background.js", "extract.js", "panel.js"]);
    for (const file of built) {
      const code = readFileSync(file, "utf8");
      if (basename(file) === "panel.js") {
        expect(code.match(ADDRESS)).toEqual(["http://127.0.0.1:${port}/speech"]);
        expect(code).not.toMatch(/XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts/);
      } else {
        expect(NETWORK.test(code), file).toBe(false);
      }
    }
  });

  it("loads only its own script and stylesheet in the panel page", () => {
    const html = readFileSync(join(root, "public", "panel.html"), "utf8");
    expect(html).not.toMatch(/https?:\/\//);
    expect(html.match(/<script[^>]*>/g)).toEqual(['<script src="panel.js" defer>']);
  });
});

describe("the panel page (AC-9)", () => {
  it("has a heading, a labelled mode control, a list, and a status line", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    expect(document.querySelector("h1")?.textContent).toBe("Screen Reader Mirror");
    expect(document.querySelector('label[for="mode"]')?.textContent).toBe("Reading follows");
    const options = Array.from(document.querySelectorAll("select#mode option"));
    expect(options.map((o) => o.getAttribute("value"))).toEqual(["w3c", "chrome", "nvda", "live"]);
    expect(document.querySelector("ol#list")).not.toBeNull();
    expect(document.querySelector("#status")?.getAttribute("role")).toBe("status");
    expect(document.querySelector("#mismatch-section")?.hasAttribute("hidden")).toBe(true);
  });

  it("has a live view that is hidden at first, with a labelled code field (SPEC-010 AC-5)", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    expect(document.querySelector("#live-section")?.hasAttribute("hidden")).toBe(true);
    expect(document.querySelector('label[for="pairing"]')?.textContent).toBe("Pairing code");
    expect(document.querySelector("input#pairing")?.getAttribute("autocomplete")).toBe("off");
    expect(document.querySelector("button#connect")?.textContent).toBe("Connect");
    expect(document.querySelector("button#clear")).not.toBeNull();
    // The controls sit in a bar that stays in view, with the follow switch and the full-tab button.
    for (const id of ["pairing", "connect", "pause", "clear", "follow", "popout", "outline"]) {
      expect(document.querySelector(`#live-bar #${id}`), id).not.toBeNull();
    }
    expect((document.querySelector("input#follow") as HTMLInputElement).checked).toBe(true);
    expect(readFileSync(join(root, "public", "panel.css"), "utf8")).toMatch(/\.bar\s*\{[^}]*position:\s*sticky/);
    // Pause cannot be used before there is a connection (SPEC-010 AC-9).
    expect(document.querySelector("button#pause")?.textContent).toBe("Pause");
    expect(document.querySelector("button#pause")?.hasAttribute("disabled")).toBe(true);
  });

  it("has the on-page outline switch, on at first, and a state line that is not announced (SPEC-012 AC-11)", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    const box = document.querySelector("input#outline") as HTMLInputElement;
    expect(box.checked).toBe(true);
    expect(box.closest("label")?.textContent?.trim()).toBe("Outline on the page what NVDA is reading");
    const state = document.querySelector("p#outline-state")!;
    for (let el: Element | null = state; el; el = el.parentElement) {
      expect(el.hasAttribute("aria-live"), el.tagName).toBe(false);
      expect(["status", "alert", "log", "marquee", "timer"]).not.toContain(el.getAttribute("role"));
    }
  });

  it("has the whole page view, out of reach of focus and of screen readers (SPEC-013 AC-3, AC-11)", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    const choices = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="live-view"]')).map((choice) => choice.value);
    expect(choices).toEqual(["mirror", "site", "words"]);
    const site = document.querySelector("div#site")!;
    // Inert as a whole: nothing in it is read by NVDA, under the keyboard or under the mouse.
    expect(site.hasAttribute("inert")).toBe(true);
    expect(site.hasAttribute("hidden")).toBe(true); // the first re-built page is still the default
    for (const id of ["site", "site-hint", "site-fonts"]) {
      for (let el: Element | null = document.getElementById(id); el; el = el.parentElement) {
        expect(el.hasAttribute("aria-live"), `${id} ${el.tagName}`).toBe(false);
        expect(["status", "alert", "log", "marquee", "timer"]).not.toContain(el.getAttribute("role"));
      }
    }
  });

  it("keeps the re-built page out of reach of focus and of screen readers (SPEC-011 AC-5)", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    // Real headings, links, and buttons live in it; `inert` keeps NVDA from reading its own
    // output back, and keeps the Tab key out.
    expect(document.querySelector("div#mirror")?.hasAttribute("inert")).toBe(true);
  });

  it("explains the marks on words that are not the page's, without announcing anything (SPEC-014 AC-9, AC-12)", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    const hint = document.querySelector("p#about-hint")!;
    expect(hint.textContent).toContain("Every word NVDA says is listed");
    expect(hint.textContent).toContain('"this panel" or "elsewhere"');
    for (let el: Element | null = hint; el; el = el.parentElement) {
      expect(el.hasAttribute("aria-live"), el.tagName).toBe(false);
      expect(["status", "alert", "log", "marquee", "timer"]).not.toContain(el.getAttribute("role"));
    }
    expect(document.querySelector("#live-section [tabindex]")).toBeNull();
  });

  it("has the stepping bar, hidden at first, saying the words are worked out and not heard (SPEC-014 AC-22 to AC-24)", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    const bar = document.querySelector("#reading-section #step")!;
    expect(bar.hasAttribute("hidden")).toBe(true);
    expect(bar.querySelector(".notice strong")?.textContent).toBe("Worked out from the page. Not heard.");
    expect(bar.querySelector(".notice")?.textContent).toContain("Only NVDA itself proves them.");
    expect(bar.querySelector("button#hear")?.textContent).toBe("Hear it with NVDA");
    expect(Array.from(bar.querySelectorAll("button")).map((button) => [button.id, button.getAttribute("type")])).toEqual([
      ["hear", "button"],
      ["step-previous", "button"],
      ["step-next", "button"],
    ]);
    // Before the list it steps through, and nothing in it announces itself.
    expect(bar.nextElementSibling?.id).toBe("list-heading");
    expect(bar.querySelector("[aria-live], [role=status], [role=alert]")).toBeNull();
  });

  it("gives the steps for the NVDA add-on, and keeps the pairing code (SPEC-014 AC-15, AC-20)", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    const steps = Array.from(document.querySelectorAll("#live-section #setup ol.steps li")).map((li) => li.textContent ?? "");
    expect(steps).toHaveLength(3);
    expect(steps[0]).toContain("Install the NVDA add-on");
    expect(steps[0]).toContain("GPL-2");
    expect(steps[1]).toContain("Tools, Screen Reader Mirror");
    expect(steps[2]).toContain("Paste the code here and press Connect");
    // The terminal helper and the logging level are no longer steps.
    expect(steps.join(" ")).not.toMatch(/pnpm|[Ll]ogging/);
    expect(document.querySelector("#setup")?.textContent).toContain("packages/cli");
    // Folded away only while connected; the code is still asked for, and not remembered by the browser.
    expect(document.getElementById("setup")!.hasAttribute("hidden")).toBe(false);
    expect(document.getElementById("setup-folded")!.hasAttribute("hidden")).toBe(true);
    const code = document.querySelector<HTMLInputElement>("input#pairing")!;
    expect(code.getAttribute("autocomplete")).toBe("off");
    expect(code.hasAttribute("value")).toBe(false);
  });

  it("does not make the transcript a live region, so NVDA does not read its own words back (SPEC-010 AC-6)", () => {
    document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
    const transcript = document.querySelector("ol#transcript")!;
    for (let el: Element | null = transcript; el; el = el.parentElement) {
      expect(el.hasAttribute("aria-live"), el.tagName).toBe(false);
      expect(["status", "alert", "log", "marquee", "timer"]).not.toContain(el.getAttribute("role"));
    }
  });
});
