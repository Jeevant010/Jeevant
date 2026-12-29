export type Level = "Easy" | "Medium" | "Hard";
export type LabTest = { args: unknown[]; expected: unknown };

export type Challenge = {
  slug: string;
  title: string;
  level: Level;
  /** Where this problem turns up in real work. */
  context: string;
  prompt: string;
  hint: string;
  fn: { javascript: string; python: string };
  params: string[];
  tests: LabTest[];
};

export const CHALLENGES: Challenge[] = [
  {
    slug: "chunk-text",
    title: "Chunk a document",
    level: "Easy",
    context: "Retrieval",
    prompt:
      "Split a list of words into chunks of `size` words, where each chunk repeats the last `overlap` words of the one before it. Stop as soon as a chunk reaches the end of the list. `overlap` is always smaller than `size`.",
    hint: "Each chunk starts size - overlap words after the previous one.",
    fn: { javascript: "chunkText", python: "chunk_text" },
    params: ["words", "size", "overlap"],
    tests: [
      { args: [["a", "b", "c", "d", "e"], 3, 1], expected: [["a", "b", "c"], ["c", "d", "e"]] },
      { args: [["a", "b", "c", "d"], 2, 0], expected: [["a", "b"], ["c", "d"]] },
      { args: [["a", "b", "c", "d"], 3, 2], expected: [["a", "b", "c"], ["b", "c", "d"]] },
      { args: [["a"], 4, 1], expected: [["a"]] },
      { args: [[], 3, 1], expected: [] },
    ],
  },
  {
    slug: "balanced-brackets",
    title: "Balanced brackets",
    level: "Easy",
    context: "Parsers",
    prompt:
      "Return true when every (, [ and { in the text is closed by the matching bracket in the right order. Ignore every other character.",
    hint: "Push each opening bracket on a stack. A closing bracket must match the top.",
    fn: { javascript: "isBalanced", python: "is_balanced" },
    params: ["text"],
    tests: [
      { args: ["fn(a[0], {b: 1})"], expected: true },
      { args: ["([)]"], expected: false },
      { args: ["((("], expected: false },
      { args: ["]"], expected: false },
      { args: ["no brackets"], expected: true },
    ],
  },
  {
    slug: "retry-backoff",
    title: "Retry with backoff",
    level: "Easy",
    context: "Reliability",
    prompt:
      "Return the wait before each retry. The first wait is `base`, each one after is `factor` times longer, and none may exceed `cap`. Return exactly `retries` numbers.",
    hint: "Wait number i is min(cap, base * factor to the power i).",
    fn: { javascript: "backoff", python: "backoff" },
    params: ["base", "factor", "cap", "retries"],
    tests: [
      { args: [100, 2, 1000, 5], expected: [100, 200, 400, 800, 1000] },
      { args: [50, 3, 10000, 3], expected: [50, 150, 450] },
      { args: [500, 2, 300, 2], expected: [300, 300] },
      { args: [100, 2, 1000, 0], expected: [] },
    ],
  },
  {
    slug: "cosine-similarity",
    title: "Cosine similarity",
    level: "Easy",
    context: "Embeddings",
    prompt:
      "Return the cosine similarity of two vectors of equal length: their dot product divided by the product of their lengths. If either vector is all zeros, return 0.",
    hint: "One loop can collect the dot product and both squared lengths.",
    fn: { javascript: "cosine", python: "cosine" },
    params: ["a", "b"],
    tests: [
      { args: [[1, 0], [1, 0]], expected: 1 },
      { args: [[1, 0], [0, 1]], expected: 0 },
      { args: [[1, 2, 3], [-1, -2, -3]], expected: -1 },
      { args: [[3, 4], [4, 3]], expected: 0.96 },
      { args: [[0, 0], [1, 1]], expected: 0 },
    ],
  },
  {
    slug: "merge-pair",
    title: "Merge a token pair",
    level: "Easy",
    context: "Tokenizers",
    prompt:
      "One step of byte-pair encoding: replace each place where `left` is directly followed by `right` with the two joined into one token. Scan from left to right, and never use a token twice.",
    hint: "When a pair matches, add the joined token and skip two places.",
    fn: { javascript: "mergePair", python: "merge_pair" },
    params: ["tokens", "left", "right"],
    tests: [
      { args: [["l", "o", "w", "l", "o"], "l", "o"], expected: ["lo", "w", "lo"] },
      { args: [["a", "a", "a"], "a", "a"], expected: ["aa", "a"] },
      { args: [["x", "y"], "y", "x"], expected: ["x", "y"] },
      { args: [[], "a", "b"], expected: [] },
    ],
  },
  {
    slug: "top-k",
    title: "Top K results",
    level: "Medium",
    context: "Search",
    prompt:
      "Return the positions of the `k` highest scores, best first. When two scores are equal, the earlier position wins. If k is larger than the list, return every position.",
    hint: "Sort the positions, not the scores, and break ties by position.",
    fn: { javascript: "topK", python: "top_k" },
    params: ["scores", "k"],
    tests: [
      { args: [[0.1, 0.9, 0.5], 2], expected: [1, 2] },
      { args: [[3, 7, 7, 1], 3], expected: [1, 2, 0] },
      { args: [[10, 9, 100], 3], expected: [2, 0, 1] },
      { args: [[5], 4], expected: [0] },
      { args: [[1, 2], 0], expected: [] },
    ],
  },
  {
    slug: "stable-softmax",
    title: "Stable softmax",
    level: "Medium",
    context: "Neural networks",
    prompt:
      "Turn a list of numbers into probabilities that add up to 1, using softmax. It must also work for very large inputs, where a direct exponential overflows.",
    hint: "Subtract the largest value from every input first. The answer does not change.",
    fn: { javascript: "softmax", python: "softmax" },
    params: ["logits"],
    tests: [
      { args: [[0, 0]], expected: [0.5, 0.5] },
      { args: [[1, 2, 3]], expected: [0.09003057, 0.24472847, 0.66524096] },
      { args: [[1000, 1000]], expected: [0.5, 0.5] },
      { args: [[-2000, 0]], expected: [0, 1] },
    ],
  },
  {
    slug: "merge-meetings",
    title: "Merge meetings",
    level: "Medium",
    context: "Calendars",
    prompt:
      "Given meetings as [start, end] pairs in any order, return the busy blocks in order. Meetings that overlap or touch become one block.",
    hint: "Sort by start, then either extend the last block or start a new one.",
    fn: { javascript: "mergeMeetings", python: "merge_meetings" },
    params: ["meetings"],
    tests: [
      { args: [[[9, 10], [13, 14], [9, 11]]], expected: [[9, 11], [13, 14]] },
      { args: [[[9, 10], [10, 12]]], expected: [[9, 12]] },
      { args: [[[100, 110], [20, 30], [3, 9]]], expected: [[3, 9], [20, 30], [100, 110]] },
      { args: [[[1, 10], [2, 3]]], expected: [[1, 10]] },
      { args: [[]], expected: [] },
    ],
  },
  {
    slug: "rate-limiter",
    title: "Rate limiter",
    level: "Medium",
    context: "Backend",
    prompt:
      "Requests arrive at the given times, in order. Allow one only if fewer than `limit` requests were allowed in the last `period` seconds. A request exactly `period` seconds old no longer counts, and blocked requests never count. Return true or false for each.",
    hint: "Keep a queue of allowed times and drop the ones that have expired.",
    fn: { javascript: "rateLimit", python: "rate_limit" },
    params: ["times", "limit", "period"],
    tests: [
      { args: [[0, 1, 2, 10], 2, 10], expected: [true, true, false, true] },
      { args: [[0, 5, 9, 11], 1, 10], expected: [true, false, false, true] },
      { args: [[1, 1, 1], 2, 1], expected: [true, true, false] },
      { args: [[], 3, 60], expected: [] },
    ],
  },
  {
    slug: "grid-path",
    title: "Shortest path on a grid",
    level: "Medium",
    context: "Game AI",
    prompt:
      "Move from the top-left to the bottom-right of a grid, one step up, down, left or right at a time. 0 is open and 1 is a wall. Return the fewest steps, or -1 if there is no way through.",
    hint: "Breadth-first search reaches each cell by its shortest route first.",
    fn: { javascript: "shortestPath", python: "shortest_path" },
    params: ["grid"],
    tests: [
      { args: [[[0, 0], [0, 0]]], expected: 2 },
      { args: [[[0, 1, 0], [0, 1, 0], [0, 0, 0]]], expected: 4 },
      { args: [[[0, 0, 0], [1, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 0]]], expected: 10 },
      { args: [[[0, 1], [1, 0]]], expected: -1 },
      { args: [[[1]]], expected: -1 },
      { args: [[[0]]], expected: 0 },
    ],
  },
  {
    slug: "lru-cache",
    title: "LRU cache",
    level: "Hard",
    context: "Caching",
    prompt:
      "Run a list of operations on a cache that holds `capacity` items. [\"put\", key, value] stores a value, and [\"get\", key] reads one. When the cache is full, remove the item that was used least recently; both get and put count as use. Return the result of every get, with null (None in Python) for a missing key.",
    hint: "A Map in JavaScript and a dict in Python remember insertion order. Remove and add again to mark an item as used.",
    fn: { javascript: "runCache", python: "run_cache" },
    params: ["capacity", "operations"],
    tests: [
      { args: [2, [["put", "a", 1], ["put", "b", 2], ["get", "a"], ["put", "c", 3], ["get", "b"], ["get", "a"]]], expected: [1, null, 1] },
      { args: [1, [["put", "a", 1], ["put", "a", 5], ["get", "a"]]], expected: [5] },
      { args: [2, [["put", "a", 1], ["put", "b", 2], ["put", "a", 3], ["put", "c", 4], ["get", "b"], ["get", "a"]]], expected: [null, 3] },
      { args: [2, [["get", "x"]]], expected: [null] },
      { args: [1, [["put", "a", 0], ["get", "a"]]], expected: [0] },
    ],
  },
  {
    slug: "edit-distance",
    title: "Edit distance",
    level: "Hard",
    context: "Evaluation",
    prompt:
      "Return the fewest single-character inserts, deletes or replacements that turn `a` into `b`. It should stay fast for words of a few dozen letters.",
    hint: "Build a table where each cell depends on the ones to its left, above, and diagonally above.",
    fn: { javascript: "editDistance", python: "edit_distance" },
    params: ["a", "b"],
    tests: [
      { args: ["kitten", "sitting"], expected: 3 },
      { args: ["", "abc"], expected: 3 },
      { args: ["same", "same"], expected: 0 },
      { args: ["flaw", "lawn"], expected: 2 },
      { args: ["retrieval augmented generation", "retrieval augmented evaluation"], expected: 5 },
    ],
  },
];

export type ChallengeLanguage = "javascript" | "python";

export function starterFor(challenge: Challenge, language: ChallengeLanguage): string {
  const name = challenge.fn[language];
  const params = challenge.params.join(", ");
  return language === "python"
    ? `def ${name}(${params}):\n    # Write your answer here\n    pass\n`
    : `function ${name}(${params}) {\n  // Write your answer here\n}\n`;
}

/** Everyone gets the same challenge on the same UTC day. */
export function dailyChallenge(now: number): Challenge {
  return CHALLENGES[Math.floor(now / 86_400_000) % CHALLENGES.length];
}

/** Structural equality with a tolerance, so floating-point answers can pass. */
export function sameValue(actual: unknown, expected: unknown): boolean {
  if (typeof actual === "number" && typeof expected === "number") {
    return actual === expected || Math.abs(actual - expected) <= 1e-6;
  }
  if (Array.isArray(actual) && Array.isArray(expected)) {
    return actual.length === expected.length && actual.every((item, index) => sameValue(item, expected[index]));
  }
  return actual === expected;
}
