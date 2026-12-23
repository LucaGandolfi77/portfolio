import { normalizeItalian } from './italianNormalizer';

export interface SpeechChunk {
  index: number;
  text: string;
  pauseAfterMs: number;
  sectionTitle?: string;
}

export interface DocumentSection {
  id: string;
  title: string;
  text: string;
  wordCount: number;
  enabled: boolean;
}

export interface ParsedDocument {
  title: string;
  sourceType: 'pdf' | 'epub' | 'md' | 'txt' | 'text';
  sections: DocumentSection[];
  totalWords: number;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2') // de-hyphenate PDF line wraps (accented letters too)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/(\d)\s*\u2013\s*(\d)/g, '$1-$2') // numeric ranges keep a plain hyphen
    .replace(/([.!?\u2026])[ \t]*[\u2013\u2014][ \t]*/g, '$1 ') // "Ancora? — rispose": the pause is already there
    .replace(/[ \t]*[\u2013\u2014][ \t]*/g, ', ') // dashes (dialogue, asides): a pause, never an English word
    .replace(/\u2026/g, '...')
    .replace(/https?:\/\/\S+/g, '') // drop raw URLs from speech
    .replace(/[ \t]+/g, ' ')
    .replace(/^[ ,]+/gm, '') // a line that opened with a dialogue dash
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function stripMarkdownToSpeech(md: string): string {
  const withoutCode = md
    .replace(/```[\s\S]*?```/g, '\n') // omit code blocks
    .replace(/`([^`]+)`/g, '$1');

  return cleanTextForSpeech(
    withoutCode
      .replace(/^---[\s\S]*?---\n?/m, '') // YAML frontmatter
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1') // images -> alt
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // links -> label
      .replace(/^#{1,6}\s+(.*)$/gm, '$1.\n') // headings -> sentence pause
      .replace(/^>\s?/gm, '')
      .replace(/^[-*+]\s+/gm, '')
      .replace(/^\d+\.\s+/gm, '')
      .replace(/[*_~]{1,3}/g, '')
      .replace(/\|/g, ', ')
      .replace(/<[^>]+>/g, ' '),
  );
}

export function splitIntoSpeechChunks(
  sections: DocumentSection[],
  maxChars = 240,
  chapterPauseMs = 700,
  lang = '',
): SpeechChunk[] {
  const italian = lang.toLowerCase().startsWith('it');
  const chunks: SpeechChunk[] = [];
  let idx = 0;

  for (const sec of sections) {
    if (!sec.enabled) continue;
    const base = cleanTextForSpeech(sec.text);
    const cleaned = italian ? normalizeItalian(base) : base;
    if (!cleaned) continue;

    const paragraphs = cleaned.split(/\n{2,}/).map((p) => p.replace(/\n/g, ' ').trim()).filter(Boolean);

    paragraphs.forEach((para, pIdx) => {
      const sentences = para.match(/[^.!?]+[.!?]*|[^.!?]+$/g) ?? [para];
      let buffer = '';

      const flush = (pauseMs: number) => {
        const text = buffer.trim();
        if (!text) return;
        chunks.push({
          index: idx++,
          text,
          pauseAfterMs: pauseMs,
          sectionTitle: sec.title,
        });
        buffer = '';
      };

      for (const rawSent of sentences) {
        const sent = rawSent.trim();
        if (!sent) continue;

        if (sent.length > maxChars) {
          flush(160);
          const words = sent.split(/\s+/);
          let cur = '';
          for (const w of words) {
            if ((cur + ' ' + w).trim().length > maxChars && cur) {
              chunks.push({ index: idx++, text: cur.trim(), pauseAfterMs: 120, sectionTitle: sec.title });
              cur = w;
            } else {
              cur = cur ? `${cur} ${w}` : w;
            }
          }
          if (cur.trim()) buffer = cur.trim();
          continue;
        }

        if ((buffer + ' ' + sent).trim().length > maxChars && buffer) {
          flush(160);
        }
        buffer = buffer ? `${buffer} ${sent}` : sent;
      }

      const isLastPara = pIdx === paragraphs.length - 1;
      flush(isLastPara ? chapterPauseMs : 380);
    });
  }

  return chunks;
}

export function estimateDurationSeconds(wordCount: number, speed = 1.0): number {
  const wpm = 152 * Math.max(0.5, speed);
  return Math.max(1, Math.round((wordCount / wpm) * 60));
}

export function estimateMp3Bytes(durationSec: number, kbps: number): number {
  return Math.round((durationSec * kbps * 1000) / 8);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}
