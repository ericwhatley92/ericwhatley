// save.js: one profile in localStorage, versioned with migrations, exportable as a gzip file with a SHA-256
// checksum. A profile that won't load is set aside (never deleted) and offered as a download.
export const FORMAT = 'failover-profile';
export const VERSION = 1;
export const KEY = 'failover:profile';
export const BROKEN_KEY = 'failover:broken';

export function fresh(now = new Date().toISOString()) {
  return { format: FORMAT, version: VERSION, createdAt: now, lessons: {}, current: null, settings: {}, terms: {} };
}

// migrations[v] turns a version-v profile into version v + 1. Never edit a shipped migration.
export const migrations = {};

export function migrate(p, table = migrations, target = VERSION) {
  let v = p.version;
  while (v < target) {
    if (!table[v]) throw new Error(`No upgrade from profile version ${v}.`);
    p = table[v](p);
    v = p.version = v + 1;
  }
  return p;
}

export function validate(p) {
  const fail = (m) => { throw new Error('This save doesn’t look right: ' + m); };
  if (!p || typeof p !== 'object') fail('not an object');
  if (p.format !== FORMAT) fail('not a FAILOVER profile');
  if (!Number.isInteger(p.version) || p.version < 1) fail('bad version');
  if (p.version > VERSION) fail(`it’s from a newer version of the game (v${p.version})`);
  if (typeof p.lessons !== 'object' || Array.isArray(p.lessons)) fail('bad lesson progress');
  for (const [id, l] of Object.entries(p.lessons)) {
    if (!/^(\d+|c)\.\d+$/.test(id)) fail('bad lesson id ' + id);
    if (!Number.isInteger(l.step) || l.step < 0 || l.step > 50) fail('bad step in ' + id);
    if (typeof l.done !== 'boolean') fail('bad done flag in ' + id);
    for (const k of ['wrong', 'nearMisses']) if (l[k] !== undefined && (!Number.isInteger(l[k]) || l[k] < 0)) fail(`bad ${k} in ${id}`);
    for (const k of ['seed', 'best']) if (l[k] !== undefined && (!Number.isInteger(l[k]) || l[k] < 0)) fail(`bad ${k} in ${id}`);
    if (l.opened !== undefined && (!Number.isInteger(l.opened) || l.opened < 0 || l.opened > 50)) fail('bad opened part in ' + id);
    if (l.reroll !== undefined && (!Array.isArray(l.reroll) || l.reroll.length > 20 || !l.reroll.every((x) => x === null || (Number.isInteger(x) && x >= 0)))) fail('bad reroll list in ' + id);
    if (l.marks !== undefined && (!Array.isArray(l.marks) || l.marks.length > 20 || !l.marks.every((x) => x === null || (Number.isInteger(x) && x >= 0 && x <= 50)))) fail('bad exam marks in ' + id);
  }
  if (p.terms !== undefined) {
    if (!p.terms || typeof p.terms !== 'object' || Array.isArray(p.terms)) fail('bad definitions list');
    for (const [k, l] of Object.entries(p.terms)) if (!/^[a-z0-9-]{1,40}$/.test(k) || !/^(\d+|c)\.\d+$/.test(String(l))) fail('bad definition entry ' + k);
  }
  if (p.sessions !== undefined && (!Number.isInteger(p.sessions) || p.sessions < 0)) fail('bad session count');
  if (p.review !== undefined) {
    if (!p.review || typeof p.review !== 'object' || Array.isArray(p.review)) fail('bad review deck');
    for (const [k, v] of Object.entries(p.review)) if (!/^[a-z0-9-]{1,40}$/.test(k) || !Array.isArray(v) || v.length !== 2 || !v.every((x) => Number.isInteger(x) && x >= 0)) fail('bad review card ' + k);
  }
  if (p.current !== null && (typeof p.current !== 'object' || !/^(\d+|c)\.\d+$/.test(p.current.lesson ?? ''))) fail('bad current lesson');
  return p;
}

export function load(storage = globalThis.localStorage) {
  const raw = storage?.getItem(KEY);
  if (!raw) return { profile: fresh(), broken: false };
  try {
    return { profile: validate(migrate(JSON.parse(raw))), broken: false };
  } catch (e) {
    storage.setItem(BROKEN_KEY, raw); // set aside, never thrown away
    return { profile: fresh(), broken: true, error: e.message };
  }
}
export function save(p, storage = globalThis.localStorage) { storage?.setItem(KEY, JSON.stringify(p)); }

async function sha256hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function exportBlob(p) {
  const body = JSON.stringify(p);
  const env = JSON.stringify({ format: FORMAT, version: VERSION, savedAt: new Date().toISOString(), checksum: await sha256hex(body), profile: body });
  return new Response(new Blob([env]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
}
export async function importBlob(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  const gz = buf[0] === 0x1f && buf[1] === 0x8b;
  const text = gz ? await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(buf);
  let env;
  try { env = JSON.parse(text); } catch { throw new Error('That file isn’t a FAILOVER save.'); }
  if (env.format !== FORMAT || typeof env.profile !== 'string') throw new Error('That file isn’t a FAILOVER save.');
  if ((await sha256hex(env.profile)) !== env.checksum) throw new Error('The file is damaged: its checksum doesn’t match.');
  return validate(migrate(JSON.parse(env.profile)));
}
