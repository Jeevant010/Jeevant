
// Visitors run their own code, and code from shared links, on this site. It runs in
// a sandboxed frame WITHOUT allow-same-origin, so it cannot read the site's cookies,
// storage or pages. JavaScript and Python also run in a worker, so an endless loop
// can be stopped. Never add allow-same-origin to these frames.
export const SANDBOX = "allow-scripts";

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/";
const LIMIT_MS = { javascript: 5_000, python: 10_000 };
const LOAD_LIMIT_MS = 90_000;

export type LogKind = "log" | "error";
export type CaseResult = { value?: unknown; error?: string };
export type RunOutcome = { status: "done" | "error" | "timeout" | "stopped"; error?: string; results?: CaseResult[] };
export type RunRequest = {
  language: "javascript" | "python";
  code: string;
  fn?: string;
  cases?: unknown[][];
  onLog: (kind: LogKind, text: string) => void;
  onStatus: (status: "loading" | "running") => void;
};

const SHARED_WORKER = `
let left = 500;
let job = 0;
const send = (type, data) => postMessage({ job, type, ...data });
const log = (kind, text) => {
  if (left < 0) return;
  left -= 1;
  send("log", left < 0 ? { kind: "error", text: "Output stopped after 500 lines." } : { kind, text: String(text).slice(0, 4000) });
};
`;

const JS_WORKER = `${SHARED_WORKER}
const show = (value) => {
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.name + ": " + value.message;
  if (value instanceof Map) return "Map " + show([...value]);
  if (value instanceof Set) return "Set " + show([...value]);
  if (typeof value === "object" && value !== null) {
    try { return JSON.stringify(value, (key, item) => typeof item === "bigint" ? item + "n" : item === undefined ? "undefined" : item); } catch { return String(value); }
  }
  return String(value);
};
for (const name of ["log", "info", "debug", "warn", "error"]) {
  console[name] = (...items) => log(name === "error" ? "error" : "log", items.map(show).join(" "));
}
addEventListener("unhandledrejection", (event) => { event.preventDefault(); log("error", show(event.reason)); });
onmessage = async ({ data }) => {
  job = data.job;
  send("status", { status: "running" });
  try {
    const AsyncFunction = (async () => {}).constructor;
    const tail = data.fn ? "\\n;return typeof " + data.fn + " === 'function' ? " + data.fn + " : null;" : "";
    const fn = await new AsyncFunction(data.code + tail)();
    if (!data.fn) return send("done", {});
    if (!fn) return send("done", { error: "Define a function named " + data.fn + "." });
    const results = [];
    for (const args of data.cases) {
      try {
        const value = await fn(...args);
        results.push({ value: value === undefined ? undefined : JSON.parse(JSON.stringify(value) ?? "null") });
      } catch (error) { results.push({ error: show(error) }); }
    }
    send("done", { results });
  } catch (error) { send("done", { error: show(error) }); }
};
`;

const PY_WORKER = `${SHARED_WORKER}
let ready;
const load = async () => {
  importScripts("${PYODIDE}pyodide.js");
  const py = await loadPyodide({ indexURL: "${PYODIDE}" });
  py.setStdout({ batched: (text) => log("log", text) });
  py.setStderr({ batched: (text) => log("error", text) });
  return py;
};
const clean = (error) => {
  const text = String(error && error.message || error).trim();
  const at = text.indexOf('File "<exec>"');
  return at < 0 ? text : text.slice(at).replace(/File "<exec>", /g, "");
};
const HARNESS = \`
import json as _json
def _run_cases(fn, cases):
    out = []
    for case in _json.loads(cases):
        try:
            out.append({"value": _json.loads(_json.dumps(fn(*case)))})
        except Exception as error:
            out.append({"error": type(error).__name__ + ": " + str(error)})
    return _json.dumps(out)
_run_cases
\`;
onmessage = async ({ data }) => {
  job = data.job;
  left = 500;
  let py;
  send("status", { status: "loading" });
  try {
    ready = ready || load();
    py = await ready;
    await py.loadPackagesFromImports(data.code, { messageCallback: () => {} });
  } catch (error) {
    if (!py) ready = undefined;
    // A syntax error also lands here; running the code below reports it properly.
    if (!py) return send("done", { error: "Python could not be downloaded. Check your connection and try again." });
  }
  send("status", { status: "running" });
  try {
    const scope = py.toPy({ __name__: "__main__" });
    await py.runPythonAsync(data.code, { globals: scope });
    if (!data.fn) return send("done", {});
    const fn = scope.get(data.fn);
    if (typeof fn !== "function") return send("done", { error: "Define a function named " + data.fn + "." });
    const results = JSON.parse(py.runPython(HARNESS)(fn, JSON.stringify(data.cases)));
    send("done", { results });
  } catch (error) { send("done", { error: clean(error) }); }
};
`;

/** Text safe to place inside an inline script. */
function scriptString(value: string): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function frameDocument(language: "javascript" | "python"): string {
  const host = language === "python" ? "https://cdn.jsdelivr.net" : "";
  const policy = `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: ${host}; worker-src blob:; connect-src ${host || "'none'"}`;
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="${policy}"><script>
const worker = new Worker(URL.createObjectURL(new Blob([${scriptString(language === "python" ? PY_WORKER : JS_WORKER)}], { type: "text/javascript" })));
worker.onmessage = (event) => parent.postMessage(event.data, "*");
worker.onerror = (event) => { event.preventDefault(); parent.postMessage({ type: "log", kind: "error", text: event.message }, "*"); };
addEventListener("message", (event) => { if (event.source === parent) worker.postMessage(event.data); });
parent.postMessage({ type: "ready" }, "*");
</script>`;
}

/** A page preview: scripts and styles run, but it cannot load or send anything. */
export function previewDocument(code: string): string {
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'"><meta name="viewport" content="width=device-width">${code}`;
}

type Frame = { element: HTMLIFrameElement; ready: Promise<void> };

export class LabRunner {
  private frames: Partial<Record<"javascript" | "python", Frame>> = {};
  private job = 0;
  private cancel: (() => void) | null = null;

  private frame(language: "javascript" | "python"): Frame {
    const existing = this.frames[language];
    if (existing) return existing;

    const element = document.createElement("iframe");
    element.setAttribute("sandbox", SANDBOX);
    element.setAttribute("aria-hidden", "true");
    element.title = "Code sandbox";
    element.tabIndex = -1;
    element.style.display = "none";
    const ready = new Promise<void>((resolve) => {
      const listen = (event: MessageEvent) => {
        if (event.source !== element.contentWindow || event.data?.type !== "ready") return;
        window.removeEventListener("message", listen);
        resolve();
      };
      window.addEventListener("message", listen);
    });
    element.srcdoc = frameDocument(language);
    document.body.appendChild(element);
    return (this.frames[language] = { element, ready });
  }

  private discard(language: "javascript" | "python") {
    this.frames[language]?.element.remove();
    delete this.frames[language];
  }

  async run(request: RunRequest): Promise<RunOutcome> {
    this.stop();
    const { language } = request;
    // JavaScript gets a clean worker each time. Python keeps its runtime, which is slow to load.
    if (language === "javascript") this.discard("javascript");
    const { element, ready } = this.frame(language);
    const job = ++this.job;

    return new Promise<RunOutcome>((resolve) => {
      let timer = 0;
      const finish = (outcome: RunOutcome, kill: boolean) => {
        window.clearTimeout(timer);
        window.removeEventListener("message", listen);
        this.cancel = null;
        if (kill) this.discard(language);
        resolve(outcome);
      };
      const limit = (ms: number) => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => finish({ status: "timeout" }, true), ms);
      };
      const listen = (event: MessageEvent) => {
        if (event.source !== element.contentWindow) return;
        const data = event.data;
        if (!data || (data.job !== undefined && data.job !== job)) return;
        if (data.type === "log") request.onLog(data.kind === "error" ? "error" : "log", String(data.text));
        if (data.type === "status") {
          const running = data.status === "running";
          request.onStatus(running ? "running" : "loading");
          limit(running ? LIMIT_MS[language] : LOAD_LIMIT_MS);
        }
        if (data.type === "done") {
          const results = Array.isArray(data.results) ? (data.results as CaseResult[]) : undefined;
          finish(data.error ? { status: "error", error: String(data.error) } : { status: "done", results }, false);
        }
      };
      this.cancel = () => finish({ status: "stopped" }, true);
      window.addEventListener("message", listen);
      limit(LOAD_LIMIT_MS);
      void ready.then(() =>
        element.contentWindow?.postMessage({ job, code: request.code, fn: request.fn, cases: request.cases }, "*")
      );
    });
  }

  stop() {
    this.cancel?.();
  }

  dispose() {
    this.stop();
    this.discard("javascript");
    this.discard("python");
  }
}

