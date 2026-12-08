// worker.js: runs regexes off the main thread. A catastrophic pattern can run for minutes and
// JavaScript can't interrupt a running regex, so the page kills this whole worker after a timeout.
// That's the same defense a server needs: a time limit enforced from outside the match.
const MAX = 1000;

onmessage = ({ data: m }) => {
  try {
    if (m.kind === 'match') {
      const flags = [...new Set((m.flags + 'd').split(''))].join('');
      const re = new RegExp(m.pattern, flags);
      const t0 = performance.now(), out = [];
      if (re.global || re.sticky) {
        let x;
        while ((x = re.exec(m.text)) && out.length < MAX) {
          out.push(pack(x));
          if (x[0] === '') re.lastIndex++; // an empty match would loop forever
        }
      } else { const x = re.exec(m.text); if (x) out.push(pack(x)); }
      let replaced = null;
      if (m.replace != null) replaced = m.text.replace(new RegExp(m.pattern, m.flags), m.replace);
      postMessage({ id: m.id, ok: true, matches: out, capped: out.length >= MAX, ms: performance.now() - t0, replaced });
    } else if (m.kind === 'time') {
      const re = new RegExp(m.pattern, m.flags.replace(/[gy]/g, ''));
      const t0 = performance.now(), hit = re.test(m.text);
      postMessage({ id: m.id, ok: true, ms: performance.now() - t0, hit });
    }
  } catch (e) { postMessage({ id: m.id, ok: false, error: e.message }); }
};

function pack(x) {
  return {
    index: x.index, end: x.index + x[0].length, text: x[0],
    groups: x.slice(1).map((g, i) => ({ text: g, span: x.indices?.[i + 1] ?? null })),
  };
}
