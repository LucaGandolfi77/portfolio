/* Pure functions behind the minigames (also unit tested with Node). */
(function (root) {
  /* softmax with temperature; T = 0 is the greedy limit (all mass on the maximum). */
  function softmax(logits, temperature = 1) {
    const max = Math.max(...logits);
    if (temperature <= 0) {
      const winners = logits.filter(z => z === max).length;
      return logits.map(z => (z === max ? 1 / winners : 0));
    }
    const exps = logits.map(z => Math.exp((z - max) / temperature));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map(e => e / sum);
  }

  /* Nucleus sampling: smallest set of most likely tokens whose mass reaches p, renormalised. */
  function topP(probs, p) {
    const order = probs.map((v, i) => i).sort((a, b) => probs[b] - probs[a]);
    const kept = new Set();
    let mass = 0;
    for (const i of order) {
      kept.add(i);
      mass += probs[i];
      if (mass >= p - 1e-12) break;
    }
    return probs.map((v, i) => (kept.has(i) ? v / mass : 0));
  }

  /* Byte-pair encoding training on a {word: count} corpus. */
  function bpeInit(corpus) {
    return Object.entries(corpus).map(([word, count]) => ({ symbols: [...word], count }));
  }
  function bpePairs(words) {
    const pairs = new Map();
    for (const { symbols, count } of words) {
      for (let i = 0; i + 1 < symbols.length; i++) {
        const key = symbols[i] + '\u0001' + symbols[i + 1];
        pairs.set(key, (pairs.get(key) || 0) + count);
      }
    }
    return [...pairs].map(([key, count]) => ({ pair: key.split('\u0001'), count }))
      .sort((a, b) => b.count - a.count);
  }
  function bpeMerge(words, [a, b]) {
    return words.map(({ symbols, count }) => {
      const out = [];
      for (let i = 0; i < symbols.length; i++) {
        if (symbols[i] === a && symbols[i + 1] === b) { out.push(a + b); i++; }
        else out.push(symbols[i]);
      }
      return { symbols: out, count };
    });
  }

  const api = { softmax, topP, bpeInit, bpePairs, bpeMerge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PPMath = api;
})(typeof window !== 'undefined' ? window : globalThis);
