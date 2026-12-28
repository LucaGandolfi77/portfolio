import { generateKeypair } from './crypto-core.js';

let cancelled = false;

self.onmessage = async (event) => {
  const data = event.data || {};
  if (data.type === 'cancel') {
    cancelled = true;
    return;
  }
  if (data.type !== 'generate') return;
  cancelled = false;
  const bits = Number(data.bits) || 512;
  try {
    let lastReport = 0;
    const key = await generateKeypair(bits, {
      onProgress: (tries) => {
        if (tries - lastReport >= 40) {
          lastReport = tries;
          self.postMessage({ type: 'progress', tries });
        }
      },
      isCancelled: () => cancelled
    });
    if (cancelled) {
      self.postMessage({ type: 'error', message: 'annullata' });
      return;
    }
    self.postMessage({
      type: 'done',
      key: {
        p: key.p.toString(),
        q: key.q.toString(),
        n: key.n.toString(),
        e: key.e.toString(),
        d: key.d.toString(),
        phi: key.phi.toString(),
        bits: key.bits
      }
    });
  } catch (error) {
    self.postMessage({ type: 'error', message: error && error.message ? error.message : 'Errore' });
  }
};
