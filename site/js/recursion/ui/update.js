// update.js: is a newer version of the game out? (Eric: "check periodically if the game is running on an older
// version and a hard refresh is required")
// Every file this page loaded from the site (the page, its modules and styles) is asked for its tag: an ETag on the
// live site, Last-Modified on a local server. They're noted once at the start; every ten minutes, and when you come
// back to the tab, they're asked again (HEAD, nothing downloaded). One that changed means a deploy: onNew() is
// called once. The site sends every file with "max-age=0, must-revalidate", so a reload gets the new code; reload()
// also asks for each file again first, past any cache, to be sure.
const EVERY = 10 * 60e3, SOON = 2 * 60e3;

const ours = (u) => u.origin === location.origin && (/\.(js|css)$/.test(u.pathname) || u.href === location.href);
// what loaded so far: call it when the modules are in (main.js is the last of them to run)
const loaded = () => [...new Set([location.href, ...performance.getEntriesByType('resource').map((e) => e.name)])]
  .map((x) => new URL(x, location.href)).filter(ours).map((u) => u.href);

async function tag(url) {
  const r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
  if (!r.ok) return null;
  return r.headers.get('etag') ?? r.headers.get('last-modified');
}

export function watchForUpdates(onNew) {
  const files = loaded(), base = new Map();
  let last = 0, found = false;
  async function check() {
    if (found || !navigator.onLine) return;
    last = Date.now();
    const tags = await Promise.all(files.map((f) => tag(f).catch(() => null)));
    files.forEach((f, i) => {
      const t = tags[i];
      if (!t) return;   // offline, or gone for a moment: no news
      if (!base.has(f)) base.set(f, t);
      else if (base.get(f) !== t && !found) { found = true; onNew(); }
    });
  }
  check();
  setInterval(() => { if (document.visibilityState === 'visible') check(); }, EVERY);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > SOON) check(); });
  // the hard refresh: every file again from the server, then the page
  async function reload(save) {
    try { await save?.(); } catch { /* the reload goes ahead */ }
    await Promise.all(files.map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
    location.reload();
  }
  return { reload, check };
}
