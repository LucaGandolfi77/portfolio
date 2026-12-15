/**
 * t9.js — classic multi-tap text entry (pure, testable).
 *
 * Keys 2–9 cycle letters and end on the digit; 1 cycles punctuation; * cycles
 * symbols; 0 inserts a space; # toggles caps. The same key must be pressed
 * again within `timeout` ms to cycle the last character.
 */

const LETTERS = {
  2: 'abc2',
  3: 'def3',
  4: 'ghi4',
  5: 'jkl5',
  6: 'mno6',
  7: 'pqrs7',
  8: 'tuv8',
  9: 'wxyz9'
};

const PUNCT = '.,!?\'"1';
const SYMBOLS = '.,!?@#&*()-_+=/\\';

export class T9Input {
  constructor(options = {}) {
    this.value = String(options.value || '');
    this.timeout = Number(options.timeout) || 900;
    this.lastKey = null;
    this.lastAt = 0;
    this.cycle = 0;
    this.caps = Boolean(options.caps);
  }

  get length() { return this.value.length; }

  press(key, now = Date.now()) {
    key = String(key);
    if (key === '#') {
      this.caps = !this.caps;
      this.lastKey = null;
      return this.value;
    }
    if (key === '0') {
      this.value += ' ';
      this.lastKey = '0';
      this.lastAt = now;
      this.cycle = 0;
      return this.value;
    }
    let chars;
    if (key === '1') chars = PUNCT;
    else if (key === '*') chars = SYMBOLS;
    else chars = LETTERS[key];
    if (!chars) return this.value;

    if (key === this.lastKey && now - this.lastAt < this.timeout) {
      this.value = this.value.slice(0, -1);
      this.cycle = (this.cycle + 1) % chars.length;
    } else {
      this.cycle = 0;
    }
    let char = chars[this.cycle];
    if (this.caps && /[a-z]/.test(char)) char = char.toUpperCase();
    this.value += char;
    this.lastKey = key;
    this.lastAt = now;
    return this.value;
  }

  /**
   * Direct text entry for a full keyboard: appends one character without the
   * multi-tap cycle. Returns false when the value is already at `limit`.
   */
  insert(char, limit = Infinity) {
    const text = String(char || '');
    if (!text || this.value.length + text.length > limit) return false;
    let next = text;
    if (this.caps && text.length === 1 && /[a-z]/.test(text)) next = text.toUpperCase();
    this.value += next;
    this.lastKey = null;
    this.cycle = 0;
    return true;
  }

  backspace() {
    this.value = this.value.slice(0, -1);
    this.lastKey = null;
    this.cycle = 0;
    return this.value;
  }

  clear() {
    this.value = '';
    this.lastKey = null;
    this.cycle = 0;
    return this.value;
  }

  setValue(value) {
    this.value = String(value || '');
    this.lastKey = null;
    this.cycle = 0;
    return this.value;
  }
}
