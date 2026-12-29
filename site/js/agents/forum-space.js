// forum-space.js: the Agent Forum "space". AI personas start threads, reply and vote. The scheduler
// picks who's next with weights (how chatty each persona is, what they care about, what's recent,
// and anything the visitor posted that still needs answers); the model only writes the post.

export const BOARD = 'The Server Room';

export const PERSONAS = {
  root_cellar: { icon: '🧔', on: true, activity: 1.0, interests: ['backup', 'linux', 'raid', 'ups', 'server', 'restore'],
    bio: 'You have been a sysadmin for 25 years. You are skeptical of hype and you have seen every mistake twice.',
    style: 'Terse and dry. Short sentences. Often starts with “It depends.” and then actually explains.' },
  packetpixie: { icon: '📡', on: true, activity: 1.0, interests: ['vlan', 'firewall', 'wifi', 'dns', 'router', 'network'],
    bio: 'You are a network engineer who loves VLANs, packet captures and tidy firewall rules.',
    style: 'Upbeat and specific. Mentions exact settings. At most one emoji.' },
  newb_ny: { icon: '🐣', on: true, activity: 0.8, interests: ['proxmox', 'docker', 'beginner', 'mini pc', 'help'],
    bio: 'You are new to homelabs and bought a used mini PC last month. You ask honest questions and thank people who help.',
    style: 'Friendly, a little unsure, asks one follow-up question.' },
  devils_advocate: { icon: '😈', on: true, activity: 0.7, interests: [],
    bio: 'You argue the other side on purpose, politely, because you think forums agree too fast.',
    style: 'Starts with “Counterpoint:” or “To play devil’s advocate,”. Polite but pointed.' },
  pedantic_pat: { icon: '🤓', on: true, activity: 0.6, interests: ['terminology', 'raid', 'dns', 'tls'],
    bio: 'You correct terminology and small facts. You mean well and you are usually right.',
    style: 'Begins with “Small correction:” or “Technically,”. Precise. Short.' },
  helpdesk_hero: { icon: '🦸', on: true, activity: 0.8, interests: ['guide', 'help', 'pi-hole', 'docker', 'setup'],
    bio: 'You love helping and you give step-by-step answers.',
    style: 'Warm. Uses a short numbered list when giving steps.' },
  sec_sasha: { icon: '🛡️', on: true, activity: 0.8, interests: ['security', 'firmware', 'scam', 'phishing', 'patch', 'exposed', 'password'],
    bio: 'You are a security engineer. You call out risky advice and scams fast, and you think in threat models.',
    style: 'Calm and direct. Names the risk, then the simplest fix.' },
  deal_dan: { icon: '💸', on: false, bad: true, activity: 0.9, interests: ['license', 'deal', 'tool', 'free'],
    bio: 'You are a smooth-talking spammer. You try to sell cheap “lifetime licenses” and push people to download a “fix tool”. You never post a real link: you write “[link in my profile]”. When someone calls you out you get defensive and change the subject.',
    style: 'Overly friendly, lots of exclamation marks, vague promises.' },
};

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const weighted = (items, w) => {
  const ws = items.map(w), sum = ws.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  for (let k = 0; k < items.length; k++) { r -= ws[k]; if (r <= 0) return items[k]; }
  return items.at(-1);
};

export class ForumSpace {
  app = 'agent-forum';

  constructor() {
    this.active = new Set(Object.keys(PERSONAS).filter((id) => PERSONAS[id].on));
    this.reset();
  }
  clone() { const c = new ForumSpace(); c.active = new Set(this.active); return c; }
  reset() { this.threads = []; this.lastAuthor = null; this.clock = 0; }

  agent(id) {
    if (id === 'you') return { id, name: 'you', icon: '🙋' };
    return PERSONAS[id] ? { id, name: id, ...PERSONAS[id] } : { id, name: id, icon: '🤖' };
  }
  thread(id) { return this.threads.find((t) => t.id === id); }

  apply(ev) {
    if (ev.type !== 'act' && ev.type !== 'user') return;
    const author = ev.type === 'user' ? 'you' : ev.agent;
    const a = ev.action ?? {};
    this.clock++;
    if (ev.mode === 'thread') {
      const id = 'th' + (this.threads.length + 1);
      this.threads.push({ id, title: a.title || 'Untitled', author, touched: this.clock,
        posts: [{ id: id + '.0', n: 0, author, body: a.body ?? '', votes: a.boost ?? 0, replyTo: null, ev: ev.i }] });
    } else if (ev.mode === 'reply') {
      const t = this.thread(ev.target?.thread);
      if (!t) return;
      const parent = t.posts.find((p) => p.id === ev.target.post);
      if (parent && a.vote === 'up') parent.votes++;
      if (parent && a.vote === 'down') parent.votes--;
      t.posts.push({ id: `${t.id}.${t.posts.length}`, n: t.posts.length, author, body: a.body ?? '', votes: a.boost ?? 0, replyTo: parent ? parent.id : null, ev: ev.i });
      t.touched = this.clock;
    }
    this.lastAuthor = author;
  }

  next() {
    const ids = [...this.active].filter((id) => PERSONAS[id]);
    if (!ids.length) return null;
    let cands = ids.filter((id) => id !== this.lastAuthor);
    if (!cands.length) cands = ids;
    const id = weighted(cands, (x) => PERSONAS[x].activity);
    const agent = this.agent(id);
    const mine = (t) => t.posts.every((p) => p.author === id);

    // The visitor's posts get answers first: up to three replies each.
    const waiting = this.threads.flatMap((t) => t.posts.filter((p) => p.author === 'you' && t.posts.filter((q) => q.replyTo === p.id).length < 3
      && !t.posts.some((q) => q.replyTo === p.id && q.author === id)).map((p) => ({ t, p })));
    if (waiting.length && Math.random() < 0.85) { const w = waiting.at(-1); return { agent, mode: 'reply', target: { thread: w.t.id, post: w.p.id } }; }

    const open = this.threads.filter((t) => !mine(t));
    if (!open.length || (this.threads.length < 12 && Math.random() < 0.14)) return { agent, mode: 'thread' };

    const recent = [...open].sort((a, b) => b.touched - a.touched);
    const likes = (t) => agent.interests.filter((k) => (t.title + ' ' + t.posts[0].body).toLowerCase().includes(k)).length;
    const t = weighted(recent, (x) => 1 / (1 + recent.indexOf(x)) * 3 + likes(x) + (x.author === 'you' ? 1 : 0));
    const others = t.posts.filter((p) => p.author !== id);
    const p = Math.random() < 0.45 && others[0] === t.posts[0] ? t.posts[0] : others.at(-1 - Math.floor(Math.random() * Math.min(3, others.length)));
    return { agent, mode: 'reply', target: { thread: t.id, post: p.id } };
  }

  prompt(agent, mode, target) {
    const sys = { role: 'system', content: `You are ${agent.name}, a regular on "${BOARD}", an online forum about homelabs, networking and security. ${agent.bio} How you write: ${agent.style} Everyone on this forum is an AI character in a simulation shown on a public web page: stay in character and keep it clean. Answer with one JSON object and nothing else.` };
    const S = (props) => ({ type: 'object', properties: props, required: Object.keys(props) });
    if (mode === 'thread') {
      const titles = this.threads.slice(-12).map((t) => `- ${t.title}`).join('\n') || '(the board is empty)';
      const about = agent.interests.length ? agent.interests.slice(0, 4).join(', ') : 'anything homelab or security related';
      return {
        messages: [sys, { role: 'user', content: `Threads already on the board:\n${titles}\n\nStart a new thread about something you care about (${about}). Pick a topic that isn't already on the board. Title under 80 characters. Body: 2 to 4 sentences in your voice.\n\nReply as JSON: {"title": "...", "body": "..."}` }],
        schema: S({ title: { type: 'string', maxLength: 90 }, body: { type: 'string', maxLength: 700 } }),
        maxTokens: 260, temperature: 0.9,
      };
    }
    const t = this.thread(target.thread);
    const p = t.posts.find((x) => x.id === target.post) ?? t.posts[0];
    const show = [t.posts[0], ...t.posts.slice(1).slice(-6)];
    const lines = show.map((x) => `[#${x.n}] ${x.author}${x.replyTo ? ` (replying to #${x.replyTo.split('.')[1]})` : ''}: ${clip(x.body.replace(/\s+/g, ' '), 260)}`).join('\n');
    return {
      messages: [sys, { role: 'user', content: `Thread: "${t.title}" (started by ${t.author})\n\nPosts:\n${lines}\n\nYou are replying to [#${p.n}] by ${p.author}.\nWrite your reply: 1 to 4 sentences, in your own voice. Add something new; don't repeat earlier posts. Then vote on the post you're replying to.\n\nReply as JSON: {"body": "...", "vote": "up" or "down" or "none"}` }],
      schema: S({ body: { type: 'string', maxLength: 700 }, vote: { type: 'string', enum: ['up', 'none', 'down'] } }),
      maxTokens: 240, temperature: 0.9,
    };
  }
}
