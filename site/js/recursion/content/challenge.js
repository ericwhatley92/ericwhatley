// challenge.js (r12): a challenge code, in the share picture and its caption: "reach Age III in 42m", the age
// your run is in and how long it took to get there. A friend types it into Records (ui/render.js) and their goal
// line carries it; engine/sim.js checkChallenge marks it beaten. Everything is in the code: no server, nothing
// sent. Seven base-32 letters hold ((seconds × 16 + age) × 2 + cheated), and two more a checksum against typos.
// A code from a save branded a cheat (engine/save.js brand) says so wherever it shows.
const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // Crockford's: no I, L, O or U to misread
const enc = (n, len) => { let o = ''; for (let i = 0; i < len; i++) { o = A[n % 32] + o; n = Math.floor(n / 32); } return o; };
const check = (body) => { let h = 7; for (const ch of body) h = (h * 31 + ch.charCodeAt(0)) % 1021; return enc(h, 2); };
const MAX_T = 2 ** 26;   // two years of a run, more than enough
const fmt = (body) => `RC-${body.slice(0, 4)}-${body.slice(4)}${check(body)}`;

// the challenge your run sets now, or null (Age I has nothing to beat)
export function challengeOf(s) {
  const t = Math.max(1, Math.round(s.ageT ?? 0));
  if (s.age < 2 || s.age > 12 || t >= MAX_T) return null;
  const cheat = !!s.flags?.cheated;
  return { age: s.age, t, cheat, code: fmt(enc((t * 16 + s.age) * 2 + (cheat ? 1 : 0), 7)) };
}
// a code as typed (any case, spaces or dashes, O for 0, I or L for 1), or null if it isn't one
export function readChallenge(text) {
  const c = String(text ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (c.length !== 11 || !c.startsWith('RC')) return null;
  const body = c.slice(2, 9);
  if (check(body) !== c.slice(9)) return null;
  let n = 0;
  for (const ch of body) { const k = A.indexOf(ch); if (k < 0) return null; n = n * 32 + k; }
  const cheat = n % 2 === 1; n = (n - (cheat ? 1 : 0)) / 2;
  const age = n % 16, t = (n - age) / 16;
  if (age < 2 || age > 12 || t < 1 || t >= MAX_T) return null;
  return { age, t, cheat, code: fmt(body) };
}
