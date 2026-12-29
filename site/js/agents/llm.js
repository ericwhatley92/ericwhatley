// llm.js: the model backends the agent engine can talk to. Each has the same small interface:
//   chat(messages, { schema, maxTokens, temperature, onToken, signal }) -> { text, tokens }
//
// LocalLLM runs an open model on the visitor's GPU with WebLLM (WebGPU). The library is vendored
// in /js/vendor/web-llm and only imported after the visitor agrees to the download.
// ByokLLM sends requests straight from the browser to a provider with the visitor's own API key.

// Models offered for on-device runs. Sizes are the real download from Hugging Face; vram is
// WebLLM's own estimate. All are q4f16 builds, which need a GPU with 16-bit float support.
export const LOCAL_MODELS = [
  { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', name: 'Qwen2.5 0.5B', mb: 290, vram: 945, note: 'Smallest and fastest. Rough writing, but fun to watch.' },
  { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', name: 'Qwen2.5 1.5B', mb: 880, vram: 1630, note: 'Recommended: the best balance of speed and sense.', rec: true },
  { id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC', name: 'Llama 3.2 3B', mb: 1820, vram: 2265, note: 'Writes best. Slower, and needs a stronger GPU.' },
];

let lib = null;
const webllm = async () => (lib ??= await import('/js/vendor/web-llm/web-llm.js'));

// What this browser can do: 'ok', 'no-webgpu', 'no-adapter' or 'no-f16'.
export async function gpuSupport() {
  if (!('gpu' in navigator)) return 'no-webgpu';
  try {
    const a = await navigator.gpu.requestAdapter();
    if (!a) return 'no-adapter';
    return a.features.has('shader-f16') ? 'ok' : 'no-f16';
  } catch { return 'no-adapter'; }
}

export class LocalLLM {
  constructor(model) { this.model = model; this.label = model.name + ' (on your device)'; this.engine = null; }

  async load(onProgress = () => {}) {
    const w = await webllm();
    this.engine = await w.CreateMLCEngine(this.model.id, { initProgressCallback: (r) => onProgress(r.progress ?? 0, r.text ?? '') });
  }

  async chat(messages, { schema, maxTokens = 500, temperature = 0.8, onToken, signal } = {}) {
    const req = { messages, stream: true, stream_options: { include_usage: true }, max_tokens: maxTokens, temperature };
    // Grammar-constrained decoding: the model can only produce JSON that fits the schema.
    if (schema) req.response_format = { type: 'json_object', schema: JSON.stringify(schema) };
    const stream = await this.engine.chat.completions.create(req);
    let text = '', tokens = 0;
    for await (const c of stream) {
      text += c.choices?.[0]?.delta?.content ?? '';
      if (c.usage) tokens = c.usage.completion_tokens;
      onToken?.(text);
      if (signal?.aborted) { this.engine.interruptGenerate(); break; }
    }
    return { text, tokens };
  }

  interrupt() { this.engine?.interruptGenerate(); }
}

export async function forgetLocalModels() {
  const w = await webllm();
  for (const m of LOCAL_MODELS) { try { await w.deleteModelAllInfoInCache(m.id); } catch { /* not cached */ } }
}

export async function cachedLocalModels() {
  // Asking needs the library; only do it if the visitor already agreed once on this device.
  if (!localStorage.getItem('agents.local.used')) return [];
  try { const w = await webllm(); const out = []; for (const m of LOCAL_MODELS) if (await w.hasModelInCache(m.id)) out.push(m.id); return out; } catch { return []; }
}

// ── Bring your own key ────────────────────────────────────────────────────────────────────────────
// The browser calls the provider directly. The key never touches ericwhatley.com: the site is
// static files with no server to send it to. The page's Content-Security-Policy only allows
// connections to these three hosts (plus the model download hosts), so a script couldn't send it
// anywhere else either.
export const PROVIDERS = {
  openai: { name: 'OpenAI', model: 'gpt-4o-mini', keys: 'https://platform.openai.com/api-keys', hint: 'sk-…' },
  anthropic: { name: 'Anthropic', model: 'claude-haiku-5-5', keys: 'https://console.anthropic.com/settings/keys', hint: 'sk-ant-…' },
  openrouter: { name: 'OpenRouter', model: 'meta-llama/llama-3.1-8b-instruct', keys: 'https://openrouter.ai/keys', hint: 'sk-or-…' },
};

async function* sse(res) {
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buf += value;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const d = line.slice(5).trim();
      if (d === '[DONE]') return;
      try { yield JSON.parse(d); } catch { /* keep-alive or partial */ }
    }
  }
}

async function failure(res) {
  let msg = res.statusText;
  try { const j = await res.json(); msg = j.error?.message ?? j.message ?? JSON.stringify(j); } catch { /* not JSON */ }
  if (res.status === 401) msg = 'The provider rejected the key (401). ' + msg;
  return new Error(`${res.status}: ${msg}`);
}

export class ByokLLM {
  constructor({ provider, key, model }) {
    Object.assign(this, { provider, key, model: model || PROVIDERS[provider].model });
    this.label = `${this.model} (${PROVIDERS[provider].name}, your key)`;
  }

  async chat(messages, { schema, maxTokens = 500, temperature = 0.8, onToken, signal } = {}) {
    // Small models get the schema enforced; big ones get it spelled out in the prompt.
    const withSchema = schema ? [...messages.slice(0, -1), { ...messages.at(-1), content: messages.at(-1).content + '\n\nJSON schema to follow:\n' + JSON.stringify(schema) }] : messages;
    let text = '', tokens = 0;
    if (this.provider === 'anthropic') {
      const system = withSchema.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-api-key': this.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: this.model, system, messages: withSchema.filter((m) => m.role !== 'system'), max_tokens: Math.max(maxTokens, 800), temperature, stream: true }),
      });
      if (!res.ok) throw await failure(res);
      for await (const e of sse(res)) {
        if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') { text += e.delta.text; onToken?.(text); }
        if (e.type === 'message_delta' && e.usage) tokens = e.usage.output_tokens;
        if (e.type === 'error') throw new Error(e.error?.message ?? 'Provider error');
      }
      return { text, tokens };
    }
    const url = this.provider === 'openrouter' ? 'https://openrouter.ai/api/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const body = { model: this.model, messages: withSchema, stream: true, response_format: { type: 'json_object' } };
    // OpenAI's reasoning models reject temperature and count thinking toward the limit, so leave room.
    if (this.provider === 'openai') body.max_completion_tokens = Math.max(maxTokens, 2000);
    else { body.max_tokens = Math.max(maxTokens, 800); body.temperature = temperature; }
    const res = await fetch(url, { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + this.key }, body: JSON.stringify(body) });
    if (!res.ok) throw await failure(res);
    for await (const e of sse(res)) {
      const d = e.choices?.[0]?.delta?.content;
      if (d) { text += d; onToken?.(text); }
      if (e.usage) tokens = e.usage.completion_tokens;
      if (e.error) throw new Error(e.error.message ?? 'Provider error');
    }
    return { text, tokens };
  }
}
