/**
 * audio.js — Web Audio cues, haptics and speech voice coach.
 */

const VOICE_LANG = {
  en: 'en-US', it: 'it-IT', es: 'es-ES', fr: 'fr-FR', de: 'de-DE',
  tr: 'tr-TR', ru: 'ru-RU', zh: 'zh-CN', pl: 'pl-PL', ko: 'ko-KR'
};

export function createCoach({ sound = true, voice = false, getLang = () => 'en' } = {}) {
  let ctx = null;
  let soundOn = !!sound;
  let voiceOn = !!voice;

  function ensure() {
    if (!soundOn) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ctx && AC) ctx = new AC();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function tone(freq, dur, delay = 0, type = 'sine', vol = 0.18) {
    if (!soundOn) return;
    const context = ensure();
    if (!context) return;
    try {
      const t0 = context.currentTime + delay;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.06);
    } catch (e) { /* ignore */ }
  }

  function buzz(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) { /* ignore */ }
  }

  function say(text) {
    if (!voiceOn || !text) return;
    try {
      if (!('speechSynthesis' in window)) return;
      const utterance = new SpeechSynthesisUtterance(text);
      const lang = getLang();
      utterance.lang = VOICE_LANG[lang] || lang || 'en-US';
      utterance.rate = 1.02;
      utterance.pitch = 1.05;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } catch (e) { /* ignore */ }
  }

  return {
    unlock() { ensure(); },
    setSound(value) {
      soundOn = !!value;
      if (!soundOn && ctx) {
        try { ctx.suspend(); } catch (e) { /* ignore */ }
      }
    },
    setVoice(value) {
      voiceOn = !!value;
      if (!voiceOn && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
      }
    },
    get sound() { return soundOn; },
    get voice() { return voiceOn; },
    workCue() { tone(660, 0.15, 0); tone(880, 0.15, 0.18); buzz(80); },
    restCue() { tone(440, 0.12, 0); tone(440, 0.12, 0.16); buzz([40, 40, 40]); },
    doneCue() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, i * 0.14)); buzz([120, 60, 120]); },
    tickCue() { tone(880, 0.06, 0, 'square', 0.07); },
    errorCue() { tone(180, 0.22, 0, 'sawtooth', 0.05); },
    say
  };
}
