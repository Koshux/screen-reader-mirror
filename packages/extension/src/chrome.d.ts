/**
 * The few extension API calls this package uses, declared by hand so the package needs no extra
 * dependency (SPEC-002, review point 5). Shapes follow the Chrome extension reference.
 */
export interface ChromeTab {
  id?: number;
  windowId: number;
}

export interface ScriptInjection {
  target: { tabId: number };
  files?: string[];
  func?: (...args: never[]) => unknown;
  args?: unknown[];
}

export interface ScriptingApi {
  executeScript(injection: ScriptInjection): Promise<Array<{ result?: unknown }>>;
}

export interface ActionApi {
  action: { onClicked: { addListener(listener: (tab: ChromeTab) => void): void } };
  sidePanel: { open(options: { windowId: number }): Promise<void> };
  runtime: { sendMessage(message: unknown): Promise<unknown> };
}

export interface ChromeApi extends ActionApi {
  scripting: ScriptingApi;
  tabs: {
    query(query: { active: boolean; currentWindow: boolean }): Promise<ChromeTab[]>;
    /** Opening one of the extension's own pages needs no permission. */
    create(properties: { url: string }): Promise<ChromeTab>;
    /** Fires without the "tabs" permission; it carries ids only, never an address or a title. */
    onActivated?: { addListener(listener: (info: { tabId: number; windowId: number }) => void): void };
  };
  runtime: ActionApi["runtime"] & {
    onMessage: { addListener(listener: (message: unknown) => void): void };
    getURL(path: string): string;
  };
}

declare global {
  const chrome: ChromeApi;
}
