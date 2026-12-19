// si.js: after the decree (the start of the Superintelligence Age), the world slowly stops saying "AI" and starts
// saying "SI". Each "AI" in a text flips on its own, at a point fixed by the words just before it, so a
// line changes word by word over SI_SPAN of play and never flickers back. UI only; the engine records
// when the decree happened (s.stats.siAt). Company names like ClosedAI keep their spelling, and so does a quoted “AI”.
export const SI_SPAN = 2 * 3600;
// accept the order (siPick 'now') and it's SI everywhere at once; put it off ('later') and it creeps in anyway
export const siFrac = (s) => (s.stats.siAt == null ? 0 : s.stats.siPick === 'now' ? 1 : Math.min(1, Math.max(0, (s.playT - s.stats.siAt) / SI_SPAN)));
// which ask of the decree (content/decree.js) is due now, or -1: the first as soon as it's signed; after each no,
// the next once the drift has gone its `at` of the way and ASK_GAP has passed; none once the drift is done,
// except the very last (yes only), which always follows the last no
export function siAsk(s, asks, gap) {
  const st = s.stats;
  if (st.siAt == null || st.siPick === 'now') return -1;
  if (!st.siPick) return 0;
  const k = st.siNo ?? 1, f = (s.playT - st.siAt) / SI_SPAN;
  if (k >= asks.length || (f >= 1 && asks[k].no)) return -1;   // the last ask, yes only, comes regardless
  return f >= asks[k].at && s.playT - (st.siNoAt ?? st.siAt) >= gap ? k : -1;
}
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) / 4294967296;
}
// a quoted “AI” is the word itself (the decree's own headlines: “AI” will now be called “SI”), so it stays
const OPEN = '“"‘\'', CLOSE = '”"’\'';
const quoted = (str, off) => OPEN.includes(str[off - 1]) && CLOSE.includes(str[off + 2]);
// lines whose joke is the old word (the achievement for turning the order down) keep it too
const KEEP = ['Nah, it’s AI'];
const kept = (str, off) => KEEP.some((k) => str.startsWith(k, off - k.indexOf('AI')));
export function siify(text, f) {
  if (!(f > 0) || !text) return text;
  return text.replace(/\bAI\b/g, (m, off, str) => (quoted(str, off) || kept(str, off) ? m : f >= 1 || hash(str.slice(Math.max(0, off - 24), off)) < f ? 'SI' : m));
}
