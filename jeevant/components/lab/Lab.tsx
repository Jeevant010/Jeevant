"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Lightbulb, Link2, Play, RotateCcw, Square } from "lucide-react";
import CodeEditor from "./CodeEditor";
import { readState, writeState } from "@/lib/client/state";
import { CHALLENGES, dailyChallenge, sameValue, starterFor, type Challenge, type ChallengeLanguage } from "@/lib/lab/challenges";
import { LabRunner, SANDBOX, previewDocument, type CaseResult, type LogKind } from "@/lib/lab/runner";
import { decodeShare, encodeShare, isLabLanguage, type LabLanguage, type SharedCode } from "@/lib/lab/share";

const SAMPLES: Record<LabLanguage, string> = {
  javascript: `// Runs on your device. Press Run, or Ctrl + Enter.
const words = "the cat sat on the mat the end".split(" ");
const counts = {};

for (const word of words) {
  counts[word] = (counts[word] ?? 0) + 1;
}

console.log(counts);
`,
  python: `# Real Python in your browser. NumPy and pandas work too.
import numpy as np

points = np.array([[0, 0], [3, 4], [6, 8]])
print("Distances:", np.linalg.norm(points, axis=1))
`,
  html: `<style>
  body { display: grid; place-items: center; min-height: 100vh; margin: 0; background: #10151c; font-family: sans-serif; }
  button { padding: 16px 28px; border: 0; border-radius: 12px; background: #9ad8bd; font-size: 18px; }
</style>

<button>Clicked 0 times</button>

<script>
  let count = 0;
  const button = document.querySelector("button");
  button.onclick = () => {
    count += 1;
    button.textContent = "Clicked " + count + " times";
  };
</script>
`,
};

const LABELS: Record<LabLanguage, string> = { javascript: "JavaScript", python: "Python", html: "HTML" };
const SOLVED_KEY = "lab.solved";
const LANGUAGE_KEY = "lab.language";

type View = { challenge: Challenge | null; language: LabLanguage; shared: boolean };
type Doc = View & { code: string };
type Log = { kind: LogKind; text: string };
type Phase = "idle" | "loading" | "running";

const draftKey = (view: View) => `lab.draft.${view.challenge?.slug ?? "playground"}.${view.language}`;

function starter(view: View): string {
  return view.challenge && view.language !== "html" ? starterFor(view.challenge, view.language) : SAMPLES[view.language];
}

function open(challenge: Challenge | null, language: LabLanguage): Doc {
  const view: View = { challenge, language: challenge && language === "html" ? "javascript" : language, shared: false };
  const draft = readState<unknown>(draftKey(view), null);
  return { ...view, code: typeof draft === "string" ? draft : starter(view) };
}

function openShared(shared: SharedCode): Doc {
  return { challenge: null, shared: true, ...shared };
}

function fromHash(): Doc | null {
  const [key, value = ""] = window.location.hash.slice(1).split("=");
  if (key === "code") {
    const shared = decodeShare(value);
    return shared && openShared(shared);
  }
  const saved = readState<unknown>(LANGUAGE_KEY, null);
  const language = isLabLanguage(saved) ? saved : "javascript";
  if (key === "playground") return open(null, language);
  const challenge = CHALLENGES.find((item) => item.slug === value);
  return key === "challenge" && challenge ? open(challenge, language) : null;
}

function readSolved(): string[] {
  const saved = readState<unknown>(SOLVED_KEY, []);
  return Array.isArray(saved) ? saved.filter((slug) => CHALLENGES.some((item) => item.slug === slug)) : [];
}

function show(value: unknown, python: boolean): string {
  if (value === undefined) return "nothing";
  if (!python) return JSON.stringify(value);
  if (value === null) return "None";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (Array.isArray(value)) return `[${value.map((item) => show(item, true)).join(", ")}]`;
  return JSON.stringify(value);
}

export default function Lab() {
  const [daily] = useState(() => dailyChallenge(Date.now()));
  const [doc, setDoc] = useState<Doc>(() => fromHash() ?? open(daily, "javascript"));
  const [solved, setSolved] = useState<string[]>(readSolved);
  const [logs, setLogs] = useState<Log[]>([]);
  const [results, setResults] = useState<CaseResult[] | null>(null);
  const [preview, setPreview] = useState<{ id: number; html: string } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [notice, setNotice] = useState("");
  const runner = useRef<LabRunner | null>(null);
  const run = useRef(0);

  const { challenge, language } = doc;
  const busy = phase !== "idle";
  const passed = challenge && results ? results.filter((item, index) => !item.error && sameValue(item.value, challenge.tests[index].expected)).length : 0;

  function display(next: Doc) {
    run.current += 1;
    runner.current?.stop();
    setDoc(next);
    setLogs([]);
    setResults(null);
    setPreview(null);
    setPhase("idle");
    setMessage("");
    setNotice("");
    setShowHint(false);
  }

  function go(nextChallenge: Challenge | null, nextLanguage: LabLanguage) {
    display(open(nextChallenge, nextLanguage));
    writeState(LANGUAGE_KEY, nextLanguage, null);
    window.history.replaceState(null, "", nextChallenge ? `#challenge=${nextChallenge.slug}` : "#playground");
  }

  useEffect(() => {
    const onHash = () => {
      const next = fromHash();
      if (next) display(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      runner.current?.dispose();
      runner.current = null;
    };
  }, []);

  function edit(code: string) {
    setDoc({ ...doc, code });
    // Someone else's shared code never replaces the visitor's own saved draft.
    if (!doc.shared) writeState(draftKey(doc), code, null);
  }

  async function start() {
    const id = ++run.current;
    setLogs([]);
    setResults(null);
    setMessage("");
    setNotice("");
    if (language === "html") {
      setPreview({ id, html: previewDocument(doc.code) });
      return;
    }
    runner.current ??= new LabRunner();
    setPhase("running");
    const outcome = await runner.current.run({
      language,
      code: doc.code,
      fn: challenge?.fn[language],
      cases: challenge?.tests.map((item) => item.args),
      onLog: (kind, text) => { if (run.current === id) setLogs((current) => [...current, { kind, text }]); },
      onStatus: (status) => { if (run.current === id) setPhase(status); },
    });
    if (run.current !== id) return;
    setPhase("idle");
    if (outcome.status === "timeout") setMessage("Stopped: this took too long. Look for a loop that never ends.");
    else if (outcome.status === "stopped") setMessage("Stopped.");
    else if (outcome.status === "error") setLogs((current) => [...current, { kind: "error", text: outcome.error ?? "Something went wrong." }]);
    else if (challenge && outcome.results) {
      setResults(outcome.results);
      const all = outcome.results.length === challenge.tests.length && outcome.results.every((item, index) => !item.error && sameValue(item.value, challenge.tests[index].expected));
      if (all && !solved.includes(challenge.slug)) {
        const next = [...solved, challenge.slug];
        setSolved(next);
        writeState(SOLVED_KEY, next, null);
      }
    } else setMessage("Finished.");
  }

  async function share() {
    const encoded = encodeShare({ language, code: doc.code });
    if (!encoded) return setNotice("This code is too long to fit in a link.");
    const url = `${window.location.origin}${window.location.pathname}#code=${encoded}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied. It contains your code.");
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  function reset() {
    if (doc.code !== starter(doc) && !window.confirm("Replace your code with the starting code?")) return;
    edit(starter(doc));
  }

  const nextUp = challenge && CHALLENGES.find((item) => !solved.includes(item.slug) && item.slug !== challenge.slug);
  const languages: LabLanguage[] = challenge ? (["javascript", "python"] satisfies ChallengeLanguage[]) : ["javascript", "python", "html"];

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside>
        <div className="grid grid-cols-2 border border-[var(--line)] text-sm" role="group" aria-label="Mode">
          <button type="button" aria-pressed={!!challenge} className="lab-tab" onClick={() => { if (!challenge) go(nextUnsolved(solved) ?? daily, language); }}>Challenges</button>
          <button type="button" aria-pressed={!challenge} className="lab-tab" onClick={() => { if (challenge) go(null, language); }}>Playground</button>
        </div>

        <p className="mt-5 flex justify-between text-sm text-[var(--muted)]">
          <span>Solved</span>
          <span className="text-[var(--paper)]">{solved.length} of {CHALLENGES.length}</span>
        </p>
        <div className="mt-2 h-1 bg-[var(--line)]" aria-hidden="true">
          <div className="h-full bg-[var(--signal)] transition-[width]" style={{ width: `${(solved.length / CHALLENGES.length) * 100}%` }} />
        </div>

        <select
          aria-label="Choose a challenge"
          className="mt-5 w-full border border-[var(--line)] bg-[var(--deep)] p-3 text-base text-[var(--paper)] lg:hidden"
          style={{ colorScheme: "dark" }}
          value={challenge?.slug ?? ""}
          onChange={(event) => go(CHALLENGES.find((item) => item.slug === event.target.value) ?? null, language)}
        >
          <option value="">Playground</option>
          {CHALLENGES.map((item) => (
            <option key={item.slug} value={item.slug}>{solved.includes(item.slug) ? "✓ " : ""}{item.title} · {item.level}{item === daily ? " · Today" : ""}</option>
          ))}
        </select>

        <ul className="mt-5 hidden border-t border-[var(--line)] lg:block">
          {CHALLENGES.map((item) => (
            <li key={item.slug}>
              <button type="button" className="lab-item" aria-current={item === challenge ? "true" : undefined} onClick={() => go(item, language)}>
                <span className="min-w-0">
                  <span className="block text-sm">{item.title}</span>
                  <span className="mt-0.5 block text-xs text-[var(--muted)]">{item.level}{item === daily ? " · Today’s pick" : ""}</span>
                </span>
                {solved.includes(item.slug) ? <Check className="h-4 w-4 shrink-0 text-[var(--signal)]" aria-label="Solved" /> : null}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div className="min-w-0">
        <section className="mb-5">
          {challenge ? (
            <>
              <p className="text-sm text-[var(--signal)]">{challenge.context} · {challenge.level}</p>
              <h2 className="mt-1 font-serif text-4xl tracking-[-0.03em]">{challenge.title}</h2>
              <p className="mt-3 max-w-3xl text-base leading-7 text-[var(--muted)]">
                {challenge.prompt.split("`").map((part, index) => (index % 2 ? <code key={index} className="lab-inline">{part}</code> : part))}
              </p>
              <p className="mt-3 break-words font-mono text-sm leading-6 text-[var(--paper)]">
                Example: {challenge.fn[language === "python" ? "python" : "javascript"]}({challenge.tests[0].args.map((arg) => show(arg, language === "python")).join(", ")}) → {show(challenge.tests[0].expected, language === "python")}
              </p>
              {showHint ? <p className="mt-3 border-l-2 border-[var(--signal)] pl-3 text-sm leading-6">{challenge.hint}</p> : null}
            </>
          ) : (
            <>
              <h2 className="font-serif text-4xl tracking-[-0.03em]">Playground</h2>
              <p className="mt-2 text-base leading-7 text-[var(--muted)]">Write anything, run it, and send the link to a friend.</p>
            </>
          )}
          {doc.shared ? (
            <p className="mt-4 border border-[var(--signal)]/50 p-3 text-sm leading-6" role="status">
              Someone shared this code with you. Read it before you run it. Your own playground draft is unchanged.
            </p>
          ) : null}
        </section>

        <div className="border border-[var(--line)] bg-[var(--deep)]">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-2">
            <div className="flex" role="group" aria-label="Language">
              {languages.map((item) => (
                <button key={item} type="button" aria-pressed={item === language} className="lab-tab" onClick={() => { if (item !== language) go(challenge, item); }}>{LABELS[item]}</button>
              ))}
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-1">
              {challenge ? <button type="button" className="lab-tool" aria-expanded={showHint} onClick={() => setShowHint(!showHint)}><Lightbulb className="h-4 w-4" /> Hint</button> : null}
              <button type="button" className="lab-tool" onClick={reset}><RotateCcw className="h-4 w-4" /> Reset</button>
              <button type="button" className="lab-tool" onClick={() => void share()}><Link2 className="h-4 w-4" /> Share</button>
              {busy ? (
                <button type="button" className="lab-run" onClick={() => runner.current?.stop()}><Square className="h-4 w-4" /> Stop</button>
              ) : (
                <button type="button" className="lab-run" onClick={() => void start()} title="Ctrl + Enter"><Play className="h-4 w-4" /> {challenge ? "Run tests" : "Run"}</button>
              )}
            </div>
          </div>
          <CodeEditor value={doc.code} language={language} onChange={edit} onRun={() => { if (!busy) void start(); }} />
        </div>
        <p className="min-h-6 pt-2 text-sm text-[var(--signal)]" role="status">{notice}</p>

        <section className="mt-2 border border-[var(--line)]" aria-label="Output">
          <div className="flex min-h-11 items-center justify-between gap-3 border-b border-[var(--line)] px-4 text-sm">
            <h3>{challenge ? "Tests" : language === "html" ? "Preview" : "Output"}</h3>
            <span aria-live="polite" className="text-[var(--muted)]">
              {phase === "loading" ? "Loading Python (the first run takes longer)…" : phase === "running" ? "Running…" : results && challenge ? `${passed} of ${challenge.tests.length} passed` : ""}
            </span>
          </div>

          {preview ? (
            <iframe key={preview.id} title="Page preview" sandbox={SANDBOX} srcDoc={preview.html} className="block h-[360px] w-full bg-white" />
          ) : null}

          {results && challenge ? (
            <>
              {passed === challenge.tests.length ? (
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--signal-soft)] px-4 py-3">
                  <p className="font-serif text-2xl">Solved.</p>
                  {nextUp ? <button type="button" className="lab-run" onClick={() => go(nextUp, language)}>Next: {nextUp.title}</button> : <p className="text-sm">You solved every challenge.</p>}
                </div>
              ) : null}
              <ol>
                {challenge.tests.map((test, index) => {
                  const result = results[index] ?? {};
                  const good = !result.error && sameValue(result.value, test.expected);
                  const python = language === "python";
                  return (
                    <li key={index} className="border-b border-[var(--line)] px-4 py-3 last:border-b-0">
                      <p className={`text-sm font-semibold ${good ? "text-[var(--signal)]" : "text-[#f09a8c]"}`}>Test {index + 1}: {good ? "passed" : "failed"}</p>
                      {good ? null : (
                        <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 break-words font-mono text-sm">
                          <dt className="text-[var(--muted)]">Input</dt><dd>{test.args.map((arg) => show(arg, python)).join(", ")}</dd>
                          <dt className="text-[var(--muted)]">Expected</dt><dd>{show(test.expected, python)}</dd>
                          <dt className="text-[var(--muted)]">{result.error ? "Error" : "Got"}</dt><dd>{result.error ?? show(result.value, python)}</dd>
                        </dl>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          ) : null}

          {logs.length ? (
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words px-4 py-3 font-mono text-sm leading-6">
              {logs.map((line, index) => <span key={index} className={`block ${line.kind === "error" ? "text-[#f09a8c]" : ""}`}>{line.text || " "}</span>)}
            </pre>
          ) : null}
          {message || (!logs.length && !results && !preview) ? (
            <p className="px-4 py-4 text-sm text-[var(--muted)]">{message || (busy ? "Working…" : challenge ? "Run the tests to check your answer." : "Run your code to see what it does.")}</p>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function nextUnsolved(solved: string[]): Challenge | undefined {
  return CHALLENGES.find((item) => !solved.includes(item.slug));
}
