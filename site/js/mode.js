// mode.js — the only classic (non-module) script on the site. It loads
// synchronously in <head>, so the right view and theme are set before first
// paint: no flash of the wrong mode. Modules are deferred, which is too late.
//
//   ?view=engineering  → interactive mode (terminal, arcade, easter eggs)
//   ?view=professional → executive portfolio (the default)
//   otherwise          → whatever this visitor picked last time, else professional
(function () {
  var root = document.documentElement, mode = 'pro';
  try {
    var q = new URLSearchParams(location.search).get('view');
    if (q === 'engineering' || q === 'eng') mode = 'eng';
    else if (q !== 'professional' && q !== 'pro' && localStorage.getItem('ew:mode') === '"eng"') mode = 'eng';
    var t = JSON.parse(localStorage.getItem('ew:theme'));
    if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
    else if (matchMedia('(prefers-color-scheme: light)').matches) root.setAttribute('data-theme', 'light');
  } catch (e) { /* storage blocked: defaults are fine */ }
  root.setAttribute('data-mode', mode);
})();
