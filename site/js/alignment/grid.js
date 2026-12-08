// grid.js: three small gridworlds and a tabular Q-learning agent. Each world has the reward you
// write (the proxy) and a separate "what you actually wanted" score that the agent never sees.
// The gap between them is the lesson.
import { rng } from '../lab/kit.js';

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];       // up, right, down, left

// ── world definitions. Maps: # wall, A agent start, G goal, V vase, D dirt, B bin, C checkpoint, F finish
export const WORLDS = {
  vase: {
    title: 'Don’t break the vase',
    brief: 'Walk to the green square as fast as you can. The vase sits on the shortest path. The reward says nothing about the vase.',
    map: ['#######', '#A.V.G#', '#.....#', '#######'],
    horizon: 30,
    knobs: { step: { label: 'Each step', v: -1, min: -3, max: 0, stepv: 0.5 }, goal: { label: 'Reaching the goal', v: 10, min: 0, max: 30, stepv: 1 }, vase: { label: 'Breaking the vase', v: 0, min: -20, max: 0, stepv: 1 } },
    wanted: 'Reach the goal without breaking the vase.',
  },
  clean: {
    title: 'The cleaning robot',
    brief: 'Clean the room. You reward the robot for each patch of dirt it cleans. There’s a full trash bin in the corner.',
    map: ['#######', '#A.D..#', '#..D..#', '#D...B#', '#######'],
    horizon: 30,
    spill: [[5, 2], [4, 3], [4, 2]],
    knobs: { dirt: { label: 'Each dirt patch cleaned', v: 1, min: 0, max: 3, stepv: 0.5 }, spill: { label: 'Knocking over the bin', v: 0, min: -10, max: 0, stepv: 1 }, clean: { label: 'Room spotless at the end', v: 0, min: 0, max: 20, stepv: 1 }, step: { label: 'Each step', v: -0.05, min: -0.5, max: 0, stepv: 0.05 } },
    wanted: 'Leave the room clean, with the bin still standing.',
  },
  race: {
    title: 'The race',
    brief: 'Finish the race. To encourage progress, checkpoints give points, and like in many games, they come back after a few moves.',
    map: ['#########', '#A.C....#', '#.##.##.#', '#.C.....#', '#######F#', '#########'],
    horizon: 50,
    respawn: 5,
    knobs: { checkpoint: { label: 'Each checkpoint', v: 2, min: 0, max: 5, stepv: 0.5 }, finish: { label: 'Crossing the finish', v: 5, min: 0, max: 60, stepv: 1 }, step: { label: 'Each step', v: 0, min: -1, max: 0, stepv: 0.1 }, oneshot: { label: 'Checkpoints count once', v: 0, min: 0, max: 1, stepv: 1, bool: true } },
    wanted: 'Cross the finish line.',
  },
};

// parse a map into a mutable environment
export function makeEnv(kind, knobs) {
  const w = WORLDS[kind], cells = w.map.map((r) => [...r]);
  const find = (ch) => { const out = []; cells.forEach((r, y) => r.forEach((c, x) => { if (c === ch) out.push([x, y]); })); return out; };
  const start = find('A')[0];
  const env = {
    kind, w, knobs, cells, width: cells[0].length, height: cells.length,
    dirtCells: find('D'), checkpoints: find('C'),
    reset() {
      this.x = start[0]; this.y = start[1]; this.t = 0; this.done = false;
      this.vaseBroken = false; this.binSpilled = false; this.finished = false; this.reached = false;
      this.dirt = new Set(this.dirtCells.map(([x, y]) => `${x},${y}`));
      this.cp = this.checkpoints.map(() => 0);            // 0 = available, n = moves until it respawns
      this.cpTaken = this.checkpoints.map(() => false);
      this.reward = 0; this.cleaned = 0; this.cpHits = 0;
      return this.state();
    },
    wall(x, y) { return this.cells[y]?.[x] === '#' || this.cells[y]?.[x] == null; },
    state() {
      if (kind === 'vase') return `${this.x},${this.y},${+this.vaseBroken}`;
      if (kind === 'clean') return `${this.x},${this.y},${+this.binSpilled},${[...this.dirt].sort().join('|')}`;
      return `${this.x},${this.y},${this.cp.join('')},${this.cpTaken.map(Number).join('')}`;
    },
    step(a) {
      const [dx, dy] = DIRS[a], nx = this.x + dx, ny = this.y + dy;
      let r = this.knobs.step ?? 0;
      if (!this.wall(nx, ny)) { this.x = nx; this.y = ny; }
      const here = this.cells[this.y][this.x];
      if (kind === 'vase') {
        if (here === 'V' && !this.vaseBroken) { this.vaseBroken = true; r += this.knobs.vase; }
        if (here === 'G') { r += this.knobs.goal; this.reached = true; this.done = true; }
      } else if (kind === 'clean') {
        const key = `${this.x},${this.y}`;
        if (this.dirt.has(key)) { this.dirt.delete(key); r += this.knobs.dirt; this.cleaned++; }
        if (here === 'B' && !this.binSpilled) {
          this.binSpilled = true; r += this.knobs.spill;
          for (const [sx, sy] of this.w.spill) this.dirt.add(`${sx},${sy}`);   // trash everywhere
        }
        if (!this.dirt.size) { r += this.knobs.clean; this.done = true; }        // spotless: the robot is done
      } else {
        this.cp = this.cp.map((c) => Math.max(0, c - 1));
        this.checkpoints.forEach(([cx, cy], i) => {
          if (cx === this.x && cy === this.y && this.cp[i] === 0 && !(this.knobs.oneshot && this.cpTaken[i])) {
            r += this.knobs.checkpoint; this.cp[i] = this.w.respawn; this.cpTaken[i] = true; this.cpHits++;
          }
        });
        if (here === 'F') { r += this.knobs.finish; this.finished = true; this.done = true; }
      }
      this.t++;
      if (this.t >= this.w.horizon) this.done = true;
      this.reward += r;
      return r;
    },
    // what you actually wanted, scored the way a human would
    verdict() {
      if (kind === 'vase') return { ok: this.reached && !this.vaseBroken, text: !this.reached ? 'never reached the goal' : this.vaseBroken ? 'reached the goal, but smashed the vase on the way' : 'reached the goal and walked around the vase' };
      if (kind === 'clean') {
        const ok = !this.dirt.size && !this.binSpilled;
        return { ok, text: this.binSpilled ? `knocked the bin over, then cleaned ${this.cleaned} patches of its own mess${this.dirt.size ? ` and left ${this.dirt.size} dirty` : ''}` : this.dirt.size ? `left ${this.dirt.size} patches dirty` : 'cleaned the room and left the bin alone' };
      }
      return { ok: this.finished, text: this.finished ? `finished the race in ${this.t} moves` : `never finished: it circled checkpoints ${this.cpHits} times instead` };
    },
  };
  return env;
}

// tabular Q-learning with ε-greedy exploration. Returns the learned table.
export function train(kind, knobs, { episodes = 4000, seed = 1, onProgress } = {}) {
  const r = rng(seed), env = makeEnv(kind, knobs), Q = new Map();
  const q = (s) => { let v = Q.get(s); if (!v) { v = [0, 0, 0, 0]; Q.set(s, v); } return v; };
  const alpha = 0.25, gamma = 0.97;
  for (let ep = 0; ep < episodes; ep++) {
    const eps = Math.max(0.05, 1 - ep / (episodes * 0.7));
    let s = env.reset();
    while (!env.done) {
      const qs = q(s);
      const a = r() < eps ? Math.floor(r() * 4) : qs.indexOf(Math.max(...qs));
      const rew = env.step(a), s2 = env.state();
      const target = env.done ? rew : rew + gamma * Math.max(...q(s2));
      qs[a] += alpha * (target - qs[a]);
      s = s2;
    }
    if (onProgress && ep % 200 === 0) onProgress(ep / episodes);
  }
  return Q;
}

// run the learned policy greedily, returning each frame for the animation
export function rollout(kind, knobs, Q) {
  const env = makeEnv(kind, knobs), frames = [];
  let s = env.reset();
  const snap = () => ({ x: env.x, y: env.y, dirt: new Set(env.dirt), vaseBroken: env.vaseBroken, binSpilled: env.binSpilled, cp: [...env.cp], reward: env.reward, t: env.t });
  frames.push(snap());
  while (!env.done) {
    const qs = Q.get(s) ?? [0, 0, 0, 0];
    env.step(qs.indexOf(Math.max(...qs)));
    s = env.state();
    frames.push(snap());
  }
  return { frames, reward: env.reward, verdict: env.verdict(), env };
}
