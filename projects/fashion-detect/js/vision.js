/* Fashion Detect — client for the CLIP Web Worker: load progress, caching status, one job at a time */

export function createVisionClient({ onStatus = () => {}, onProgress = () => {}, onReady = () => {}, onError = () => {} } = {}) {
  const worker = new Worker(new URL('./vision-worker.js', import.meta.url), { type: 'module' });
  let ready = false;
  let busy = false;
  let status = 'idle';
  let sequence = 0;
  let fatal = null;
  let waiters = [];
  const pending = new Map();

  function setStatus(next) {
    status = next;
    onStatus(next);
  }

  worker.onmessage = (event) => {
    const message = event.data || {};
    if (message.type === 'progress') {
      onProgress(Number(message.pct) || 0);
    } else if (message.type === 'ready') {
      ready = true;
      setStatus('ready');
      onProgress(100);
      onReady({ device: message.device || 'wasm', model: message.model || '' });
      for (const waiter of waiters) waiter.resolve();
      waiters = [];
    } else if (message.type === 'result' || message.type === 'error') {
      const entry = pending.get(message.id);
      if (message.type === 'error' && !message.id) {
        setStatus('error');
        onError(message.message || 'worker error');
        for (const waiter of waiters) waiter.reject(new Error(message.message || 'worker error'));
        waiters = [];
        return;
      }
      if (entry) {
        pending.delete(message.id);
        busy = false;
        clearTimeout(entry.timer);
        if (message.type === 'error') entry.reject(new Error(message.message || 'analysis error'));
        else entry.resolve(Array.isArray(message.labels) ? message.labels : []);
      }
    }
  };

  worker.onerror = (event) => {
    ready = false;
    fatal = event.message || 'worker error';
    setStatus('error');
    busy = false;
    onError(event.message || 'worker error');
    for (const waiter of waiters) waiter.reject(new Error(event.message || 'worker error'));
    waiters = [];
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(event.message || 'worker error'));
    }
    pending.clear();
  };

  function load() {
    if (ready) return Promise.resolve();
    if (fatal) return Promise.reject(new Error(fatal));
    if (status !== 'loading') {
      setStatus('loading');
      try { worker.postMessage({ type: 'load' }); }
      catch (error) {
        setStatus('error');
        return Promise.reject(error);
      }
    }
    return new Promise((resolve, reject) => waiters.push({ resolve, reject }));
  }

  function classify(dataUrl, labels, { timeoutMs = 90000 } = {}) {
    if (!dataUrl || !Array.isArray(labels) || !labels.length) return Promise.reject(new Error('invalid input'));
    if (busy) return Promise.reject(new Error('busy'));
    busy = true;
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        busy = false;
        reject(new Error('timeout'));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      worker.postMessage({ type: 'classify', id, dataUrl, labels });
    });
  }

  return {
    load,
    classify,
    get status() { return status; },
    get ready() { return ready; },
    get busy() { return busy; },
    dispose() {
      for (const waiter of waiters) waiter.reject(new Error('disposed'));
      waiters = [];
      for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(new Error('disposed')); }
      pending.clear();
      worker.terminate();
    }
  };
}
