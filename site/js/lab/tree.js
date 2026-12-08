// tree.js: a dependency graph drawn as a collapsible tree, shared by /sbom and /deps.
// Graphs repeat nodes (many packages share a dependency) and can loop, so each node is expanded
// once, later appearances say "see above", and a loop is marked instead of followed.
// With a filter, only matching nodes and the paths that lead to them are shown, all expanded.
import { html, raw } from '../utils.js';

export function treeHTML({ roots, kids, parents, label, match = null, openDepth = 1, maxNodes = 3000 }) {
  let keep = null;
  if (match) {
    keep = new Set();
    const q = [];
    for (const id of allIds(roots, kids)) if (match(id)) { keep.add(id); q.push(id); }
    while (q.length) for (const p of parents(q.pop()) ?? []) if (!keep.has(p)) { keep.add(p); q.push(p); }
    if (!keep.size) return { html: html`<p class="muted small">Nothing matches.</p>`, shown: 0, matched: 0 };
  }
  const seen = new Set(), stack = new Set();
  let shown = 0, truncated = false;
  function node(id, depth) {
    if (shown >= maxNodes) { truncated = true; return ''; }
    shown++;
    const ch = kids(id).filter((k) => !keep || keep.has(k));
    const hit = match?.(id) ?? false;
    if (stack.has(id)) return html`<li class="tleaf">${label(id, { cycle: true, hit })}</li>`;
    if (seen.has(id) && ch.length) return html`<li class="tleaf">${label(id, { dup: true, hit })}</li>`;
    seen.add(id);
    if (!ch.length) return html`<li class="tleaf">${label(id, { hit })}</li>`;
    stack.add(id);
    const inner = ch.map((k) => node(k, depth + 1));
    stack.delete(id);
    const open = keep || depth < openDepth;
    return html`<li><details${open ? raw(' open') : ''}><summary>${label(id, { n: ch.length, hit })}</summary><ul>${inner}</ul></details></li>`;
  }
  const body = html`<ul class="dtree">${roots.filter((r) => !keep || keep.has(r)).map((r) => node(r, 0))}</ul>${truncated ? html`<p class="small muted">Stopped after ${maxNodes} rows. Search to narrow it down.</p>` : ''}`;
  return { html: body, shown, matched: keep ? [...keep].filter((id) => match(id)).length : null };
}

function allIds(roots, kids) {
  const seen = new Set(roots), q = [...roots];
  while (q.length) for (const k of kids(q.pop())) if (!seen.has(k)) { seen.add(k); q.push(k); }
  return seen;
}

// shortest path from any root to id: "why is this package here?"
export function pathTo(id, roots, kids) {
  const prev = new Map(), q = [...roots];
  roots.forEach((r) => prev.set(r, null));
  while (q.length) {
    const x = q.shift();
    if (x === id) break;
    for (const k of kids(x)) if (!prev.has(k)) { prev.set(k, x); q.push(k); }
  }
  if (!prev.has(id)) return null;
  const path = [];
  for (let x = id; x != null; x = prev.get(x)) path.unshift(x);
  return path;
}

// depth of every node from the roots (shortest), and how many nodes depend on it, directly or not
export function depths(roots, kids) {
  const d = new Map(), q = [...roots];
  roots.forEach((r) => d.set(r, 0));
  while (q.length) { const x = q.shift(); for (const k of kids(x)) if (!d.has(k)) { d.set(k, d.get(x) + 1); q.push(k); } }
  return d;
}
export function dependents(id, parents) {
  const seen = new Set(), q = [id];
  while (q.length) for (const p of parents(q.pop()) ?? []) if (!seen.has(p)) { seen.add(p); q.push(p); }
  seen.delete(id);
  return seen;
}
