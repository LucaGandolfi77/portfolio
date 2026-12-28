import { expect, test } from '@playwright/test';

const APP = '/projects/walkietalkie/index.html';

/* Deterministic in-browser PeerJS + media stand-ins. PeerJS signalling is
   replaced by BroadcastChannel so two tabs can really talk to each other
   while the app's own mesh/network code stays untouched. */
async function installStubs(context) {
  await context.route('**/vendor/peerjs.min.js', route => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: '/* PeerJS replaced by deterministic test stub */'
  }));
  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        configurable: true,
        value: async () => new MediaStream()
      });
      Object.defineProperty(navigator.mediaDevices, 'enumerateDevices', {
        configurable: true,
        value: async () => ([
          { kind: 'audioinput', deviceId: 'mic-a', label: 'Fake Mic A', groupId: 'g1' },
          { kind: 'audioinput', deviceId: 'mic-b', label: 'Fake Mic B', groupId: 'g1' }
        ])
      });
    } catch (e) {}

    const CHANNEL = 'wt-e2e-peer-bus';
    const REG_PREFIX = 'wt-e2e-reg:';
    const REG_TTL = 60000;

    function isAlive(id) {
      try {
        const raw = localStorage.getItem(REG_PREFIX + id);
        if (!raw) return false;
        return Date.now() - Number(raw) < REG_TTL;
      } catch (e) { return false; }
    }
    function markAlive(id) { try { localStorage.setItem(REG_PREFIX + id, String(Date.now())); } catch (e) {} }
    function markDead(id) { try { localStorage.removeItem(REG_PREFIX + id); } catch (e) {} }

    class FakeConn {
      constructor(peer, remoteId, connId) {
        this._peer = peer;
        this.peer = remoteId;
        this.connId = connId;
        this.open = false;
        this.ev = {};
      }
      on(k, f) { (this.ev[k] ||= []).push(f); return this; }
      off(k, f) { if (this.ev[k]) this.ev[k] = this.ev[k].filter(x => x !== f); return this; }
      emit(k, ...a) { (this.ev[k] || []).slice().forEach(f => f(...a)); }
      send(payload) {
        if (!this.open) return;
        this._peer._send({ kind: 'data', from: this._peer.id, to: this.peer, connId: this.connId, payload });
      }
      close() {
        if (!this.open) return;
        this.open = false;
        this._peer._send({ kind: 'close', from: this._peer.id, to: this.peer, connId: this.connId });
      }
    }

    class FakeCall {
      constructor(peer, remoteId, callId) {
        this._peer = peer;
        this.peer = remoteId;
        this.callId = callId;
        this.answered = false;
        this.closed = false;
        this.ev = {};
      }
      on(k, f) { (this.ev[k] ||= []).push(f); return this; }
      off(k, f) { if (this.ev[k]) this.ev[k] = this.ev[k].filter(x => x !== f); return this; }
      emit(k, ...a) { (this.ev[k] || []).slice().forEach(f => f(...a)); }
      answer() {
        if (this.answered) return;
        this.answered = true;
        this._peer._send({ kind: 'call-answer', from: this._peer.id, to: this.peer, callId: this.callId });
        setTimeout(() => { if (!this.closed) this.emit('stream', new MediaStream()); }, 0);
      }
      close() {
        if (this.closed) return;
        this.closed = true;
        this._peer._send({ kind: 'call-close', from: this._peer.id, to: this.peer, callId: this.callId });
      }
    }

    class FakePeer {
      constructor(id, opts) {
        this.opts = opts;
        this.ev = {};
        this.destroyed = false;
        this.conns = new Map();
        this.calls = new Map();
        this.seq = 0;
        this.id = id || ('guest-' + Math.random().toString(36).slice(2, 9));
        this._taken = false;
        if (id && isAlive(id)) {
          this._taken = true;
        } else {
          markAlive(this.id);
        }
        this.channel = new BroadcastChannel(CHANNEL);
        this.channel.onmessage = e => this._onMessage(e.data);
        this._onHide = () => { if (!this._taken) markDead(this.id); };
        addEventListener('pagehide', this._onHide);
        setTimeout(() => {
          if (this.destroyed) return;
          if (this._taken) this.emit('error', { type: 'unavailable-id', message: 'ID is taken' });
          else this.emit('open', this.id);
        }, 5);
      }
      on(k, f) { (this.ev[k] ||= []).push(f); return this; }
      off(k, f) { if (this.ev[k]) this.ev[k] = this.ev[k].filter(x => x !== f); return this; }
      emit(k, ...a) { (this.ev[k] || []).slice().forEach(f => f(...a)); }
      _send(msg) {
        if (this.destroyed) return;
        try { this.channel.postMessage(msg); } catch (e) {}
      }
      _onMessage(msg) {
        if (!msg || msg.to !== this.id || this.destroyed) return;
        if (msg.kind === 'offer') {
          const conn = new FakeConn(this, msg.from, msg.connId);
          conn.open = true;
          this.conns.set(msg.connId, conn);
          this._send({ kind: 'accept', from: this.id, to: msg.from, connId: msg.connId });
          this.emit('connection', conn);
        } else if (msg.kind === 'accept') {
          const conn = this.conns.get(msg.connId);
          if (conn && !conn.open) { conn.open = true; conn.emit('open'); }
        } else if (msg.kind === 'data') {
          this.conns.forEach(conn => {
            if (conn.peer === msg.from && conn.open) conn.emit('data', msg.payload);
          });
        } else if (msg.kind === 'close') {
          const conn = this.conns.get(msg.connId);
          if (conn) {
            this.conns.delete(msg.connId);
            conn.open = false;
            conn.emit('close');
          }
        } else if (msg.kind === 'call-offer') {
          const call = new FakeCall(this, msg.from, msg.callId);
          this.calls.set(msg.callId, call);
          this.emit('call', call);
        } else if (msg.kind === 'call-answer') {
          const call = this.calls.get(msg.callId);
          if (call) setTimeout(() => { if (!call.closed) call.emit('stream', new MediaStream()); }, 0);
        } else if (msg.kind === 'call-close') {
          const call = this.calls.get(msg.callId);
          if (call) {
            this.calls.delete(msg.callId);
            call.closed = true;
            call.emit('close');
          }
        }
      }
      connect(remoteId) {
        const connId = this.id + '-' + (++this.seq);
        const conn = new FakeConn(this, remoteId, connId);
        if (!isAlive(remoteId)) {
          setTimeout(() => this.emit('error', {
            type: 'peer-unavailable',
            message: 'Could not connect to peer ' + remoteId
          }), 5);
          return conn;
        }
        this.conns.set(connId, conn);
        this._send({ kind: 'offer', from: this.id, to: remoteId, connId });
        return conn;
      }
      call(remoteId) {
        const callId = this.id + '-c' + (++this.seq);
        const call = new FakeCall(this, remoteId, callId);
        if (!isAlive(remoteId)) {
          setTimeout(() => this.emit('error', {
            type: 'peer-unavailable',
            message: 'Could not connect to peer ' + remoteId
          }), 5);
          return call;
        }
        this.calls.set(callId, call);
        this._send({ kind: 'call-offer', from: this.id, to: remoteId, callId });
        return call;
      }
      reconnect() {}
      destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        if (!this._taken) markDead(this.id);
        removeEventListener('pagehide', this._onHide);
        try { this.channel.close(); } catch (e) {}
      }
    }

    window.Peer = FakePeer;
  });
}

test.describe('Walkie Talkie liquid glass', () => {
  // Chrome instances competing for the same CPU make the two-tab scenario
  // slower than its 35 s project timeout; run this file in one worker.
  test.describe.configure({ mode: 'serial' });

  test('first run is alive: visible CTAs, Blender model and hidden overlays', async ({ page, context }) => {
    await installStubs(context);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('Walkie Talkie');
    await expect(page.locator('#btnCreateHero')).toBeVisible();
    await expect(page.locator('#btnJoinHero')).toBeVisible();
    await expect(page.locator('#idleActions')).toBeVisible();
    await expect(page.locator('#ptt-btn')).toBeDisabled();
    await expect(page.locator('#unmutePrompt')).toBeHidden();
    await expect(page.locator('#menu-join')).toBeHidden();
    await expect(page.locator('#app')).toHaveAttribute('data-radio-state', 'offline');
    await expect(page.locator('#stageModel')).toHaveJSProperty('complete', true);
    expect(await page.locator('#stageModel').evaluate(el => el.naturalWidth)).toBeGreaterThan(100);
    expect(errors).toEqual([]);
  });

  test('Blender turntable loads, rotates on drag and responds to keyboard', async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.use.isMobile === true, 'The turntable is desktop-only; mobile uses the Blender still.');
    await installStubs(context);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(APP);
    await expect(page.locator('#walkieStage')).toHaveAttribute('data-turntable', 'on', { timeout: 10000 });
    const model = page.locator('#stageModel');
    await expect(model).toHaveAttribute('data-kind', 'turntable');
    await expect.poll(async () => model.evaluate(el => el.naturalWidth)).toBeGreaterThan(100);
    const before = await model.getAttribute('src');
    const box = await page.locator('#stageFrame').boundingBox();
    await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.45, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => model.getAttribute('src')).not.toBe(before);
    const afterDrag = await model.getAttribute('src');
    await page.locator('#stageFrame').focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => model.getAttribute('src')).not.toBe(afterDrag);
    const frames = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(r => /assets\/walkie\/turntable\/walkie-\d{2}\.webp/.test(r.name))
      .map(r => r.name));
    expect(frames.length).toBeGreaterThanOrEqual(8);
  });

  test('two tabs create, join, chat, PTT, lock TX, mute speaker and leave', async ({ context }) => {
    await installStubs(context);
    const errors = [];
    const a = await context.newPage();
    const b = await context.newPage();
    for (const p of [a, b]) {
      p.on('pageerror', e => errors.push(e.message));
      await p.goto(APP);
    }
    await a.click('#btnCreateHero');
    await expect(a.locator('#screen-status')).toHaveText('LISTENING', { timeout: 10000 });
    const code = (await a.locator('#channelCode').textContent()).trim();
    expect(code).toMatch(/^[A-Z0-9]{4}$/);
    await expect(a.locator('#idleActions')).toBeHidden();
    await expect(a.locator('#btnDisconnect')).toBeVisible();
    await expect(a.locator('#channelPill')).toBeEnabled();

    await b.click('#btnJoinHero');
    await expect(b.locator('#connectModal')).toHaveClass(/on/);
    await b.fill('#join-id-input', code.toLowerCase());
    await b.click('#btnJoinGo');
    await expect(b.locator('#screen-status')).toHaveText('CONNECTED', { timeout: 10000 });
    await expect(b.locator('#connectModal')).not.toHaveClass(/on/);
    await expect(a.locator('#client-count')).toHaveText('1');
    await expect(b.locator('#client-count')).toHaveText('1');
    await expect(a.locator('#channelCode')).toHaveText(code);
    await expect(b.locator('#channelCode')).toHaveText(code);

    // Chat: own bubble marked mine, other side labelled with readable name.
    await a.fill('#chatInput', 'Ciao B, mi senti?');
    await a.press('#chatInput', 'Enter');
    await expect(a.locator('.chat-msg.mine')).toContainText('Ciao B, mi senti?');
    await expect(a.locator('.chat-msg.mine .chat-meta b')).toHaveText('You');
    await expect(b.locator('.chat-msg')).toContainText('Ciao B, mi senti?');
    await expect(b.locator('.chat-msg .chat-meta b')).toHaveText(code);
    await b.locator('#quickMsgs [data-quick="copy"]').click();
    await expect(a.locator('.chat-msg').last()).toContainText('Copy that');
    await a.click('#btnClearChat');
    await expect(a.locator('#chatList .chat-empty')).toBeVisible();

    // Push to talk (mouse/pointer) and remote receive indicator.
    await a.locator('#ptt-btn').dispatchEvent('pointerdown', { pointerId: 1, button: 0 });
    await expect(a.locator('#screen-status')).toHaveText('TRANSMITTING');
    await expect(b.locator('#screen-status')).toHaveText('RECEIVING');
    await expect(b.locator('#screenDetail')).toContainText(code);
    await expect(b.locator('.peer-row.talking')).toHaveCount(1);
    await expect(b.locator('#remote-audio-container audio')).toHaveCount(1);
    await a.locator('#ptt-btn').dispatchEvent('pointerup', { pointerId: 1, button: 0 });
    await expect(a.locator('#screen-status')).toHaveText('CONNECTED');
    await expect(b.locator('#screen-status')).toHaveText('CONNECTED');

    // TX lock: pointerdown latches, next pointerdown releases.
    await a.click('#btnLock');
    await expect(a.locator('#btnLock')).toHaveAttribute('aria-pressed', 'true');
    await a.locator('#ptt-btn').dispatchEvent('pointerdown', { pointerId: 2, button: 0 });
    await a.locator('#ptt-btn').dispatchEvent('pointerup', { pointerId: 2, button: 0 });
    await expect(a.locator('#screen-status')).toHaveText('TRANSMITTING');
    await a.waitForTimeout(150);
    await expect(a.locator('#screen-status')).toHaveText('TRANSMITTING');
    await a.locator('#ptt-btn').dispatchEvent('pointerdown', { pointerId: 3, button: 0 });
    await expect(a.locator('#screen-status')).toHaveText('CONNECTED');
    await a.click('#btnLock');
    await expect(a.locator('#btnLock')).toHaveAttribute('aria-pressed', 'false');

    // Mute speaker, not microphone.
    await a.click('#btnMute');
    await expect(a.locator('#btnMute')).toHaveAttribute('aria-pressed', 'true');
    await expect(a.locator('#muteLabel')).toHaveText('Unmute');
    await expect(b.locator('#remote-audio-container audio')).toHaveCount(1);
    await a.click('#btnMute');
    await expect(a.locator('#btnMute')).toHaveAttribute('aria-pressed', 'false');

    // Guest leaves: host returns to listening with zero operators.
    await b.click('#btnDisconnect');
    await expect(b.locator('#idleActions')).toBeVisible();
    await expect(b.locator('#chatInput')).toBeDisabled();
    await expect(a.locator('#client-count')).toHaveText('0');
    await expect(a.locator('#screen-status')).toHaveText('LISTENING');
    expect(errors).toEqual([]);
  });

  test('wrong channel fails fast, explains why and keeps the join form ready', async ({ page, context }) => {
    await installStubs(context);
    await page.goto(APP);
    await page.click('#btnJoinHero');
    await page.fill('#join-id-input', 'zzzz');
    await page.click('#btnJoinGo');
    await expect(page.locator('#toasts .toast.bad')).toContainText('Channel not found or unreachable', { timeout: 10000 });
    await expect(page.locator('#screen-status')).toHaveText('OFFLINE');
    await expect(page.locator('#connectModal')).toHaveClass(/on/);
    await expect(page.locator('#menu-join')).toBeVisible();
    await expect(page.locator('#join-id-input')).toHaveValue('ZZZZ');
    await expect(page.locator('#idleActions')).toBeVisible();
    await expect(page.locator('#ptt-btn')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.locator('#connectModal')).not.toHaveClass(/on/);
  });

  test('settings persist (theme, language, audio, TURN) and live device change works', async ({ page, context }) => {
    await installStubs(context);
    await page.goto(APP);
    await page.click('#btnTheme');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');
    await page.click('#btnLang');
    await expect(page.locator('#radioTitle')).toHaveText('Trasmetti');
    await expect(page.locator('#btnCreateHero')).toContainText('Crea canale');

    await page.click('#btnSettings');
    await page.selectOption('#deviceSelect', 'mic-b');
    await page.uncheck('#echoCheck');
    await page.locator('#signalingHost').fill('localhost');
    await page.locator('#signalingHost').blur();
    await page.locator('#signalingPort').fill('9000');
    await page.locator('#signalingPort').blur();
    await page.uncheck('#signalingSecure');
    await page.locator('.advanced summary').click();
    await page.locator('#turnUrl').fill('turn:turn.example.org:3478');
    await page.locator('#turnUrl').blur();
    await page.locator('#turnUser').fill('luca');
    await page.locator('#turnUser').blur();
    await page.locator('#turnCred').fill('secret');
    await page.locator('#turnCred').blur();
    await page.locator('#volumeRange').fill('55');
    await expect(page.locator('#volumeValue')).toHaveText('55%');

    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('#radioTitle')).toHaveText('Trasmetti');
    await page.click('#btnSettings');
    await expect(page.locator('#deviceSelect')).toHaveValue('mic-b');
    await expect(page.locator('#echoCheck')).not.toBeChecked();
    await expect(page.locator('#signalingHost')).toHaveValue('localhost');
    await expect(page.locator('#signalingPort')).toHaveValue('9000');
    await expect(page.locator('#signalingSecure')).not.toBeChecked();
    await page.locator('.advanced summary').click();
    await expect(page.locator('#turnUrl')).toHaveValue('turn:turn.example.org:3478');
    await expect(page.locator('#turnUser')).toHaveValue('luca');
    await expect(page.locator('#turnCred')).toHaveValue('secret');
    await expect(page.locator('#volumeRange')).toHaveValue('55');
    await page.keyboard.press('Escape');

    // Live device switch during a session keeps the channel alive and PTT usable.
    await page.click('#btnCreateHero');
    await expect(page.locator('#screen-status')).toHaveText('IN ASCOLTO', { timeout: 10000 });
    await page.click('#btnSettings');
    await page.selectOption('#deviceSelect', 'mic-a');
    await page.keyboard.press('Escape');
    await expect(page.locator('#screen-status')).toHaveText('IN ASCOLTO');
    await expect(page.locator('#toasts .toast.bad')).toHaveCount(0);
  });

  test('guide is translated, focus is trapped in dialogs and Escape restores focus', async ({ page, context }) => {
    await installStubs(context);
    await page.goto(APP);
    await page.click('#btnLang'); // IT
    await page.click('#btnHelp');
    await expect(page.locator('#helpTitle')).toHaveText('Guida');
    await expect(page.locator('#helpModal .help-card').first()).toContainText('Tieni premuto il pulsante corallo');
    await expect(page.locator('#helpModal')).toHaveAttribute('aria-modal', 'true');
    // Tab cycles inside the dialog.
    const focusInside = async () => page.evaluate(() => !!document.activeElement?.closest('#helpModal'));
    await expect.poll(focusInside).toBe(true);
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      expect(await focusInside()).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#helpModal')).not.toHaveClass(/on/);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('btnHelp');
  });

  test('mobile layout has no overflow, thumb-sized controls and the static Blender still', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true
    });
    await installStubs(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(APP);
    await expect(page.locator('#btnCreateHero')).toBeVisible();
    await expect(page.locator('#walkieStage')).toHaveAttribute('data-turntable', 'off');
    await expect(page.locator('#stageModel')).toHaveAttribute('data-kind', 'still');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    for (const sel of ['#btnCreateHero', '#btnJoinHero', '#btnConnect', '#btnSettings', '#btnHelp', '#quickMsgs button']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box.height, sel + ' height').toBeGreaterThanOrEqual(36);
    }
    for (const sel of ['#btnCreateHero', '#btnJoinHero', '#btnConnect', '#btnSettings']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box.height, sel + ' touch target').toBeGreaterThanOrEqual(44);
      expect(box.x, sel + ' left edge').toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, sel + ' right edge').toBeLessThanOrEqual(391);
    }
    await page.click('#btnJoinHero');
    const modalBox = await page.locator('#connectModal .modal-card').boundingBox();
    expect(modalBox.x).toBeGreaterThanOrEqual(0);
    expect(modalBox.x + modalBox.width).toBeLessThanOrEqual(391);
    await expect(page.locator('#join-id-input')).toBeVisible();
    expect(errors).toEqual([]);
    await context.close();
  });

  test('PWA shell, Blender renders and model are cached for offline reload', async ({ browser }, testInfo) => {
    const context = await browser.newContext({
      serviceWorkers: 'allow',
      viewport: testInfo.project.use.isMobile ? { width: 390, height: 844 } : { width: 1280, height: 900 }
    });
    await installStubs(context);
    const page = await context.newPage();
    await page.goto(APP);
    await page.waitForFunction(() => navigator.serviceWorker?.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    await page.waitForFunction(async () => {
      const img = document.querySelector('#stageModel');
      return img && img.complete && img.naturalWidth > 0;
    });
    // Wait for the SW install step to finish populating the cache.
    await expect.poll(async () => page.evaluate(async () => {
      const keys = await caches.keys();
      if (!keys.length) return 0;
      const c = await caches.open(keys[0]);
      const reqs = await c.keys();
      return reqs.length;
    }), { timeout: 15000 }).toBeGreaterThan(30);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toHaveText('Walkie Talkie');
    await expect(page.locator('#btnCreateHero')).toBeVisible();
    await expect(page.locator('#stageModel')).toBeVisible();
    await expect.poll(async () => page.locator('#stageModel').evaluate(el => el.complete && el.naturalWidth > 100)).toBe(true);
    // Desktop uses the cached turntable frames; narrow viewports keep the Blender still.
    if (testInfo.project.use.isMobile) {
      await expect(page.locator('#walkieStage')).toHaveAttribute('data-turntable', 'off');
      await expect(page.locator('#stageModel')).toHaveAttribute('data-kind', 'still');
    } else {
      await expect(page.locator('#walkieStage')).toHaveAttribute('data-turntable', 'on', { timeout: 10000 });
    }
    await context.close();
  });
});
