export const JS_SOLUTIONS: Record<string, string> = {
  "chunk-text": `function chunkText(w, size, overlap) { const out = []; for (let i = 0; i < w.length; i += size - overlap) { out.push(w.slice(i, i + size)); if (i + size >= w.length) break; } return out; }`,
  "balanced-brackets": `function isBalanced(t) { const p = { ")": "(", "]": "[", "}": "{" }, s = []; for (const c of t) { if ("([{".includes(c)) s.push(c); else if (p[c] && s.pop() !== p[c]) return false; } return !s.length; }`,
  "retry-backoff": `function backoff(b, f, cap, n) { return Array.from({ length: n }, (_, i) => Math.min(cap, b * f ** i)); }`,
  "cosine-similarity": `function cosine(a, b) { let d = 0, x = 0, y = 0; a.forEach((v, i) => { d += v * b[i]; x += v * v; y += b[i] ** 2; }); return x && y ? d / Math.sqrt(x * y) : 0; }`,
  "merge-pair": `function mergePair(t, l, r) { const o = []; for (let i = 0; i < t.length; i++) { if (t[i] === l && t[i + 1] === r) { o.push(l + r); i++; } else o.push(t[i]); } return o; }`,
  "top-k": `function topK(s, k) { return s.map((_, i) => i).sort((a, b) => s[b] - s[a] || a - b).slice(0, k); }`,
  "stable-softmax": `function softmax(x) { const m = Math.max(...x), e = x.map(v => Math.exp(v - m)), t = e.reduce((a, b) => a + b); return e.map(v => v / t); }`,
  "merge-meetings": `function mergeMeetings(m) { const o = []; for (const [s, e] of m.sort((a, b) => a[0] - b[0])) { const l = o.at(-1); if (l && s <= l[1]) l[1] = Math.max(l[1], e); else o.push([s, e]); } return o; }`,
  "rate-limiter": `function rateLimit(t, n, p) { let q = []; return t.map(x => { q = q.filter(v => x - v < p); if (q.length >= n) return false; q.push(x); return true; }); }`,
  "grid-path": `function shortestPath(g) { const R = g.length, C = g[0].length; if (g[0][0] || g[R-1][C-1]) return -1; const q = [[0, 0, 0]]; g[0][0] = 1; for (const [r, c, d] of q) { if (r === R-1 && c === C-1) return d; for (const [a, b] of [[r+1,c],[r-1,c],[r,c+1],[r,c-1]]) if (g[a]?.[b] === 0) { g[a][b] = 1; q.push([a, b, d+1]); } } return -1; }`,
  "lru-cache": `function runCache(n, ops) { const m = new Map(), o = []; for (const [op, k, v] of ops) { if (op === "get") { if (!m.has(k)) { o.push(null); continue; } const x = m.get(k); m.delete(k); m.set(k, x); o.push(x); } else { m.delete(k); m.set(k, v); if (m.size > n) m.delete(m.keys().next().value); } } return o; }`,
  "edit-distance": `function editDistance(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j-1] + 1, p[j-1] + (a[i-1] === b[j-1] ? 0 : 1)); p = c; } return p[b.length]; }`,
};

export const PY_SOLUTIONS: Record<string, string> = {
  "chunk-text": `
def chunk_text(words, size, overlap):
    out = []
    for i in range(0, len(words), size - overlap):
        out.append(words[i:i + size])
        if i + size >= len(words):
            break
    return out`,
  "balanced-brackets": `
def is_balanced(text):
    pairs, stack = {")": "(", "]": "[", "}": "{"}, []
    for c in text:
        if c in "([{":
            stack.append(c)
        elif c in pairs and (not stack or stack.pop() != pairs[c]):
            return False
    return not stack`,
  "retry-backoff": `
def backoff(base, factor, cap, retries):
    return [min(cap, base * factor ** i) for i in range(retries)]`,
  "cosine-similarity": `
def cosine(a, b):
    size = (sum(x * x for x in a) * sum(y * y for y in b)) ** 0.5
    return sum(x * y for x, y in zip(a, b)) / size if size else 0`,
  "merge-pair": `
def merge_pair(tokens, left, right):
    out, i = [], 0
    while i < len(tokens):
        if tokens[i:i + 2] == [left, right]:
            out.append(left + right)
            i += 2
        else:
            out.append(tokens[i])
            i += 1
    return out`,
  "top-k": `
def top_k(scores, k):
    return sorted(range(len(scores)), key=lambda i: (-scores[i], i))[:k]`,
  "stable-softmax": `
from math import exp
def softmax(logits):
    e = [exp(x - max(logits)) for x in logits]
    return [x / sum(e) for x in e]`,
  "merge-meetings": `
def merge_meetings(meetings):
    out = []
    for s, e in sorted(meetings):
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e])
    return out`,
  "rate-limiter": `
def rate_limit(times, limit, period):
    kept, out = [], []
    for t in times:
        kept = [x for x in kept if t - x < period]
        out.append(len(kept) < limit)
        if out[-1]:
            kept.append(t)
    return out`,
  "grid-path": `
def shortest_path(grid):
    rows, cols = len(grid), len(grid[0])
    if grid[0][0] or grid[-1][-1]:
        return -1
    queue, seen = [(0, 0, 0)], {(0, 0)}
    for r, c, d in queue:
        if (r, c) == (rows - 1, cols - 1):
            return d
        for p in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= p[0] < rows and 0 <= p[1] < cols and p not in seen and not grid[p[0]][p[1]]:
                seen.add(p)
                queue.append((*p, d + 1))
    return -1`,
  "lru-cache": `
def run_cache(capacity, operations):
    cache, out = {}, []
    for op, key, *rest in operations:
        if op == "get":
            if key in cache:
                cache[key] = cache.pop(key)
            out.append(cache.get(key))
        else:
            cache.pop(key, None)
            cache[key] = rest[0]
            if len(cache) > capacity:
                del cache[next(iter(cache))]
    return out`,
  "edit-distance": `
def edit_distance(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[-1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]`,
};
