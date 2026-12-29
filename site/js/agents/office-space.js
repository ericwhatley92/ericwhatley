// office-space.js: the Agent Office "space". A manager splits a goal into tasks, workers do them,
// an optional critic sends weak work back once, and the manager writes the final deliverable.
// The scheduler here is fixed and simple on purpose: small models can't plan reliably, so the
// structure lives in code and each model call only has to write one piece.

export const ROLES = {
  manager: { name: 'Morgan', title: 'Manager', icon: '🧭', persona: 'You lead the team. You break goals into clear, concrete tasks and pull the team’s work together into one tight result.' },
  researcher: { name: 'Riley', title: 'Researcher', icon: '🔎', persona: 'You find facts, options, numbers and trade-offs. When you can’t be sure of a number, you give a range and say what you’d check.' },
  writer: { name: 'Sam', title: 'Writer', icon: '✍️', persona: 'You write clear, warm, plain copy. Short sentences. No buzzwords.' },
  analyst: { name: 'Quinn', title: 'Analyst', icon: '📊', persona: 'You work with numbers: budgets, costs, break-even points and the metrics to watch. You show your arithmetic.' },
  engineer: { name: 'Dev', title: 'Engineer', icon: '🛠️', persona: 'You think about how things actually get built and run: tools, steps, timelines, what breaks.' },
  designer: { name: 'Ari', title: 'Designer', icon: '🎨', persona: 'You think about what people see and feel: names, layout, look, and the experience step by step.' },
  security: { name: 'Sasha', title: 'Security', icon: '🛡️', persona: 'You look for threats, privacy problems and abuse, and suggest the simplest control that fixes each.' },
  skeptic: { name: 'Jules', title: 'Skeptic', icon: '🤨', persona: 'You look for what could go wrong: weak assumptions, risks, and the thing everyone is avoiding saying.' },
  critic: { name: 'Casey', title: 'Critic', icon: '🧐', persona: 'You review teammates’ work honestly. You approve work that is good enough and send back work that is vague, wrong or missing something, with one specific fix.' },
};

export const MAX_REVISIONS = 1;
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const SYS = (r) => `You are ${r.name}, the ${r.title} on a small team of AI agents. ${r.persona} Be concrete and brief. Answer with one JSON object and nothing else.`;

export class OfficeSpace {
  app = 'agent-office';

  constructor() { this.reset(); }
  clone() { return new OfficeSpace(); }

  reset() {
    this.goal = ''; this.team = []; this.tasks = []; this.notes = [];
    this.planned = false; this.deliverable = null; this.started = false;
  }

  agent(id) { return ROLES[id] ? { id, ...ROLES[id] } : { id, name: id, title: '', icon: '🤖', persona: '' }; }
  get workers() { return this.team.filter((id) => id !== 'manager' && id !== 'critic'); }
  get hasCritic() { return this.team.includes('critic'); }
  task(id) { return this.tasks.find((t) => t.id === id); }

  apply(ev) {
    if (ev.type === 'start') { this.reset(); this.started = true; this.goal = ev.goal; this.team = ['manager', ...ev.team.filter((r) => r !== 'manager' && ROLES[r])]; return; }
    if (ev.type === 'user') { this.notes.push(ev.text); return; }
    if (ev.type !== 'act') return;
    const a = ev.action;
    if (ev.mode === 'plan') {
      const w = this.workers.length ? this.workers : ['manager'];
      (a.tasks ?? []).filter((t) => t.title).slice(0, 5).forEach((t, k) => {
        const owner = w.includes(t.owner) ? t.owner : w[k % w.length];
        this.tasks.push({ id: 't' + (k + 1), title: t.title, owner, status: 'todo', output: '', feedback: '', revisions: 0 });
      });
      if (!this.tasks.length) this.tasks.push({ id: 't1', title: this.goal, owner: w[0], status: 'todo', output: '', feedback: '', revisions: 0 });
      this.planned = true;
    } else if (ev.mode === 'work') {
      const t = this.task(ev.target);
      if (t) { t.output = a.output; t.status = this.hasCritic ? 'review' : 'done'; }
    } else if (ev.mode === 'review') {
      const t = this.task(ev.target);
      if (!t) return;
      if (a.verdict === 'revise' && t.revisions < MAX_REVISIONS) { t.status = 'todo'; t.feedback = a.feedback; t.revisions++; }
      else { t.status = 'done'; t.review = a.feedback; }
    } else if (ev.mode === 'finish') {
      this.deliverable = a.deliverable;
    }
  }

  next() {
    if (!this.started || this.deliverable != null) return null;
    const ag = (id) => this.agent(id);
    if (!this.planned) return { agent: ag('manager'), mode: 'plan' };
    const rev = this.tasks.find((t) => t.status === 'review');
    if (rev) return { agent: ag('critic'), mode: 'review', target: rev.id };
    const todo = this.tasks.find((t) => t.status === 'todo');
    if (todo) return { agent: ag(todo.owner), mode: 'work', target: todo.id };
    return { agent: ag('manager'), mode: 'finish' };
  }

  // What each agent sees: its persona, the goal, any client notes, and a short slice of the board.
  prompt(agent, mode, target) {
    const head = `Team goal: ${this.goal}` + (this.notes.length ? `\nNotes from the client: ${this.notes.map((n) => '"' + n + '"').join(' ')}` : '');
    const done = (except) => this.tasks.filter((t) => t.output && t.id !== except).map((t) => `- ${t.title} (${ROLES[t.owner]?.name ?? t.owner}): ${clip(t.output.replace(/\s+/g, ' '), 320)}`).join('\n') || '(nothing yet)';
    const S = (props, req = Object.keys(props)) => ({ type: 'object', properties: props, required: req });
    const sys = { role: 'system', content: SYS(agent) };

    if (mode === 'plan') {
      const ids = this.workers.length ? this.workers : ['manager'];
      const members = ids.map((id) => `- ${id}: ${ROLES[id].name}, ${ROLES[id].title}. ${ROLES[id].persona}`).join('\n');
      return {
        messages: [sys, { role: 'user', content: `${head}\n\nTeam members you can assign (use the id before the colon):\n${members}\n\nBreak the goal into 3 to 5 tasks with one owner each. Each title is one short, specific instruction. Give every member at least one task that fits their role.\n\nReply as JSON: {"note": "one sentence to the team", "tasks": [{"title": "...", "owner": "${ids[0]}"}]}` }],
        schema: S({ note: { type: 'string', maxLength: 240 }, tasks: { type: 'array', maxItems: 5, items: S({ title: { type: 'string', maxLength: 140 }, owner: { type: 'string', enum: ids, default: '' } }) } }),
        maxTokens: 400,
      };
    }
    if (mode === 'work') {
      const t = this.task(target);
      const redo = t.feedback ? `\n\nYour last attempt was sent back. Reviewer said: "${t.feedback}"\nYour last attempt:\n${t.output}\nFix exactly what the reviewer asked.` : '';
      return {
        messages: [sys, { role: 'user', content: `${head}\n\nYour task: ${t.title}${redo}\n\nWhat teammates have finished so far:\n${done(t.id)}\n\nWrite your result for this task in 60 to 150 words. Use short lines or a dash list if it helps. Don’t repeat teammates’ work.\n\nReply as JSON: {"output": "your result", "note": "one short sentence to the team"}` }],
        schema: S({ output: { type: 'string', maxLength: 1400 }, note: { type: 'string', maxLength: 200 } }),
        maxTokens: 450,
      };
    }
    if (mode === 'review') {
      const t = this.task(target);
      const last = t.revisions >= MAX_REVISIONS ? ' This is already a revision, so approve unless it is clearly wrong.' : '';
      return {
        messages: [sys, { role: 'user', content: `${head}\n\nTask: ${t.title} (by ${ROLES[t.owner]?.name})\nTheir work:\n${t.output}\n\nApprove it if it does the task well enough. Send it back only if it is vague, wrong or missing something important, and say the one fix you want.${last}\n\nReply as JSON: {"verdict": "approve" or "revise", "feedback": "one or two sentences"}` }],
        schema: S({ verdict: { type: 'string', enum: ['approve', 'revise'] }, feedback: { type: 'string', maxLength: 300 } }),
        maxTokens: 160, temperature: 0.5,
      };
    }
    return {
      messages: [sys, { role: 'user', content: `${head}\n\nThe team’s finished work:\n${done()}\n\nWrite the final deliverable for the goal: combine the team’s work into one clear result of 120 to 250 words, with short headings or dash lists. Keep the best specifics; drop repetition.\n\nReply as JSON: {"deliverable": "...", "note": "one sentence wrap-up for the team"}` }],
      schema: S({ deliverable: { type: 'string', maxLength: 2400 }, note: { type: 'string', maxLength: 200 } }),
      maxTokens: 700,
    };
  }
}
