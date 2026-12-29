import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { CHALLENGES, dailyChallenge, sameValue, starterFor } from "../lib/lab/challenges";
import { decodeShare, encodeShare, MAX_SHARED_CODE } from "../lib/lab/share";
import { highlight } from "../lib/lab/highlight";
import { SANDBOX } from "../lib/lab/runner";
import { JS_SOLUTIONS, PY_SOLUTIONS } from "./lab-solutions";

const pythonMissing = spawnSync("python3", ["--version"]).status !== 0;

test("every challenge can be solved in JavaScript, and its starter does not already pass", () => {
  for (const challenge of CHALLENGES) {
    const name = challenge.fn.javascript;
    const load = (code: string) => new Function(`${code}\nreturn ${name};`)() as (...args: unknown[]) => unknown;
    const passes = (code: string) =>
      challenge.tests.map((item) => sameValue(load(code)(...structuredClone(item.args)), item.expected));
    assert.ok(passes(JS_SOLUTIONS[challenge.slug]).every(Boolean), challenge.slug);
    assert.ok(passes(starterFor(challenge, "javascript")).every((ok) => !ok), `${challenge.slug} starter`);
  }
});

test("every challenge can be solved in Python", { skip: pythonMissing }, () => {
  const jobs = CHALLENGES.map((item) => ({ code: PY_SOLUTIONS[item.slug], fn: item.fn.python, cases: item.tests.map((entry) => entry.args) }));
  const script = `
import json, sys
out = []
for job in json.load(sys.stdin):
    scope = {}
    exec(job["code"], scope)
    out.append([scope[job["fn"]](*case) for case in job["cases"]])
print(json.dumps(out))`;
  const result = spawnSync("python3", ["-I", "-c", script], { input: JSON.stringify(jobs), encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const answers = JSON.parse(result.stdout) as unknown[][];
  CHALLENGES.forEach((challenge, index) => {
    assert.ok(sameValue(answers[index], challenge.tests.map((item) => item.expected)), challenge.slug);
  });
});

test("slugs are unique and the daily pick is stable within a day", () => {
  assert.equal(new Set(CHALLENGES.map((item) => item.slug)).size, CHALLENGES.length);
  assert.equal(dailyChallenge(86_400_000 * 5), dailyChallenge(86_400_000 * 6 - 1));
  assert.notEqual(dailyChallenge(86_400_000 * 5), dailyChallenge(86_400_000 * 6));
});

test("sameValue is strict about type and shape", () => {
  assert.ok(sameValue(0.1 + 0.2, 0.3));
  assert.ok(!sameValue([1, 2], [1, 2, 3]));
  assert.ok(!sameValue(1, true));
  assert.ok(!sameValue(undefined, null));
  assert.ok(!sameValue(null, 0));
});

test("share links round-trip and reject bad input", () => {
  const shared = { language: "python" as const, code: 'print("नमस्ते 👋 </script>")\n' };
  const encoded = encodeShare(shared);
  assert.match(encoded ?? "", /^[\w-]+$/);
  assert.deepEqual(decodeShare(encoded ?? ""), shared);
  assert.equal(encodeShare({ language: "html", code: "x".repeat(MAX_SHARED_CODE + 1) }), null);
  for (const bad of ["", "%%%", btoa("{}"), btoa('["ruby","x"]'), btoa('["html",5]')]) assert.equal(decodeShare(bad), null);
});

test("highlighting never changes the code", () => {
  const code = 'const a = "x // y"; // note\n`${a}` \'open\nf(1.5) /* end';
  for (const language of ["javascript", "python", "html"] as const) {
    assert.equal(highlight(code, language).map((token) => token.text).join(""), code);
  }
});

test("visitor code never shares the site's origin", () => {
  assert.equal(SANDBOX, "allow-scripts");
});
