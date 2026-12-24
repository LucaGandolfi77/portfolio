import './style.css';
import JSZip from 'jszip';
import { computeWaveformPeaks, encodeWavBlob } from './audio/dsp';
import { encodePcmToMp3, type EncodedMp3Result } from './audio/mp3Encoder';
import { MP3_PRESETS, type Mp3Preset } from './audio/mp3Presets';
import { listVault, removeFromVault, saveToVault, type VaultAudiobook } from './audio/vault';
import {
  estimateDurationSeconds,
  estimateMp3Bytes,
  formatBytes,
  formatDuration,
  splitIntoSpeechChunks,
  type ParsedDocument,
} from './parsers/chunker';
import { parsePlainText, parseUploadedFile } from './parsers/documentParser';
import { TtsManager, type SynthesisResult } from './tts/ttsManager';
import { SystemReader, localVoicesFor } from './tts/systemReader';
import { guessLanguage } from './parsers/italianNormalizer';
import {
  PIPER_VOICES,
  getVoicesForEngine,
  type KokoroDevice,
  type KokoroDtype,
  type TtsEngineId,
} from './tts/voices';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register('./sw.js', { scope: './' });
}

const SAMPLE_TEXT =
  'Welcome to VoxForge Studio. Drop any PDF, EPUB, Markdown, or text file to generate natural neural speech right inside your browser, completely free and private. Once synthesized, export mastered MP3 files at multiple bitrates and file sizes instantaneously.';

const app = document.getElementById('app')!;
const ttsManager = new TtsManager();

let activeTab: 'studio' | 'vault' = 'studio';
let currentDoc: ParsedDocument = parsePlainText(SAMPLE_TEXT, 'VoxForge Demo');
let directText = SAMPLE_TEXT;

let engine: TtsEngineId = 'kokoro';
let voiceId = 'af_heart';
let dtype: KokoroDtype = 'q8';
let device: KokoroDevice = 'auto';
let speed = 1.0;
let chapterPauseMs = 650;
let applyMastering = true;
let trimSilence = true;
let selectedPresetId = 'podcast_std';

let isBusy = false;
let statusMessage = 'Ready · 100% Free Local Neural TTS';
let statusProgress = 0;
let detectedHardware = 'Checking GPU...';

let lastSynth: SynthesisResult | null = null;
let encodedVariants = new Map<string, EncodedMp3Result>();
let activePlaybackPresetId = 'podcast_std';
let activeAudioUrl: string | null = null;
let vaultItems: VaultAudiobook[] = [];

const reader =
  'speechSynthesis' in window
    ? new SystemReader({ synth: window.speechSynthesis, createUtterance: (t) => new SpeechSynthesisUtterance(t) })
    : null;
let readerVoiceUri = '';

async function detectHardwareBadge(): Promise<void> {
  const nav = navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown | null> } };
  if (nav.gpu) {
    try {
      const adapter = await nav.gpu.requestAdapter();
      detectedHardware = adapter ? 'WebGPU Accelerated' : 'WASM CPU Ready';
      render();
      return;
    } catch {
      // fall through
    }
  }
  detectedHardware = 'WASM CPU Ready';
  render();
}

function getEnabledWords(): number {
  return currentDoc.sections.reduce((s, sec) => (sec.enabled ? s + sec.wordCount : s), 0);
}

function getSelectedPreset(): Mp3Preset {
  return MP3_PRESETS.find((p) => p.id === selectedPresetId) ?? MP3_PRESETS[2];
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function currentVoiceLang(): string {
  return getVoicesForEngine(engine).find((v) => v.id === voiceId)?.lang ?? '';
}

function sanitizeFileBase(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // città -> citta, not citt-
    .toLowerCase().replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'voxforge-audio';
}

function drawWaveform(canvas: HTMLCanvasElement, peaks: number[], playRatio = 0): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 500;
  const h = canvas.clientHeight || 76;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, w, h);
  const barW = w / peaks.length;
  const mid = h / 2;

  peaks.forEach((pk, idx) => {
    const x = idx * barW;
    const bh = Math.max(4, pk * (h - 14));
    const played = idx / peaks.length <= playRatio;
    ctx.fillStyle = played ? '#38bdf8' : '#334155';
    ctx.fillRect(x + 0.8, mid - bh / 2, Math.max(1.5, barW - 1.6), bh);
  });
}

function readerLang(): string {
  const guess = guessLanguage(currentDoc.sections.map((s) => s.text).join('\n').slice(0, 20000));
  return guess === 'unknown' ? navigator.language : guess;
}

function readerVoices(): SpeechSynthesisVoice[] {
  return reader ? localVoicesFor(window.speechSynthesis.getVoices(), readerLang()) : [];
}

function selectedReaderVoice(): SpeechSynthesisVoice | undefined {
  const voices = readerVoices();
  return voices.find((v) => v.voiceURI === readerVoiceUri) ?? voices[0];
}

function readerStatus(): string {
  if (!reader) return '';
  if (reader.state !== 'idle') {
    return `${reader.state === 'paused' ? 'In pausa' : 'Lettura'} · brano ${reader.index + 1} di ${reader.total} · ${reader.sectionTitle}`;
  }
  return reader.error
    ? `Lettura interrotta: ${reader.error}`
    : 'Voci del dispositivo: niente da scaricare, il testo non esce da qui. Non crea un MP3.';
}

function readerPanelHtml(): string {
  if (!reader) return '<small>Questo browser non può leggere ad alta voce.</small>';
  const voices = readerVoices();
  const chosen = selectedReaderVoice();
  if (!chosen) {
    return `<b>🔊 Leggi subito</b><small>Nessuna voce installata sul dispositivo per questa lingua (${escapeHtml(readerLang())}). Puoi aggiungerne una dalle impostazioni di sistema, oppure creare l'MP3 qui sotto.</small>`;
  }
  const { state } = reader;
  return `
    <div class="reader-row">
      ${
        state === 'idle'
          ? '<button id="read-play">🔊 Leggi subito</button>'
          : `<button id="read-play">${state === 'playing' ? '⏸ Pausa' : '▶ Riprendi'}</button><button id="read-stop">⏹ Ferma</button>`
      }
      <select id="read-voice" aria-label="Voce del dispositivo">
        ${voices.map((v) => `<option value="${escapeHtml(v.voiceURI)}" ${v === chosen ? 'selected' : ''}>${escapeHtml(v.name)}</option>`).join('')}
      </select>
    </div>
    <small id="read-status">${escapeHtml(readerStatus())}</small>`;
}

/** Redraws only the reader panel, so typing and scrolling elsewhere are not disturbed while it reads. */
function updateReaderDom(): void {
  const panel = document.getElementById('reader-panel');
  if (!panel) return;
  const focusedId = panel.contains(document.activeElement) ? document.activeElement!.id : '';
  panel.innerHTML = readerPanelHtml();
  bindReaderEvents();
  if (focusedId) (document.getElementById(focusedId) ?? document.getElementById('read-play'))?.focus();
}

function bindReaderEvents(): void {
  document.getElementById('read-play')?.addEventListener('click', () => {
    if (!reader) return;
    if (reader.state === 'playing') return reader.pause();
    if (reader.state === 'paused') return reader.resume();
    const voice = selectedReaderVoice();
    const chunks = splitIntoSpeechChunks(currentDoc.sections, 230, chapterPauseMs, readerLang());
    if (!voice || chunks.length === 0) return;
    reader.rate = speed;
    reader.start(chunks, voice);
  });
  document.getElementById('read-stop')?.addEventListener('click', () => reader?.stop());
  document.getElementById('read-voice')?.addEventListener('change', (e) => {
    readerVoiceUri = (e.target as HTMLSelectElement).value;
    const voice = selectedReaderVoice();
    if (voice) reader?.setVoice(voice);
  });
}

async function handleFileLoad(file: File): Promise<void> {
  reader?.stop();
  isBusy = true;
  statusMessage = `Parsing ${file.name}...`;
  statusProgress = 0.1;
  render();
  try {
    currentDoc = await parseUploadedFile(file);
    directText = currentDoc.sections.map((s) => s.text).join('\n\n');
    statusMessage = `Loaded "${currentDoc.title}" (${currentDoc.sections.length} sections · ${currentDoc.totalWords} words)`;
    if (guessLanguage(directText) === 'it' && !currentVoiceLang().startsWith('it')) {
      // Kokoro in the browser has no Italian voice: an Italian book read by an English voice is unintelligible.
      engine = 'piper';
      voiceId = PIPER_VOICES.find((v) => v.lang.startsWith('it'))!.id;
      statusMessage += ' · Testo italiano: voce italiana Piper selezionata';
    }
    statusProgress = 0;
  } catch (err) {
    statusMessage = `Parse error: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    isBusy = false;
    render();
  }
}

async function runSynthesizeAndEncode(): Promise<void> {
  const chunks = splitIntoSpeechChunks(currentDoc.sections, 230, chapterPauseMs, currentVoiceLang());
  if (chunks.length === 0) {
    statusMessage = 'Please enter text or select at least one chapter/page.';
    render();
    return;
  }

  reader?.stop();
  isBusy = true;
  encodedVariants.clear();
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  statusProgress = 0.02;
  statusMessage = `Starting ${engine === 'kokoro' ? 'Kokoro-82M' : 'Piper VITS'} (${chunks.length} segments)...`;
  render();

  try {
    const synth = await ttsManager.synthesize(chunks, {
      engine,
      voice: voiceId,
      speed,
      dtype,
      device,
      trimSilence,
      onStatus: (msg, prog, dev) => {
        statusMessage = msg;
        statusProgress = prog * 0.88;
        if (dev) detectedHardware = `${dev.toUpperCase()} Active`;
        updateProgressDom();
      },
    });
    lastSynth = synth;

    const preset = getSelectedPreset();
    statusMessage = `Mastering & LAME MP3 encoding (${preset.kbps} kbps)...`;
    statusProgress = 0.92;
    updateProgressDom();

    const encoded = encodePcmToMp3(synth.pcm, synth.sampleRate, preset, applyMastering, (p) => {
      statusProgress = 0.9 + p * 0.1;
      updateProgressDom();
    });
    encodedVariants.set(preset.id, encoded);
    activePlaybackPresetId = preset.id;
    activeAudioUrl = URL.createObjectURL(encoded.blob);
    statusMessage = `Complete! ${formatDuration(encoded.durationSec)} audio -> ${formatBytes(encoded.bytes)} MP3 (${encoded.compressionRatio.toFixed(1)}× smaller than WAV)`;
    statusProgress = 1;
  } catch (err) {
    statusMessage = `Error: ${err instanceof Error ? err.message : String(err)}`;
    statusProgress = 0;
  } finally {
    isBusy = false;
    render();
  }
}

function ensureVariantEncoded(presetId: string): EncodedMp3Result | null {
  if (!lastSynth) return null;
  const existing = encodedVariants.get(presetId);
  if (existing) return existing;
  const preset = MP3_PRESETS.find((p) => p.id === presetId);
  if (!preset) return null;
  const result = encodePcmToMp3(lastSynth.pcm, lastSynth.sampleRate, preset, applyMastering);
  encodedVariants.set(presetId, result);
  return result;
}

async function exportAllPresetsZip(): Promise<void> {
  if (!lastSynth) return;
  statusMessage = 'Encoding all 6 MP3 compression levels into ZIP...';
  render();
  const zip = new JSZip();
  const base = sanitizeFileBase(currentDoc.title);
  for (const preset of MP3_PRESETS) {
    const res = ensureVariantEncoded(preset.id);
    if (res) {
      zip.file(`${base}-${preset.kbps}kbps-${preset.channels === 1 ? 'mono' : 'stereo'}.mp3`, res.blob);
    }
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(zipBlob, `${base}-all-mp3-sizes.zip`);
  statusMessage = `Exported ZIP with all 6 MP3 compression sizes (${formatBytes(zipBlob.size)})`;
  render();
}

function updateProgressDom(): void {
  const fill = document.getElementById('prog-fill');
  const txt = document.getElementById('prog-text');
  if (fill) fill.style.width = `${Math.round(statusProgress * 100)}%`;
  if (txt) txt.textContent = statusMessage;
}

async function refreshVault(): Promise<void> {
  vaultItems = await listVault();
  render();
}

function render(): void {
  const words = getEnabledWords();
  const estDur = estimateDurationSeconds(words, speed);
  const chunksCount = splitIntoSpeechChunks(currentDoc.sections, 230, chapterPauseMs).length;
  const voices = getVoicesForEngine(engine);

  app.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <h1>🎙 VoxForge Studio</h1>
        <p>PDF · EPUB · Markdown · Text → Free Local SOTA Neural TTS → Multi-Compression MP3</p>
      </div>
      <div class="badges">
        <span class="badge good">⚡ ${detectedHardware}</span>
        <span class="badge">🔒 100% Free & Local</span>
        <div class="tabs">
          <button class="${activeTab === 'studio' ? 'active' : ''}" id="tab-studio">Studio</button>
          <button class="${activeTab === 'vault' ? 'active' : ''}" id="tab-vault">Vault (${vaultItems.length})</button>
        </div>
      </div>
    </header>

    ${activeTab === 'vault' ? renderVaultView() : renderStudioView(words, estDur, chunksCount, voices)}
  `;

  app.querySelector('#tab-studio')!.addEventListener('click', () => {
    activeTab = 'studio';
    render();
  });
  app.querySelector('#tab-vault')!.addEventListener('click', () => {
    activeTab = 'vault';
    void refreshVault();
  });

  if (activeTab === 'vault') {
    bindVaultEvents();
  } else {
    bindStudioEvents();
  }
}

function renderStudioView(words: number, estDur: number, chunksCount: number, voices: ReturnType<typeof getVoicesForEngine>): string {
  const activeResult = encodedVariants.get(activePlaybackPresetId);

  return `
    <div class="grid-2">
      <!-- 1. DOCUMENT & TEXT INGESTION -->
      <section class="card">
        <h2>1. Document or Text Input <span class="badge">${currentDoc.sourceType.toUpperCase()}</span></h2>
        <div class="dropzone" id="dropzone">
          <strong>📄 Drop PDF, EPUB, Markdown (.md), or Text (.txt) here</strong>
          <small>or click to browse from your phone / computer</small>
          <small class="rights-note">Carica solo libri che hai il diritto di usare (tuoi, di pubblico dominio o con licenza). I file protetti da DRM non sono supportati. Il testo resta sul tuo dispositivo.</small>
          <input type="file" id="file-input" accept=".pdf,.epub,.md,.markdown,.txt,application/pdf,application/epub+zip,text/plain,text/markdown" hidden />
        </div>

        <label class="field">Document Title
          <input type="text" id="doc-title" value="${escapeHtml(currentDoc.title)}" />
        </label>

        ${
          currentDoc.sections.length > 1
            ? `
          <div class="row" style="justify-content:space-between">
            <span style="font-size:12px;color:var(--muted)">Chapters / Pages (${currentDoc.sections.filter((s) => s.enabled).length}/${currentDoc.sections.length} selected)</span>
            <div style="display:flex;gap:6px;flex:0 0 auto">
              <button id="sec-all" style="padding:4px 8px;font-size:11px">All</button>
              <button id="sec-first5" style="padding:4px 8px;font-size:11px">First 5</button>
              <button id="sec-none" style="padding:4px 8px;font-size:11px">None</button>
            </div>
          </div>
          <div class="sections-box">
            ${currentDoc.sections
              .map(
                (sec) => `
              <div class="sec-item">
                <label>
                  <input type="checkbox" data-sec-id="${sec.id}" ${sec.enabled ? 'checked' : ''} />
                  <span>${escapeHtml(sec.title)}</span>
                </label>
                <span style="color:var(--muted)">${sec.wordCount} w</span>
              </div>`,
              )
              .join('')}
          </div>`
            : `
          <label class="field">Direct Text (paste or edit)
            <textarea id="direct-text">${escapeHtml(directText)}</textarea>
          </label>`
        }

        <div class="stats-strip">
          <span class="stat-pill"><b>${words.toLocaleString()}</b> words</span>
          <span class="stat-pill">Est. <b>${formatDuration(estDur)}</b></span>
          <span class="stat-pill"><b>${chunksCount}</b> neural chunks</span>
        </div>

        <div class="reader-panel" id="reader-panel">${readerPanelHtml()}</div>
      </section>

      <!-- 2. SOTA NEURAL TTS ENGINE -->
      <section class="card">
        <h2>2. Free SOTA Neural TTS Engine</h2>
        <div class="row">
          <button id="eng-kokoro" class="${engine === 'kokoro' ? 'active' : ''}">
            🌟 Kokoro-82M v1.0<br/><small style="font-weight:400;color:var(--muted)">SOTA Studio English · WebGPU/WASM</small>
          </button>
          <button id="eng-piper" class="${engine === 'piper' ? 'active' : ''}">
            🌍 Piper Neural VITS<br/><small style="font-weight:400;color:var(--muted)">Multilingual (IT/EN/ES/FR/DE) · Fast</small>
          </button>
        </div>

        <label class="field">Voice Model
          <select id="voice-sel">
            ${voices
              .map(
                (v) =>
                  `<option value="${v.id}" ${v.id === voiceId ? 'selected' : ''}>${v.name} [${v.gender}] — ${v.note}</option>`,
              )
              .join('')}
          </select>
        </label>

        ${
          engine === 'kokoro'
            ? `
          <div class="row">
            <label class="field">Model Quantization
              <select id="dtype-sel">
                <option value="q8" ${dtype === 'q8' ? 'selected' : ''}>q8 (~92 MB · Best Quality/Size)</option>
                <option value="q4" ${dtype === 'q4' ? 'selected' : ''}>q4 (~45 MB · Fast Mobile)</option>
                <option value="fp32" ${dtype === 'fp32' ? 'selected' : ''}>fp32 (WebGPU Max Precision)</option>
              </select>
            </label>
            <label class="field">Compute Device
              <select id="dev-sel">
                <option value="auto" ${device === 'auto' ? 'selected' : ''}>Auto (WebGPU → WASM)</option>
                <option value="webgpu" ${device === 'webgpu' ? 'selected' : ''}>WebGPU</option>
                <option value="wasm" ${device === 'wasm' ? 'selected' : ''}>WASM CPU</option>
              </select>
            </label>
          </div>`
            : ''
        }

        <div class="row">
          <label class="field">Speaking Speed: <b>${speed.toFixed(2)}×</b>
            <input type="range" id="speed-rng" min="0.75" max="1.45" step="0.05" value="${speed}" />
          </label>
          <label class="field">Chapter Pause: <b>${chapterPauseMs} ms</b>
            <input type="range" id="pause-rng" min="250" max="1100" step="50" value="${chapterPauseMs}" />
          </label>
        </div>

        <label class="toggle-line">
          <input type="checkbox" id="chk-master" ${applyMastering ? 'checked' : ''} />
          <span>Broadcast Loudness Mastering (-16 LUFS RMS + Soft Limiter)</span>
        </label>
        <label class="toggle-line">
          <input type="checkbox" id="chk-trim" ${trimSilence ? 'checked' : ''} />
          <span>Trim Dead Edge Silence Between Sentences</span>
        </label>
      </section>
    </div>

    <!-- 3. MP3 COMPRESSION & SIZE PRESETS -->
    <section class="card">
      <h2>3. MP3 Compression & File Size Preset <span style="font-size:12px;color:var(--muted)">LAME MP3 · Re-encode any size instantly after synthesis</span></h2>
      <div class="preset-grid">
        ${MP3_PRESETS.map((p) => {
          const estBytes = estimateMp3Bytes(estDur, p.kbps);
          return `
            <button class="preset-card ${p.id === selectedPresetId ? 'selected' : ''}" data-preset="${p.id}">
              <div class="top">
                <span>${p.kbps} kbps · ${p.channels === 1 ? 'Mono' : 'Stereo'}</span>
                <span class="tag">${p.badge}</span>
              </div>
              <small>${p.name} (${p.sampleRate / 1000} kHz)</small>
              <span class="est">Est. ${formatBytes(estBytes)}</span>
            </button>
          `;
        }).join('')}
      </div>

      <div class="row">
        <button id="btn-run" class="primary" ${isBusy ? 'disabled' : ''}>
          ${isBusy ? '⏳ Synthesizing Speech...' : `⚡ Synthesize Speech & Encode ${getSelectedPreset().kbps} kbps MP3`}
        </button>
        ${isBusy ? `<button id="btn-cancel" class="danger" style="flex:0 0 auto">✕ Cancel</button>` : ''}
      </div>

      <div class="progress-wrap">
        <div class="progress-bar"><div class="progress-fill" id="prog-fill" style="width:${Math.round(statusProgress * 100)}%"></div></div>
        <small id="prog-text" style="color:var(--muted)">${escapeHtml(statusMessage)}</small>
      </div>
    </section>

    <!-- 4. PLAYER & MULTI-COMPRESSION EXPORT MATRIX -->
    ${
      lastSynth && activeResult && activeAudioUrl
        ? `
      <section class="card">
        <h2>4. Mastered MP3 Player & Multi-Size Export Studio</h2>
        <canvas class="waveform" id="waveform"></canvas>
        <audio id="audio-player" controls src="${activeAudioUrl}"></audio>

        <div class="row">
          <button id="btn-dl-active" class="primary">⬇ Download ${activeResult.preset.kbps}k MP3 (${formatBytes(activeResult.bytes)})</button>
          <button id="btn-save-vault">💾 Save to Offline Vault</button>
          <button id="btn-dl-wav">🎼 Lossless WAV (${formatBytes(activeResult.rawWavBytes)})</button>
          <button id="btn-dl-zip">📦 Batch Export All 6 Sizes (.zip)</button>
        </div>

        <h3 style="margin:6px 0 0;font-size:13px;color:var(--accent-2)">Instant Multi-Compression Matrix (Zero Re-Synthesis!)</h3>
        <table class="matrix-table">
          <thead>
            <tr>
              <th>Preset</th>
              <th>Format</th>
              <th>File Size</th>
              <th>Ratio vs WAV</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${MP3_PRESETS.map((p) => {
              const enc = encodedVariants.get(p.id);
              return `
                <tr>
                  <td><b>${p.name}</b></td>
                  <td>${p.kbps} kbps · ${p.sampleRate / 1000} kHz · ${p.channels === 1 ? 'Mono' : 'Stereo'}</td>
                  <td>${enc ? `<b style="color:var(--good)">${formatBytes(enc.bytes)}</b>` : `~${formatBytes(estimateMp3Bytes(lastSynth!.durationSec, p.kbps))}`}</td>
                  <td>${enc ? `${enc.compressionRatio.toFixed(1)}×` : '—'}</td>
                  <td>
                    <button data-enc-dl="${p.id}" style="padding:5px 10px;font-size:11px">
                      ${enc ? '⬇ Download' : '⚙ Encode & Download'}
                    </button>
                    <button data-enc-play="${p.id}" style="padding:5px 10px;font-size:11px">▶</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </section>`
        : ''
    }
  `;
}

function renderVaultView(): string {
  if (vaultItems.length === 0) {
    return `<section class="card"><h2>Offline Audiobook Vault</h2><p style="color:var(--muted)">No saved MP3 audiobooks yet. Generate an MP3 in Studio and click "Save to Offline Vault" to keep it playable offline.</p></section>`;
  }
  return `
    <section class="card">
      <h2>Offline Audiobook Vault (${vaultItems.length} saved locally in IndexedDB)</h2>
      <div class="vault-list">
        ${vaultItems
          .map(
            (item) => `
          <div class="vault-item">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <b>${escapeHtml(item.title)}</b>
                <div style="font-size:11px;color:var(--muted)">${item.engine} · ${item.voice} · ${item.presetName} (${item.kbps} kbps) · ${formatDuration(item.durationSec)} · ${formatBytes(item.bytes)}</div>
              </div>
              <div style="display:flex;gap:6px">
                <button data-v-dl="${item.id}">⬇ MP3</button>
                <button data-v-del="${item.id}" class="danger">🗑</button>
              </div>
            </div>
            <audio controls src="${URL.createObjectURL(item.blob)}"></audio>
          </div>`,
          )
          .join('')}
      </div>
    </section>
  `;
}

function bindStudioEvents(): void {
  bindReaderEvents();
  const dropzone = app.querySelector('#dropzone') as HTMLElement;
  const fileInput = app.querySelector('#file-input') as HTMLInputElement;

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    const f = e.dataTransfer?.files?.[0];
    if (f) void handleFileLoad(f);
  });
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) void handleFileLoad(f);
  });

  const titleInp = app.querySelector('#doc-title') as HTMLInputElement;
  titleInp.addEventListener('input', () => {
    currentDoc.title = titleInp.value;
  });

  const directArea = app.querySelector('#direct-text') as HTMLTextAreaElement | null;
  if (directArea) {
    directArea.addEventListener('input', () => {
      directText = directArea.value;
      currentDoc = parsePlainText(directText, currentDoc.title || 'Untitled Note');
      const statsEl = app.querySelector('.stats-strip');
      if (statsEl) {
        const w = getEnabledWords();
        statsEl.innerHTML = `<span class="stat-pill"><b>${w.toLocaleString()}</b> words</span>
          <span class="stat-pill">Est. <b>${formatDuration(estimateDurationSeconds(w, speed))}</b></span>
          <span class="stat-pill"><b>${splitIntoSpeechChunks(currentDoc.sections, 230, chapterPauseMs).length}</b> neural chunks</span>`;
      }
      if (reader?.state === 'idle') updateReaderDom(); // the language may have changed
      else reader?.stop();
    });
  }

  app.querySelector('#sec-all')?.addEventListener('click', () => {
    currentDoc.sections.forEach((s) => (s.enabled = true));
    render();
  });
  app.querySelector('#sec-first5')?.addEventListener('click', () => {
    currentDoc.sections.forEach((s, i) => (s.enabled = i < 5));
    render();
  });
  app.querySelector('#sec-none')?.addEventListener('click', () => {
    currentDoc.sections.forEach((s) => (s.enabled = false));
    render();
  });
  app.querySelectorAll('[data-sec-id]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = cb.getAttribute('data-sec-id');
      const sec = currentDoc.sections.find((s) => s.id === id);
      if (sec) sec.enabled = (cb as HTMLInputElement).checked;
      render();
    });
  });

  app.querySelector('#eng-kokoro')?.addEventListener('click', () => {
    engine = 'kokoro';
    voiceId = getVoicesForEngine('kokoro')[0].id;
    render();
  });
  app.querySelector('#eng-piper')?.addEventListener('click', () => {
    engine = 'piper';
    voiceId = getVoicesForEngine('piper')[0].id;
    render();
  });

  (app.querySelector('#voice-sel') as HTMLSelectElement).addEventListener('change', (e) => {
    voiceId = (e.target as HTMLSelectElement).value;
  });
  (app.querySelector('#dtype-sel') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
    dtype = (e.target as HTMLSelectElement).value as KokoroDtype;
  });
  (app.querySelector('#dev-sel') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
    device = (e.target as HTMLSelectElement).value as KokoroDevice;
  });
  (app.querySelector('#speed-rng') as HTMLInputElement).addEventListener('input', (e) => {
    speed = Number((e.target as HTMLInputElement).value);
    if (reader) reader.rate = speed; // from the next sentence
    render();
  });
  (app.querySelector('#pause-rng') as HTMLInputElement).addEventListener('input', (e) => {
    chapterPauseMs = Number((e.target as HTMLInputElement).value);
    render();
  });
  (app.querySelector('#chk-master') as HTMLInputElement).addEventListener('change', (e) => {
    applyMastering = (e.target as HTMLInputElement).checked;
  });
  (app.querySelector('#chk-trim') as HTMLInputElement).addEventListener('change', (e) => {
    trimSilence = (e.target as HTMLInputElement).checked;
  });

  app.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPresetId = btn.getAttribute('data-preset')!;
      render();
    });
  });

  app.querySelector('#btn-run')?.addEventListener('click', () => void runSynthesizeAndEncode());
  app.querySelector('#btn-cancel')?.addEventListener('click', () => ttsManager.cancel());

  // Waveform & Export Studio
  const waveCanvas = app.querySelector('#waveform') as HTMLCanvasElement | null;
  const audioEl = app.querySelector('#audio-player') as HTMLAudioElement | null;
  if (waveCanvas && lastSynth) {
    const peaks = computeWaveformPeaks(lastSynth.pcm, 140);
    drawWaveform(waveCanvas, peaks, 0);
    if (audioEl) {
      audioEl.addEventListener('timeupdate', () => {
        const ratio = audioEl.duration ? audioEl.currentTime / audioEl.duration : 0;
        drawWaveform(waveCanvas, peaks, ratio);
      });
      waveCanvas.addEventListener('click', (e) => {
        const rect = waveCanvas.getBoundingClientRect();
        const r = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        if (audioEl.duration) audioEl.currentTime = r * audioEl.duration;
      });
    }
  }

  app.querySelector('#btn-dl-active')?.addEventListener('click', () => {
    const res = encodedVariants.get(activePlaybackPresetId);
    if (!res) return;
    downloadBlob(res.blob, `${sanitizeFileBase(currentDoc.title)}-${res.preset.kbps}kbps.mp3`);
  });

  app.querySelector('#btn-save-vault')?.addEventListener('click', async () => {
    const res = encodedVariants.get(activePlaybackPresetId);
    if (!res) return;
    await saveToVault({
      id: `vf-${Date.now()}`,
      title: currentDoc.title,
      engine: engine === 'kokoro' ? 'Kokoro-82M' : 'Piper VITS',
      voice: voiceId,
      presetName: res.preset.name,
      kbps: res.preset.kbps,
      durationSec: res.durationSec,
      bytes: res.bytes,
      createdAt: Date.now(),
      blob: res.blob,
    });
    statusMessage = `Saved "${currentDoc.title}" to Offline Vault!`;
    await refreshVault();
  });

  app.querySelector('#btn-dl-wav')?.addEventListener('click', () => {
    if (!lastSynth) return;
    const wav = encodeWavBlob(lastSynth.pcm, lastSynth.sampleRate);
    downloadBlob(wav, `${sanitizeFileBase(currentDoc.title)}-lossless.wav`);
  });

  app.querySelector('#btn-dl-zip')?.addEventListener('click', () => void exportAllPresetsZip());

  app.querySelectorAll('[data-enc-dl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.getAttribute('data-enc-dl')!;
      const res = ensureVariantEncoded(pid);
      if (res) {
        downloadBlob(res.blob, `${sanitizeFileBase(currentDoc.title)}-${res.preset.kbps}kbps.mp3`);
        render();
      }
    });
  });

  app.querySelectorAll('[data-enc-play]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.getAttribute('data-enc-play')!;
      const res = ensureVariantEncoded(pid);
      if (res) {
        if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl);
        activePlaybackPresetId = pid;
        activeAudioUrl = URL.createObjectURL(res.blob);
        render();
      }
    });
  });
}

function bindVaultEvents(): void {
  app.querySelectorAll('[data-v-dl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = vaultItems.find((v) => v.id === btn.getAttribute('data-v-dl'));
      if (item) downloadBlob(item.blob, `${sanitizeFileBase(item.title)}-${item.kbps}kbps.mp3`);
    });
  });
  app.querySelectorAll('[data-v-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await removeFromVault(btn.getAttribute('data-v-del')!);
      await refreshVault();
    });
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

if (reader) {
  let shownState = reader.state;
  reader.onChange = () => {
    const statusEl = document.getElementById('read-status');
    // Between sentences only the status line changes: redrawing the panel would close an open voice menu.
    if (statusEl && reader.state === shownState) statusEl.textContent = readerStatus();
    else updateReaderDom();
    shownState = reader.state;
  };
  window.speechSynthesis.addEventListener?.('voiceschanged', updateReaderDom); // voices load late
  window.addEventListener('pagehide', () => reader.stop());
}

void detectHardwareBadge();
void refreshVault();
render();
