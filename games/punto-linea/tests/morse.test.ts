import { describe, expect, it } from "vitest";
import {
  DIGITS, LETTERS, MORSE_CODES, PROSIGNS, classifyPress, codeElements, decodeMorse, encodeMorse,
  matchesSymbol, morseEvents, prettyMorse, symbolCode, symbolsToMorse, timingFor, totalDuration
} from "../src/data/morse";

describe("Morse codec", () => {
  it("covers the complete alphabet, digits and base punctuation", () => {
    expect(LETTERS).toHaveLength(26);
    expect(DIGITS).toHaveLength(10);
    for (const ch of [...LETTERS, ...DIGITS]) {
      expect(MORSE_CODES[ch], ch).toMatch(/^[.-]{1,5}$/);
    }
    expect(MORSE_CODES.A).toBe(".-");
    expect(MORSE_CODES.E).toBe(".");
    expect(MORSE_CODES.T).toBe("-");
    expect(MORSE_CODES["0"]).toBe("-----");
    expect(MORSE_CODES["9"]).toBe("----.");
    expect(MORSE_CODES["?"]).toBe("..--..");
  });

  it("encodes and decodes words and phrases", () => {
    expect(encodeMorse("SOS")).toBe("...---...");
    expect(encodeMorse("CQ DE I4RON K")).toBe("-.-.--.- / -.. . / .. ....- .-. --- -. / -.-");
    expect(encodeMorse("aria serena")).toBe(".- .-. .. .- / ... . .-. . -. .-");
    expect(decodeMorse(encodeMorse("ARIA SERENA"))).toBe("ARIA SERENA");
    expect(decodeMorse(".- .-. .. .- / ... . .-. . -. .-")).toBe("ARIA SERENA");
    expect(decodeMorse("...---...")).toBe("SOS");
    expect(decodeMorse(".-.-.- --..-- ..--..")).toBe(".,?");
    expect(decodeMorse(".- .-.-.- --..--", { raw: true })).toBe("A.,");
    expect(decodeMorse("")).toBe("");
  });

  it("exposes prosigns and long radio tokens", () => {
    expect(PROSIGNS.SOS).toBe("...---...");
    expect(PROSIGNS.CQ).toBe("-.-.--.-");
    expect(PROSIGNS["73"]).toBe("--... ...--");
    expect(symbolCode("SOS")).toBe("...---...");
    expect(symbolCode("AR")).toBe(".-.-.");
    expect(symbolCode("QTH")).toBe("--.--....");
    expect(encodeMorse("QTH")).toBe("--.- - ....");
    expect(symbolsToMorse(["E", "T", "AR"])).toBe(". - .-.-.");
    expect(matchesSymbol(".-", "A")).toBe(true);
    expect(matchesSymbol(". -", "A")).toBe(true);
    expect(matchesSymbol(".-", "N")).toBe(false);
    expect(matchesSymbol("...---...", "SOS")).toBe(true);
    expect(codeElements(".- -")).toEqual([".", "-", "-"]);
    expect(prettyMorse(".-")).toBe("· —");
  });
});

describe("timing and key presses", () => {
  it("keeps the 1:3 element ratio and spaces with WPM", () => {
    const t = timingFor(10);
    expect(t.dot).toBeCloseTo(0.12, 5);
    expect(t.dash).toBeCloseTo(t.dot * 3, 5);
    expect(t.intraGap).toBeCloseTo(t.dot, 5);
    expect(t.letterGap).toBeCloseTo(t.dot * 3, 5);
    expect(t.wordGap).toBeCloseTo(t.dot * 7, 5);
    expect(timingFor(12, 6).dot).toBeCloseTo(0.1, 5);
    expect(timingFor(12, 6).letterGap).toBeCloseTo(timingFor(12, 6).dot * 6, 5);
    expect(timingFor(5).wpm).toBe(5);
    expect(timingFor(99).wpm).toBe(12);
    expect(timingFor(2).wpm).toBe(5);
  });

  it("builds contiguous tone/gap events", () => {
    const timing = timingFor(10);
    const events = morseEvents(". -", timing);
    expect(events.map((e) => e.kind)).toEqual(["tone", "gap", "tone"]);
    expect(events[0].element).toBe(".");
    expect(events[1].gap).toBe("letter");
    expect(events[2].element).toBe("-");
    expect(events[2].start).toBeCloseTo(events[0].duration + timing.letterGap, 5);
    const inside = morseEvents(".-", timing);
    expect(inside.map((e) => e.kind)).toEqual(["tone", "gap", "tone"]);
    expect(inside.some((e) => e.gap === "intra")).toBe(true);
    // contiguous time with no overlap
    for (let i = 1; i < events.length; i += 1) {
      expect(events[i].start).toBeCloseTo(events[i - 1].start + events[i - 1].duration, 5);
    }
    expect(totalDuration(events)).toBeGreaterThan(0);
    const word = morseEvents("... / ---", timing);
    expect(word.some((e) => e.gap === "word")).toBe(true);
  });

  it("classifies held key presses into dots and dashes", () => {
    const unitMs = timingFor(8).dot * 1000;
    expect(classifyPress(10, 8)).toBeNull();
    expect(classifyPress(unitMs * 0.7, 8)).toBe(".");
    expect(classifyPress(unitMs * 2.3, 8)).toBe("-");
    expect(classifyPress(unitMs * 1.99, 8)).toBe(".");
  });
});
