// runner.js: the "Engine" panel both agent pages share. The visitor picks where the words come from:
//   recorded  a run written earlier by a larger model, replayed; nothing downloads (the default)
//   local     an open model on their own GPU via WebLLM, only after they agree to the download
//   byok      their own API key, sent from their browser straight to the provider
// Also the "under the hood" dialog that shows the exact prompt and raw output behind any event.
import { $, html, toHTML } from '../utils.js';
import { LOCAL_MODELS, PROVIDERS, LocalLLM, ByokLLM, gpuSupport, forgetLocalModels } from './llm.js';

const put = (el, m) => { el.innerHTML = toHTML(m); };
const mb = (n) => (n >= 1000 ? (n / 1000).toFixed(1) + ' GB' : n + ' MB');
const ss = {
  get: (k) => { try { return sessionStorage.getItem(k) ?? localStorage.getItem(k); } catch { return null; } },
  set: (k, v, keep) => { try { sessionStorage.setItem(k, v); if (keep) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* storage blocked */ } },
  del: (k) => { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch { /* storage blocked */ } },
};

const GPU_MSG = {
  'no-webgpu': 'This browser doesn’t have WebGPU, which on-device models need. Recent Chrome or Edge on a laptop or desktop does. Recorded runs and your own API key still work.',
  'no-adapter': 'WebGPU is here but no GPU was offered to the page (some browsers block it, or the GPU is on a blocklist). Recorded runs and your own API key still work.',
  'no-f16': 'Your GPU doesn’t support 16-bit floats in shaders, which these model builds need. Recorded runs and your own API key still work.',
};

// onChange(llm | null) fires when a live backend becomes ready (or the visitor goes back to recorded).
export function mountRunner(root, { onChange }) {
  let mode = 'recorded', llm = null, local = null, gpu = null;
  let modelId = LOCAL_MODELS.find((m) => m.rec).id;

  root.innerHTML = toHTML(html`
    <h2 class="mono">Engine <span class="small muted" id="r-status"></span></h2>
    <div class="seg" role="radiogroup" aria-label="Where the agents’ words come from">
      <button type="button" role="radio" data-m="recorded">📼 Recorded run</button>
      <button type="button" role="radio" data-m="local">💻 On your device</button>
      <button type="button" role="radio" data-m="byok">🔑 Your API key</button>
    </div>
    <div class="pane" data-p="recorded">
      <p class="small muted">Replays a run recorded earlier with a larger model, through the same engine. Nothing downloads and nothing leaves your browser. Press play to watch it.</p>
    </div>
    <div class="pane" data-p="local" hidden>
      <p class="small" id="r-gpu">Checking your GPU…</p>
      <div class="models" role="radiogroup" aria-label="Model"></div>
      <div class="consent">
        <p class="small" id="r-consent"></p>
        <div class="row"><button type="button" class="btn primary" id="r-load"></button><button type="button" class="btn btn-sm" id="r-forget">🗑 Delete downloaded models</button></div>
        <div class="bar" hidden><i></i></div><p class="small muted mono" id="r-prog" aria-live="polite"></p>
      </div>
    </div>
    <div class="pane" data-p="byok" hidden>
      <div class="row">
        <label class="f">Provider <select id="r-prov">${Object.entries(PROVIDERS).map(([k, p]) => html`<option value="${k}">${p.name}</option>`)}</select></label>
        <label class="f">Model <input id="r-model" type="text" spellcheck="false" autocomplete="off"></label>
      </div>
      <label class="f">API key <input id="r-key" type="password" spellcheck="false" autocomplete="off" placeholder="sk-…"></label>
      <label class="chk small"><input type="checkbox" id="r-keep"> Remember the key on this device (otherwise it’s gone when you close the tab)</label>
      <div class="row"><button type="button" class="btn primary" id="r-use">Use this key</button><button type="button" class="btn btn-sm" id="r-clear">Forget key</button><a class="small" id="r-get" target="_blank" rel="noopener noreferrer">Get a key ↗</a></div>
      <p class="small muted" id="r-byok-msg" aria-live="polite"></p>
      <details class="small"><summary>Where does my key go?</summary>
        <p>Only to the provider you picked. Your browser sends each request straight to its API. This site is static files with no server behind it, so there’s nothing here that could receive the key, and the page’s security policy blocks connections to any host except the providers and the model download servers.</p>
        <p>The key stays in this tab’s session storage, or in local storage if you tick remember. Any script running on this page could read it, which is true of every in-browser key. Use a key with a low spending limit, and revoke it when you’re done. Agent runs are short: a whole office run is usually a few thousand tokens.</p>
      </details>
    </div>`);

  const status = (t) => put($('#r-status', root), t ? `· ${t}` : '');

  function setMode(m) {
    mode = m;
    root.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.m === m)));
    root.querySelectorAll('.pane').forEach((p) => { p.hidden = p.dataset.p !== m; });
    llm = m === 'local' && local?.engine ? local : m === 'byok' ? byokFromInputs(false) : null;
    if (m === 'local') checkGpu();
    status(llm ? 'ready: ' + llm.label : m === 'recorded' ? 'recorded' : 'not ready');
    onChange(m === 'recorded' ? null : llm, m);
  }
  root.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.m)));

  // ── On device ──
  function renderModels() {
    put($('.models', root), LOCAL_MODELS.map((m) => html`
      <label class="model${m.id === modelId ? ' on' : ''}"><input type="radio" name="r-model" value="${m.id}" ${m.id === modelId ? html`checked` : ''}>
        <b>${m.name}</b> <span class="mono small">${mb(m.mb)} download · ~${mb(m.vram)} GPU memory</span><br><span class="small muted">${m.note}</span></label>`));
    const m = LOCAL_MODELS.find((x) => x.id === modelId);
    const again = localStorage.getItem('agents.local.used')?.includes(m.id);
    put($('#r-consent', root), html`<b>Before you start:</b> this downloads <b>${mb(m.mb)}</b> of model weights from Hugging Face (huggingface.co) into your browser’s storage. ${again ? 'If you’ve run it here before it loads from that copy instead.' : 'It’s one time: next visit it loads from that copy.'} The model then runs on your GPU. Nothing you type leaves your device. Use Wi-Fi rather than mobile data.`);
    put($('#r-load', root), local?.engine && local.model.id === m.id ? '✓ Loaded' : again ? `Load ${m.name}` : `Download and run (${mb(m.mb)})`);
  }
  $('.models', root).addEventListener('change', (e) => { modelId = e.target.value; renderModels(); });

  async function checkGpu() {
    gpu ??= await gpuSupport();
    put($('#r-gpu', root), gpu === 'ok' ? html`<span class="good">✓ WebGPU is available.</span> Pick a model. Bigger writes better and runs slower.` : html`<span class="warn">${GPU_MSG[gpu]}</span>`);
    $('#r-load', root).disabled = gpu !== 'ok';
  }

  $('#r-load', root).addEventListener('click', async () => {
    const m = LOCAL_MODELS.find((x) => x.id === modelId);
    if (local?.engine && local.model.id === m.id) return;
    const btn = $('#r-load', root), bar = $('.bar', root), prog = $('#r-prog', root);
    btn.disabled = true; bar.hidden = false; status('loading…');
    try {
      local = new LocalLLM(m);
      await local.load((p, text) => { bar.firstElementChild.style.width = Math.round(p * 100) + '%'; put(prog, text); });
      const used = new Set((localStorage.getItem('agents.local.used') ?? '').split(',').filter(Boolean)); used.add(m.id);
      localStorage.setItem('agents.local.used', [...used].join(','));
      put(prog, `${m.name} is loaded on your GPU.`);
      llm = local; status('ready: ' + llm.label); onChange(llm, 'local');
    } catch (err) {
      local = null;
      put(prog, html`<span class="bad">Couldn’t load the model: ${String(err?.message ?? err).slice(0, 300)}</span>`);
      status('not ready');
    } finally { btn.disabled = gpu !== 'ok'; renderModels(); }
  });

  $('#r-forget', root).addEventListener('click', async () => {
    const prog = $('#r-prog', root);
    put(prog, 'Deleting…');
    await forgetLocalModels();
    localStorage.removeItem('agents.local.used');
    put(prog, 'Deleted the downloaded models from this browser.');
    renderModels();
  });

  // ── Your own key ──
  const prov = $('#r-prov', root), modelIn = $('#r-model', root), keyIn = $('#r-key', root), keep = $('#r-keep', root);
  function loadProvider() {
    const p = PROVIDERS[prov.value];
    modelIn.value = ss.get('agents.byok.model.' + prov.value) ?? p.model;
    keyIn.value = ss.get('agents.byok.key.' + prov.value) ?? '';
    keyIn.placeholder = p.hint;
    keep.checked = !!localStorage.getItem('agents.byok.key.' + prov.value);
    $('#r-get', root).href = p.keys;
  }
  prov.value = ss.get('agents.byok.provider') ?? 'openai';
  loadProvider();
  prov.addEventListener('change', () => { loadProvider(); setMode('byok'); });

  function byokFromInputs(save) {
    const key = keyIn.value.trim();
    if (!key) return null;
    if (save) {
      ss.set('agents.byok.provider', prov.value, keep.checked);
      ss.set('agents.byok.key.' + prov.value, key, keep.checked);
      ss.set('agents.byok.model.' + prov.value, modelIn.value.trim(), keep.checked);
    }
    return new ByokLLM({ provider: prov.value, key, model: modelIn.value.trim() });
  }

  $('#r-use', root).addEventListener('click', async () => {
    const msg = $('#r-byok-msg', root);
    const b = byokFromInputs(true);
    if (!b) { put(msg, 'Paste a key first.'); return; }
    put(msg, 'Checking the key with one tiny request…');
    try {
      const r = await b.chat([{ role: 'system', content: 'Reply with JSON only.' }, { role: 'user', content: 'Reply with {"ok": true}' }], { maxTokens: 20 });
      if (!r.text) throw new Error('The provider sent back an empty reply.');
      llm = b; status('ready: ' + llm.label); onChange(llm, 'byok');
      put(msg, html`<span class="good">✓ Works.</span> Requests go from your browser to ${PROVIDERS[prov.value].name} directly.`);
    } catch (err) {
      llm = null; status('not ready'); onChange(null, 'byok');
      const s = String(err?.message ?? err);
      put(msg, html`<span class="bad">${/Failed to fetch|NetworkError/i.test(s) ? 'The request was blocked before it reached the provider (network, an ad blocker, or the provider refusing browser requests).' : s.slice(0, 300)}</span>`);
    }
  });
  $('#r-clear', root).addEventListener('click', () => {
    ss.del('agents.byok.key.' + prov.value); keyIn.value = ''; keep.checked = false;
    llm = null; status('not ready'); onChange(null, 'byok');
    put($('#r-byok-msg', root), 'Key forgotten on this device.');
  });

  renderModels();
  setMode('recorded');
  return { get mode() { return mode; }, get llm() { return llm; }, setMode };
}

// ── Under the hood ────────────────────────────────────────────────────────────────────────────────
export function inspector(dialog) {
  dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target.closest('[data-close]')) dialog.close(); });
  return (ev, prompt, agentName) => {
    const msgs = prompt?.messages ?? [];
    put(dialog, html`
      <div class="guide-head"><h2>🔬 Under the hood</h2><button type="button" class="btn btn-sm" data-close aria-label="Close">✕</button></div>
      <div class="guide-list hood">
        <p class="small muted">${agentName} · action <b class="mono">${ev.mode}</b>${ev.by ? html` · ${ev.by}` : html` · recorded run`}${ev.ms ? html` · ${(ev.ms / 1000).toFixed(1)} s` : ''}${ev.tokens ? html` · ${ev.tokens} tokens${ev.ms ? html` (${Math.round(ev.tokens / (ev.ms / 1000))}/s)` : ''}` : ''}</p>
        <p class="small">The scheduler chose who acts and what kind of action is allowed. The model only filled in the words, as JSON matching the schema. Recorded runs don’t store prompts: this one was rebuilt from the run’s state at that moment, which is exactly what the agent saw.</p>
        ${msgs.map((m) => html`<h3 class="mono small">${m.role}</h3><pre>${m.content}</pre>`)}
        ${prompt?.schema ? html`<h3 class="mono small">schema the output must match</h3><pre>${JSON.stringify(prompt.schema, null, 1)}</pre>` : ''}
        <h3 class="mono small">raw model output</h3><pre>${ev.raw || JSON.stringify(ev.action, null, 1)}</pre>
        ${ev.raw ? html`<h3 class="mono small">parsed action</h3><pre>${JSON.stringify(ev.action, null, 1)}</pre>` : ''}
      </div>`);
    dialog.showModal();
  };
}
