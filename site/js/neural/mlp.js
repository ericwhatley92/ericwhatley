// mlp.js: a small fully connected neural network with backpropagation, in plain JavaScript.
// Binary classification: the output is a sigmoid "probability of class 1", trained with
// cross-entropy loss and mini-batch gradient descent. Hidden layers use the chosen activation.

export const ACT = {
  tanh: { f: Math.tanh, d: (y) => 1 - y * y },
  relu: { f: (x) => (x > 0 ? x : 0), d: (y) => (y > 0 ? 1 : 0) },
  sigmoid: { f: (x) => 1 / (1 + Math.exp(-x)), d: (y) => y * (1 - y) },
};

export class MLP {
  // sizes: [inputs, hidden..., 1]
  constructor(sizes, act = 'tanh', rnd = Math.random) {
    this.sizes = sizes; this.act = act;
    this.W = []; this.b = [];
    for (let l = 1; l < sizes.length; l++) {
      const fanIn = sizes[l - 1], scale = act === 'relu' ? Math.sqrt(2 / fanIn) : Math.sqrt(1 / fanIn);
      // Box–Muller normal initialization, scaled for the activation (He for ReLU, Xavier-ish otherwise)
      this.W.push(Array.from({ length: sizes[l] }, () => Array.from({ length: fanIn }, () => {
        const u = 1 - rnd(), v = rnd();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * scale;
      })));
      this.b.push(Array(sizes[l]).fill(act === 'relu' ? 0.05 : 0));
    }
  }

  // forward pass; returns every layer's activations (layer 0 = the inputs)
  forward(x) {
    const a = [x], f = ACT[this.act].f;
    for (let l = 0; l < this.W.length; l++) {
      const last = l === this.W.length - 1, prev = a[l];
      a.push(this.W[l].map((row, j) => {
        let z = this.b[l][j];
        for (let i = 0; i < row.length; i++) z += row[i] * prev[i];
        return last ? 1 / (1 + Math.exp(-z)) : f(z);
      }));
    }
    return a;
  }
  predict(x) { return this.forward(x).at(-1)[0]; }

  // one gradient step on a batch of { x, y } examples; returns the batch's mean loss
  train(batch, lr, l2 = 0) {
    const gW = this.W.map((m) => m.map((r) => r.map(() => 0))), gb = this.b.map((v) => v.map(() => 0));
    const d = ACT[this.act].d;
    let loss = 0;
    for (const { x, y } of batch) {
      const a = this.forward(x), p = a.at(-1)[0];
      loss += -(y * Math.log(p + 1e-9) + (1 - y) * Math.log(1 - p + 1e-9));
      let delta = [p - y];                                    // sigmoid + cross-entropy: the gradient is just p − y
      for (let l = this.W.length - 1; l >= 0; l--) {
        const prev = a[l];
        for (let j = 0; j < delta.length; j++) {
          gb[l][j] += delta[j];
          for (let i = 0; i < prev.length; i++) gW[l][j][i] += delta[j] * prev[i];
        }
        if (l > 0) {
          delta = prev.map((ai, i) => {
            let s = 0;
            for (let j = 0; j < delta.length; j++) s += this.W[l][j][i] * delta[j];
            return s * d(ai);
          });
        }
      }
    }
    const n = batch.length;
    for (let l = 0; l < this.W.length; l++) {
      for (let j = 0; j < this.W[l].length; j++) {
        this.b[l][j] -= (lr * gb[l][j]) / n;
        for (let i = 0; i < this.W[l][j].length; i++) this.W[l][j][i] -= lr * (gW[l][j][i] / n + l2 * this.W[l][j][i]);
      }
    }
    return loss / n;
  }

  loss(data) {
    let s = 0;
    for (const { x, y } of data) { const p = this.predict(x); s += -(y * Math.log(p + 1e-9) + (1 - y) * Math.log(1 - p + 1e-9)); }
    return s / Math.max(1, data.length);
  }
  accuracy(data) { return data.filter(({ x, y }) => (this.predict(x) > 0.5) === (y === 1)).length / Math.max(1, data.length); }
}

// ── toy datasets in [-1, 1]²
export function dataset(kind, n, noise, rnd) {
  const g = () => (rnd() * 2 - 1) * noise;
  const out = [];
  for (let k = 0; k < n; k++) {
    let x, y, c;
    if (kind === 'circle') {
      c = k % 2; const r = c ? rnd() * 0.45 : 0.65 + rnd() * 0.3, t = rnd() * Math.PI * 2;
      x = r * Math.cos(t); y = r * Math.sin(t);
    } else if (kind === 'xor') {
      x = rnd() * 2 - 1; y = rnd() * 2 - 1;
      if (Math.abs(x) < 0.08) x += Math.sign(x || 1) * 0.1; if (Math.abs(y) < 0.08) y += Math.sign(y || 1) * 0.1;
      c = x * y > 0 ? 1 : 0;
    } else if (kind === 'spiral') {
      c = k % 2; const i = Math.floor(k / 2), m = n / 2, r = (i / m) * 0.9 + 0.05, t = 1.75 * (i / m) * 2 * Math.PI + c * Math.PI;
      x = r * Math.sin(t); y = r * Math.cos(t);
    } else if (kind === 'moons') {
      c = k % 2; const t = rnd() * Math.PI;
      if (c) { x = Math.cos(t) * 0.6 - 0.3; y = Math.sin(t) * 0.6 - 0.15; } else { x = 0.3 - Math.cos(t) * 0.6; y = 0.15 - Math.sin(t) * 0.6; }
    } else {                                                       // two blobs
      c = k % 2; x = (c ? 0.45 : -0.45) + (rnd() * 2 - 1) * 0.3; y = (c ? 0.4 : -0.4) + (rnd() * 2 - 1) * 0.3;
    }
    out.push({ p: [x + g(), y + g()], y: c });
  }
  return out;
}
