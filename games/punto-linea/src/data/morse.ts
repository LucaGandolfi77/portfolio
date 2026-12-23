/** Internazional Morse code: alphabet, digits, punctuation and radio prosigns. */
export type MorseElement = "." | "-";
export type MorseKey = "dot" | "dash" | "gap" | "letter" | "word";

export const MORSE_CODES: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....",
  I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.",
  Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-",
  Y: "-.--", Z: "--..",
  "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-",
  "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "/": "-..-.", "=": "-...-",
  "+": ".-.-.", "-": "-....-", ":": "---...", "'": ".----.", "!": "-.-.--",
  "(": "-.--.", ")": "-.--.-", '"': ".-..-.", "@": ".--.-.", "&": ".-..."
};

/** Amateur-radio procedural signs used in the story and the final QSO. */
export const PROSIGNS: Record<string, string> = {
  SOS: "...---...",
  CQ: "-.-.--.-",
  DE: "-.. .",
  K: "-.-",
  AR: ".-.-.",
  R: ".-.",
  AS: ".-...",
  SK: "...-.-",
  TU: "-..-",
  "73": "--... ...--",
  "88": "---.. ---..",
  "55": "..... .....",
  QTH: "--.- - ....",
  QSL: "--.- ... .-..",
  QRV: "--.- .-. ...-",
  "I4RON": ".. ....- .-. --- -.",
  "ARIA SERENA": ".- .-. .. .- / ... . .-. . -. .-"
};

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export const DIGITS = "0123456789".split("");
export const PUNCTUATION = [".", ",", "?", "/", "+", "="];

/** Prosignds are transmitted as one continuous rhythm (no inter-letter gap). */
export const PROSIGN_KEYS = ["SOS", "CQ", "AR", "AS", "SK", "73", "88", "55", "TU", "QSL", "QRV", "QTH"];

const REVERSE: Record<string, string> = {};
for (const [ch, code] of Object.entries(MORSE_CODES)) REVERSE[code] = ch;

export interface MorseTiming {
  /** Morse speed in words per minute (PARIS standard). */
  wpm: number;
  /** Farnsworth effective speed for character spacing; equals wpm for standard timing. */
  farnsworth: number;
  dot: number;
  dash: number;
  intraGap: number;
  letterGap: number;
  wordGap: number;
}

export function clampWpm(value: number): number {
  if (!Number.isFinite(value)) return 8;
  return Math.max(5, Math.min(12, Math.round(value * 2) / 2));
}

export function timingFor(wpm: number, farnsworth?: number): MorseTiming {
  const speed = clampWpm(wpm);
  const spacing = clampWpm(Math.min(farnsworth ?? speed, speed));
  const dot = 1.2 / speed;
  const ratio = speed / spacing;
  return {
    wpm: speed,
    farnsworth: spacing,
    dot,
    dash: dot * 3,
    intraGap: dot,
    letterGap: dot * 3 * ratio,
    wordGap: dot * 7 * ratio
  };
}

/** Characters in a token, keeping prosigns like SOS/CQ as a single symbol. */
export function tokenSymbols(token: string): string[] {
  const up = token.toUpperCase().trim();
  if (!up) return [];
  if (PROSIGNS[up]) return [up];
  return [...up].filter((ch) => ch in MORSE_CODES);
}

/** Code for a single character or a prosign token. */
export function symbolCode(symbol: string): string {
  const up = symbol.toUpperCase();
  if (PROSIGNS[up]) return PROSIGNS[up].replace(/\s+/g, "");
  return MORSE_CODES[up] ?? "";
}

/** Encodes text to Morse; letters are space-separated, words by " / ". */
export function encodeMorse(text: string, options: { prosigns?: boolean } = {}): string {
  const words = text.toUpperCase().trim().split(/\s+/).filter(Boolean);
  return words
    .map((word) => {
      const whole = options.prosigns !== false ? PROSIGNS[word] : undefined;
      if (whole) return whole;
      // Long words containing a prosign prefix ("CQ", "DE") split only if needed.
      if (options.prosigns !== false && /^(CQ|DE|SOS)[A-Z0-9]+$/.test(word)) {
        const prefix = word.startsWith("CQ") ? "CQ" : word.startsWith("DE") ? "DE" : "SOS";
        const rest = tokenSymbols(word.slice(prefix.length)).map(symbolCode);
        return [PROSIGNS[prefix], ...rest].join(" ");
      }
      return tokenSymbols(word).map(symbolCode).join(" ");
    })
    .join(" / ");
}

/** Decodes Morse back to text. Unknown groups are kept as "?" (or raw when raw=true). */
export function decodeMorse(morse: string, options: { raw?: boolean } = {}): string {
  const trimmed = morse.trim();
  if (!trimmed) return "";
  const reverse: Record<string, string> = { ...REVERSE };
  for (const [name, code] of Object.entries(PROSIGNS)) reverse[code] = name;
  return trimmed
    .split(/\s*\/\s*|\s{3,}/)
    .map((word) =>
      word
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((code) => {
          if (reverse[code]) return reverse[code];
          if (options.raw) return code;
          return tokenSymbols(code).join("") || "?";
        })
        .join("")
    )
    .filter(Boolean)
    .join(" ");
}

/** Splits a code string into "." / "-" elements. */
export function codeElements(code: string): MorseElement[] {
  return [...code.replace(/\s+/g, "")].filter((c): c is MorseElement => c === "." || c === "-");
}

export interface ToneEvent {
  /** "tone" sounds/light the lamp, "gap" is silence. */
  kind: "tone" | "gap";
  /** Element represented by a tone: "." or "-"; for gap, the gap class. */
  element?: MorseElement;
  gap?: "intra" | "letter" | "word";
  start: number;
  duration: number;
  /** Character/prosign index within the message. */
  tokenIndex: number;
}

/**
 * Expands Morse text into absolute-time tone/gap events for audio and the lamp.
 * `code` uses spaces between characters and "/" between words.
 */
export function morseEvents(input: string, timing: MorseTiming): ToneEvent[] {
  const events: ToneEvent[] = [];
  const words = input.trim().split(/\s*\/\s*/).filter(Boolean);
  let t = 0;
  let tokenIndex = 0;
  words.forEach((word, wIdx) => {
    const chars = word.trim().split(/\s+/).filter(Boolean);
    chars.forEach((code, cIdx) => {
      const elements = codeElements(code);
      elements.forEach((element, eIdx) => {
        const duration = element === "." ? timing.dot : timing.dash;
        events.push({ kind: "tone", element, start: t, duration, tokenIndex });
        t += duration;
        const isLastElement = eIdx === elements.length - 1;
        const isLastChar = cIdx === chars.length - 1;
        const isLastWord = wIdx === words.length - 1;
        if (!isLastElement) {
          events.push({ kind: "gap", gap: "intra", start: t, duration: timing.intraGap, tokenIndex });
          t += timing.intraGap;
        } else if (!isLastChar) {
          events.push({ kind: "gap", gap: "letter", start: t, duration: timing.letterGap, tokenIndex });
          t += timing.letterGap;
        } else if (!isLastWord) {
          events.push({ kind: "gap", gap: "word", start: t, duration: timing.wordGap, tokenIndex });
          t += timing.wordGap;
        }
      });
      tokenIndex += 1;
    });
  });
  return events;
}

export function totalDuration(events: ToneEvent[]): number {
  let end = 0;
  for (const ev of events) end = Math.max(end, ev.start + ev.duration);
  return end;
}

/** Builds events for a sequence of symbols (used by drills and review). */
export function symbolsToMorse(symbols: string[]): string {
  return symbols.map((symbol) => symbolCode(symbol)).filter(Boolean).join(" ");
}

/** Converts a held key press (ms) to a dot or dash, with forgiving thresholds. */
export function classifyPress(durationMs: number, wpm: number, ignoreBelowMs = 35): MorseElement | null {
  const unit = timingFor(wpm).dot * 1000;
  if (durationMs < ignoreBelowMs) return null;
  return durationMs < unit * 2 ? "." : "-";
}

/** A human-readable timing string for a symbol ("· − − ·" etc.). */
export function prettyMorse(code: string): string {
  return codeElements(code)
    .map((el) => (el === "." ? "·" : "—"))
    .join(" ");
}

/** Full Morse code for a token, prosign, word or phrase (spaces preserved). */
export function codeForText(text: string): string {
  const up = text.toUpperCase().trim();
  if (!up) return "";
  if (PROSIGNS[up]) return PROSIGNS[up];
  if (up.length === 1 && MORSE_CODES[up]) return MORSE_CODES[up];
  return encodeMorse(up);
}

/**
 * Validates a keyed attempt (dots and dashes) against a symbol, prosign,
 * word or phrase. Word/letter gaps are ignored because the telegraph key
 * only sends the rhythm of dots and dashes.
 */
export function matchesSymbol(input: string, symbol: string): boolean {
  const typed = [...input].filter((c) => c === "." || c === "-").join("");
  const target = codeElements(codeForText(symbol)).join("");
  return target.length > 0 && typed === target;
}

export function isProsign(value: string): boolean {
  return value.toUpperCase() in PROSIGNS;
}
