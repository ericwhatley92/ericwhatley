// engine.js: the shared agent engine behind /agent-office and /agent-forum.
//
// Agents with personas take turns acting on a shared "space" (a task board, a forum). The space's
// scheduler decides who acts next and what kind of action is allowed; the model only fills in the
// words, as JSON that matches a schema. Every action becomes an event, and the space's state is
// built only by applying events. So a recorded run replays through exactly the same code as a live
// one, a run can be exported as a file, and the prompt behind any event can be rebuilt and shown.
//
// A space implements:
//   reset()                     clear state
//   apply(event)                fold one event into state (must be deterministic)
//   next()                      -> { agent, mode, target } for the next turn, or null when finished
//   prompt(agent, mode, target) -> { messages, schema, maxTokens?, temperature? }
//   agent(id)                   -> the agent object for an id
//
// An llm implements chat(messages, { schema, maxTokens, temperature, onToken, signal }) -> { text, tokens }.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Pull the first JSON object out of model output: tolerates code fences, chatter before and after,
// and output cut off mid-object (it closes open strings and braces and tries again).
export function extractJSON(text) {
  const s = String(text ?? '').replace(/```(?:json)?/gi, '');
  const start = s.indexOf('{');
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) { try { return JSON.parse(s.slice(start, i + 1)); } catch { return null; } }
  }
  try { return JSON.parse(s.slice(start).replace(/,\s*$/, '') + (inStr ? '"' : '') + '}'.repeat(depth)); } catch { return null; }
}

// Make a parsed object fit the schema well enough to use: fill missing strings, snap enums,
// trim long strings and arrays. Small models get close; this closes the gap without another call.
export function coerce(value, schema) {
  if (!schema) return value;
  if (schema.type === 'object') {
    const v = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const out = {};
    for (const [k, s] of Object.entries(schema.properties ?? {})) {
      if (v[k] === undefined && !(schema.required ?? []).includes(k)) continue;
      out[k] = coerce(v[k], s);
    }
    return out;
  }
  if (schema.type === 'array') {
    let a = Array.isArray(value) ? value : value == null ? [] : [value];
    if (schema.maxItems) a = a.slice(0, schema.maxItems);
    return a.map((x) => coerce(x, schema.items));
  }
  if (schema.enum) {
    const s = String(value ?? '').toLowerCase().trim();
    return schema.enum.find((e) => String(e).toLowerCase() === s) ?? schema.enum.find((e) => s.includes(String(e).toLowerCase())) ?? ('default' in schema ? schema.default : schema.enum[0]);
  }
  if (schema.type === 'string') {
    let s = value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value);
    s = s.trim();
    if (schema.maxLength && s.length > schema.maxLength) s = s.slice(0, schema.maxLength - 1).trimEnd() + '…';
    return s;
  }
  if (schema.type === 'integer' || schema.type === 'number') { const n = Number(value); return Number.isFinite(n) ? n : 0; }
  return value;
}

// When nothing parses, put the raw text into the schema's first string field, so the run goes on.
function fallback(raw, schema) {
  const first = Object.entries(schema?.properties ?? {}).find(([, s]) => s.type === 'string' && !s.enum);
  return first ? { [first[0]]: String(raw ?? '').replace(/[{}"]/g, '').trim() } : {};
}

export class Sim {
  constructor({ space, llm = null, onEvent = () => {}, onDraft = () => {}, onState = () => {}, gap = 350, maxTurns = 60 }) {
    Object.assign(this, { space, llm, onEvent, onDraft, onState, gap, maxTurns });
    this.events = [];
    this.running = false;
    this.ctrl = null;
    this.turns = 0;
  }

  reset() { this.stop(); this.events = []; this.turns = 0; this.space.reset(); this.onState('reset'); }

  emit(ev) {
    const e = { i: this.events.length, ...ev };
    this.events.push(e);
    this.space.apply(e);
    this.onEvent(e);
    return e;
  }

  // One live turn: ask the scheduler who's next, build the prompt, call the model, parse, emit.
  async step() {
    const next = this.space.next();
    if (!next) return null;
    const { agent, mode, target } = next;
    const p = this.space.prompt(agent, mode, target);
    this.ctrl = new AbortController();
    const signal = this.ctrl.signal;
    this.onDraft({ agent, mode, target, text: '' });
    const t0 = performance.now();
    let raw = '', action = null, tokens = 0;
    for (let tries = 0; tries < 2 && !action; tries++) {
      const res = await this.llm.chat(p.messages, {
        schema: p.schema, maxTokens: p.maxTokens ?? 500, temperature: p.temperature ?? 0.8, signal,
        onToken: (text) => this.onDraft({ agent, mode, target, text }),
      });
      if (signal.aborted) { this.onDraft(null); return null; }
      raw = res.text; tokens += res.tokens ?? 0;
      action = extractJSON(raw);
    }
    action = coerce(action ?? fallback(raw, p.schema), p.schema);
    this.onDraft(null);
    return this.emit({ type: 'act', agent: agent.id, mode, target, action, raw, ms: Math.round(performance.now() - t0), tokens, by: this.llm.label });
  }

  async run() {
    if (this.running) return;
    this.running = true; this.onState('running');
    try {
      while (this.running && this.turns < this.maxTurns) {
        const e = await this.step();
        if (!e) break;
        this.turns++;
        await sleep(this.gap);
      }
    } catch (err) {
      this.onDraft(null);
      this.emit({ type: 'error', text: String(err?.message ?? err) });
    } finally {
      this.running = false; this.onState(this.space.next() ? 'paused' : 'done');
    }
  }

  stop() { this.running = false; this.ctrl?.abort(); this.llm?.interrupt?.(); }

  // Replay recorded events through the same path, typing each action out like a live model would.
  // speed: 1 normal, 3 fast, Infinity instant. `isStopped` lets the page pause mid-replay.
  async replay(events, { speed = 1, from = 0 } = {}) {
    this.running = true; this.onState('replaying');
    for (let k = from; k < events.length && this.running; k++) {
      const ev = { ...events[k] };
      delete ev.i;
      if (ev.type === 'act' && speed !== Infinity) {
        const agent = this.space.agent(ev.agent);
        const text = ev.raw || JSON.stringify(ev.action);
        const total = Math.min(2600, 500 + text.length * 6) / speed;
        const t0 = performance.now();
        while (this.running) {
          const f = Math.min(1, (performance.now() - t0) / total);
          this.onDraft({ agent, mode: ev.mode, target: ev.target, text: text.slice(0, Math.ceil(text.length * f)) });
          if (f >= 1) break;
          await sleep(40);
        }
        this.onDraft(null);
        if (!this.running) { this.replayAt = k; break; }
      }
      this.emit(ev);
      this.replayAt = k + 1;
      if (speed !== Infinity) await sleep(this.gap / speed);
    }
    const finished = this.replayAt >= events.length;
    this.running = false; this.onState(finished ? 'done' : 'paused');
    return finished;
  }

  // The prompt behind an event, rebuilt from the state just before it. Recorded runs don't store
  // prompts; because state is built from events alone, rebuilding gives exactly what the agent saw.
  promptFor(index) {
    const ev = this.events[index];
    if (!ev || ev.type !== 'act') return null;
    const probe = this.space.clone();
    probe.reset();
    for (let k = 0; k < index; k++) probe.apply(this.events[k]);
    return probe.prompt(probe.agent(ev.agent), ev.mode, ev.target);
  }

  export(meta = {}) {
    return JSON.stringify({ app: this.space.app, version: 1, meta, events: this.events.map(({ i, ...e }) => e) }, null, 1);
  }
}

// Read a run file (exported earlier) and check it belongs to this page.
export function parseRun(text, app) {
  const d = JSON.parse(text);
  if (d.app !== app || !Array.isArray(d.events)) throw new Error(`That file isn’t an ${app} run.`);
  return d;
}

export function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
