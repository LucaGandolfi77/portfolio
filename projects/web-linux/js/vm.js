/* WebLinux — xterm.js + v86 virtual machine lifecycle, serial bridge and VGA */

import { BootError } from './storage.js';
import { NETWORK_RELAY_URL, v86ImageKey } from './profiles.js';

const TERM_THEMES = {
  dark: {
    background: '#081020',
    foreground: '#e6f0ff',
    cursor: '#6ee7ff',
    cursorAccent: '#081020',
    selectionBackground: 'rgba(110,231,255,.28)',
    black: '#0b1222', red: '#ff7d92', green: '#62f5b5', yellow: '#ffd166',
    blue: '#6ea8ff', magenta: '#c29bff', cyan: '#6ee7ff', white: '#eef5ff'
  },
  light: {
    background: '#f7fbff',
    foreground: '#0c1634',
    cursor: '#0b6bcb',
    cursorAccent: '#f7fbff',
    selectionBackground: 'rgba(11,107,203,.22)',
    black: '#0c1634', red: '#b21d3b', green: '#0c8f5c', yellow: '#8a5300',
    blue: '#0b6bcb', magenta: '#5a3fd6', cyan: '#087d9e', white: '#f7fbff'
  }
};

const SPECIAL_KEYS = {
  '\x1b': [27],
  '\t': [9],
  '\n': [13],
  '\x1b[A': [38],
  '\x1b[B': [40],
  '\x1b[C': [39],
  '\x1b[D': [37]
};

const LETTER_SCANCODES = {
  a: 0x1e, b: 0x30, c: 0x2e, d: 0x20, e: 0x12, f: 0x21, g: 0x22, h: 0x23,
  i: 0x17, j: 0x24, k: 0x25, l: 0x26, m: 0x32, n: 0x31, o: 0x18, p: 0x19,
  q: 0x10, r: 0x13, s: 0x1f, t: 0x14, u: 0x16, v: 0x2f, w: 0x11, x: 0x2d,
  y: 0x15, z: 0x2c
};

export class WebLinuxVM {
  constructor(refs, hooks = {}) {
    this.refs = refs;
    this.hooks = hooks;
    this.term = null;
    this.fitAddon = null;
    this.emulator = null;
    this.profile = null;
    this.displayMode = 'serial';
    this.ready = false;
    this.ctrlLock = false;
    this.serialBuffer = [];
    this.serialTimer = 0;
    this.readyTimer = 0;
    this.serialText = '';
    this.themeName = 'dark';
    this._onResize = () => this.fit();
  }

  initTerminal() {
    const TerminalCtor = window.Terminal;
    const FitCtor = window.FitAddon && (window.FitAddon.FitAddon || window.FitAddon);
    if (!TerminalCtor || !this.refs.terminal) return false;
    if (this.term) return true;
    this.term = new TerminalCtor({
      cursorBlink: true,
      fontSize: 15,
      fontFamily: '"SFMono-Regular","SF Mono",ui-monospace,Menlo,Consolas,"Liberation Mono",monospace',
      scrollback: 3000,
      convertEol: false,
      allowProposedApi: true,
      theme: TERM_THEMES[this.themeName]
    });
    if (FitCtor) {
      this.fitAddon = new FitCtor();
      this.term.loadAddon(this.fitAddon);
    }
    this.term.open(this.refs.terminal);
    this.term.onData((data) => this.handleTermData(data));
    window.addEventListener('resize', this._onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', this._onResize);
    requestAnimationFrame(() => this.fit());
    return true;
  }

  setTheme(theme) {
    this.themeName = theme === 'light' ? 'light' : 'dark';
    if (this.term) {
      try { this.term.options.theme = TERM_THEMES[this.themeName]; } catch (err) { /* ignore */ }
    }
  }

  fit() {
    if (!this.fitAddon) return;
    try {
      if (this.displayMode === 'serial') this.fitAddon.fit();
    } catch (err) { /* hidden container */ }
  }

  applyDisplayMode(mode) {
    this.displayMode = mode === 'vga' ? 'vga' : 'serial';
    const { terminalWrap, vgaWrap, vga } = this.refs;
    if (terminalWrap) terminalWrap.classList.toggle('hidden', this.displayMode !== 'serial');
    if (vgaWrap) vgaWrap.classList.toggle('hidden', this.displayMode !== 'vga');
    if (this.displayMode === 'serial') {
      requestAnimationFrame(() => {
        this.fit();
        this.term?.focus();
      });
    } else if (vga && typeof vga.focus === 'function') {
      requestAnimationFrame(() => {
        try { vga.focus(); } catch (err) { /* ignore */ }
      });
    }
    this.hooks.onDisplay?.(this.displayMode);
  }

  setCtrlLock(value) {
    this.ctrlLock = Boolean(value);
    this.hooks.onCtrlChange?.(this.ctrlLock);
  }

  convertCtrl(data) {
    if (!this.ctrlLock || !data) return data;
    const first = data.charCodeAt(0);
    let out = data;
    if (first >= 97 && first <= 122) out = String.fromCharCode(first - 96) + data.slice(1);
    else if (first >= 65 && first <= 90) out = String.fromCharCode(first - 64) + data.slice(1);
    this.setCtrlLock(false);
    return out;
  }

  handleTermData(data) {
    if (!this.emulator || this.displayMode !== 'serial') return;
    const out = this.convertCtrl(data);
    try { this.emulator.serial0_send(out); } catch (err) { /* ignore */ }
  }

  sendSoftKey(data) {
    if (!this.emulator || !data) return;
    if (this.displayMode === 'serial') {
      const out = this.convertCtrl(data);
      try { this.emulator.serial0_send(out); } catch (err) { /* ignore */ }
      return;
    }
    const emu = this.emulator;
    if (SPECIAL_KEYS[data]) {
      try {
        if (typeof emu.keyboard_send_keys === 'function') emu.keyboard_send_keys(SPECIAL_KEYS[data]);
        else if (typeof emu.keyboard_send_scancodes === 'function') emu.keyboard_send_scancodes(SPECIAL_KEYS[data]);
      } catch (err) { /* ignore */ }
      return;
    }
    if (this.ctrlLock && data.length === 1) {
      const scan = LETTER_SCANCODES[data.toLowerCase()];
      this.setCtrlLock(false);
      if (scan && typeof emu.keyboard_send_scancodes === 'function') {
        try { emu.keyboard_send_scancodes([0x1d, scan, scan | 0x80, 0x9d]); } catch (err) { /* ignore */ }
        return;
      }
    }
    try {
      if (typeof emu.keyboard_send_text === 'function') emu.keyboard_send_text(data);
    } catch (err) { /* ignore */ }
  }

  flushSerial() {
    this.serialTimer = 0;
    if (!this.term || !this.serialBuffer.length) return;
    const bytes = this.serialBuffer;
    this.serialBuffer = [];
    try { this.term.write(Uint8Array.from(bytes)); } catch (err) { /* ignore */ }
  }

  markReady() {
    if (this.ready) return;
    this.ready = true;
    clearTimeout(this.readyTimer);
    this.readyTimer = 0;
    this.hooks.onReady?.(this.displayMode);
  }

  armReadyFallback(ms = 1500) {
    clearTimeout(this.readyTimer);
    this.readyTimer = setTimeout(() => {
      if (this.emulator && !this.ready) this.markReady();
    }, ms);
  }

  async start(options) {
    const {
      profile,
      imageBuffer,
      ram,
      network,
      display,
      bootDevice,
      cmdline,
      filesystem
    } = options;
    if (typeof window.WebAssembly === 'undefined') throw new BootError('unsupported');
    const V86Ctor = window.V86 || window.V86Starter;
    if (!V86Ctor) throw new BootError('config', 'v86 not available');

    if (!this.initTerminal()) throw new BootError('config', 'xterm not available');
    await this.destroyEmulator();

    this.profile = profile;
    this.ready = false;
    this.serialText = '';
    this.serialBuffer = [];
    this.ctrlLock = false;
    this.hooks.onCtrlChange?.(false);
    try { this.term.reset(); } catch (err) { /* ignore */ }
    const { screenText, screenCanvas } = this.refs;
    if (screenText) screenText.textContent = '';
    if (screenCanvas) {
      screenCanvas.style.display = 'none';
      try {
        const ctx = screenCanvas.getContext && screenCanvas.getContext('2d');
        if (ctx && screenCanvas.width) ctx.clearRect(0, 0, screenCanvas.width, screenCanvas.height);
      } catch (err) { /* ignore */ }
    }

    const config = {
      wasm_path: './vendor/v86/v86.wasm',
      memory_size: Math.max(16, Number(ram) || 128) * 1024 * 1024,
      vga_memory_size: 8 * 1024 * 1024,
      screen_container: this.refs.vga,
      bios: { url: './vendor/v86/seabios.bin' },
      vga_bios: { url: './vendor/v86/vgabios.bin' },
      autostart: true,
      disable_speaker: true,
      disable_keyboard: display === 'serial'
    };
    const key = v86ImageKey(bootDevice);
    config[key] = { buffer: imageBuffer };
    if (filesystem) config.filesystem = {};
    if (cmdline) config.cmdline = cmdline;
    if (network) config.network_relay_url = NETWORK_RELAY_URL;

    let emulator;
    try {
      emulator = new V86Ctor(config);
    } catch (err) {
      throw new BootError('config', err && err.message ? err.message : String(err));
    }
    this.emulator = emulator;
    this.applyDisplayMode(display);
    this.hooks.onStatus?.('statusBooting');

    emulator.add_listener('download-progress', (event) => {
      this.hooks.onEngineProgress?.(event);
    });
    emulator.add_listener('download-error', (event) => {
      this.hooks.onError?.(new BootError('download', event && event.file_name ? event.file_name : ''));
    });
    emulator.add_listener('emulator-ready', () => {
      this.hooks.onStage?.('stageBoot');
    });
    emulator.add_listener('emulator-started', () => {
      this.hooks.onStage?.('stageBoot');
      if (this.displayMode === 'vga') this.armReadyFallback(1200);
    });
    emulator.add_listener('screen-put-char', () => {
      if (this.displayMode === 'vga' && !this.ready) this.markReady();
    });
    emulator.add_listener('screen-set-size', () => {
      if (this.displayMode === 'vga' && !this.ready) this.armReadyFallback(300);
    });
    emulator.add_listener('serial0-output-byte', (byte) => {
      this.serialBuffer.push(byte);
      if (this.serialText.length < 8000) this.serialText += String.fromCharCode(byte);
      if (!this.serialTimer) this.serialTimer = setTimeout(() => this.flushSerial(), 16);
      if (this.displayMode === 'serial' && !this.ready) this.markReady();
    });
  }

  switchDisplay(mode) {
    if (!this.emulator) return;
    this.applyDisplayMode(mode);
  }

  restart() {
    if (!this.emulator) return;
    this.ready = false;
    try {
      if (this.displayMode === 'serial') this.term?.reset();
      this.emulator.restart();
      this.hooks.onStatus?.('statusBooting');
      this.armReadyFallback(2500);
    } catch (err) {
      this.hooks.onError?.(new BootError('config', err && err.message ? err.message : String(err)));
    }
  }

  stop() {
    if (this.emulator) {
      try { this.emulator.stop?.(); } catch (err) { /* ignore */ }
    }
  }

  async destroyEmulator() {
    clearTimeout(this.readyTimer);
    clearTimeout(this.serialTimer);
    this.readyTimer = 0;
    this.serialTimer = 0;
    this.serialBuffer = [];
    const emu = this.emulator;
    this.emulator = null;
    this.profile = null;
    this.ready = false;
    if (emu) {
      try { await emu.destroy?.(); } catch (err) { /* ignore */ }
    }
  }

  async destroy() {
    await this.destroyEmulator();
    window.removeEventListener('resize', this._onResize);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', this._onResize);
    try { this.term?.dispose?.(); } catch (err) { /* ignore */ }
    this.term = null;
    this.fitAddon = null;
  }

  getDebugState() {
    return {
      hasEmulator: Boolean(this.emulator),
      ready: this.ready,
      displayMode: this.displayMode,
      profileId: this.profile ? this.profile.id : null,
      serialText: this.serialText.slice(-1000),
      ctrlLock: this.ctrlLock
    };
  }
}
