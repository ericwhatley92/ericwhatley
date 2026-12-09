// path.js: A* over the tile map for anything that walks. Terrain sets the cost of a step; walls
// are very expensive rather than impassable, so attackers bash through when there's no way round.
// Deterministic: ties break by tile index, never by chance.
import { T, idx } from './world.js';

export const STEP = { [T.grass]: 1, [T.clay]: 1.2, [T.forest]: 1.8, [T.rock]: 2.6, [T.ore]: 2.6, [T.water]: 7 };
export const WALL_COST = 14, BUILDING_COST = 3.5;

// a tiny binary heap keyed by f, then by index
function heap() {
  const a = [];
  const less = (i, j) => a[i][0] < a[j][0] || (a[i][0] === a[j][0] && a[i][1] < a[j][1]);
  return {
    get size() { return a.length; },
    push(x) { a.push(x); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (!less(i, p)) break; [a[i], a[p]] = [a[p], a[i]]; i = p; } },
    pop() {
      const top = a[0], last = a.pop();
      if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && less(l, m)) m = l; if (r < a.length && less(r, m)) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } }
      return top;
    },
  };
}

// cost of entering a tile, given what's built where (a Map of "x,y" → building)
export function stepCost(s, x, y, built) {
  const b = built.get(y * s.map.w + x);
  if (b) return b.type === 'palisade' ? WALL_COST : b.type === 'watchtower' ? WALL_COST : BUILDING_COST;
  return STEP[s.map.t[idx(x, y)]] ?? 1;
}
export const builtIndex = (s) => { const m = new Map(); for (const b of s.b) m.set(b.y * s.map.w + b.x, b); return m; };

// returns a list of tiles [{x,y}] from start (excluded) to goal (included), or null
export function findPath(s, from, to, built = builtIndex(s), maxNodes = 30000) {
  const W = s.map.w, H = s.map.h, start = from.y * W + from.x, goal = to.y * W + to.x;
  if (start === goal) return [];
  const g = new Map([[start, 0]]), came = new Map(), open = heap(), closed = new Set();
  const h = (k) => Math.hypot((k % W) - to.x, Math.floor(k / W) - to.y);
  open.push([h(start), start]);
  let n = 0;
  while (open.size && n++ < maxNodes) {
    const [, k] = open.pop();
    if (k === goal) break;
    if (closed.has(k)) continue;
    closed.add(k);
    const x = k % W, y = Math.floor(k / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = ny * W + nx;
      if (closed.has(nk)) continue;
      const c = (g.get(k) + stepCost(s, nx, ny, built) * (dx && dy ? 1.414 : 1));
      if (c < (g.get(nk) ?? Infinity)) { g.set(nk, c); came.set(nk, k); open.push([c + h(nk), nk]); }
    }
  }
  if (!came.has(goal)) return null;
  const out = [];
  for (let k = goal; k !== start; k = came.get(k)) out.push({ x: k % W, y: Math.floor(k / W) });
  return out.reverse();
}
