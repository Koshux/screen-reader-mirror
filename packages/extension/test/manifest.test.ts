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

describe("no network (AC-8)", () => {
  const NETWORK = /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|import\s*\(\s*["'`]https?:/;
  const files = (dir: string, ext: string) =>
    existsSync(join(root, dir))
      ? readdirSync(join(root, dir)).filter((f) => f.endsWith(ext)).map((f) => join(root, dir, f))
      : [];

  it("has no network call in its sources", () => {
    const sources = files("src", ".ts");
    expect(sources.length).toBeGreaterThan(5);
    for (const file of sources) expect(NETWORK.test(readFileSync(file, "utf8")), file).toBe(false);
  });

  it("has no network call in the built files, the bundled engine included", () => {
    const built = files("dist", ".js");
    expect(built.map((f) => basename(f)).sort()).toEqual(["background.js", "extract.js", "panel.js"]);
    for (const file of built) expect(NETWORK.test(readFileSync(file, "utf8")), file).toBe(false);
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
    expect(options.map((o) => o.getAttribute("value"))).toEqual(["w3c", "chrome", "nvda"]);
    expect(document.querySelector("ol#list")).not.toBeNull();
    expect(document.querySelector("#status")?.getAttribute("role")).toBe("status");
    expect(document.querySelector("#mismatch-section")?.hasAttribute("hidden")).toBe(true);
  });
});
