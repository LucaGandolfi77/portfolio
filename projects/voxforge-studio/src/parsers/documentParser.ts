import JSZip from 'jszip';
import {
  cleanTextForSpeech,
  countWords,
  stripMarkdownToSpeech,
  type DocumentSection,
  type ParsedDocument,
} from './chunker';

export function parsePlainText(text: string, title = 'Untitled Note'): ParsedDocument {
  const cleaned = cleanTextForSpeech(text);
  const words = countWords(cleaned);
  return {
    title,
    sourceType: 'text',
    sections: [
      {
        id: 'sec-1',
        title,
        text: cleaned,
        wordCount: words,
        enabled: true,
      },
    ],
    totalWords: words,
  };
}

export function parseMarkdownText(md: string, title = 'Markdown Document'): ParsedDocument {
  const rawSections = md.split(/^(?=#{1,2}\s+)/m).filter((s) => s.trim().length > 0);
  const sections: DocumentSection[] = [];

  rawSections.forEach((block, i) => {
    const headingMatch = block.match(/^#{1,2}\s+(.+)$/m);
    const secTitle = headingMatch ? headingMatch[1].trim() : `Section ${i + 1}`;
    const speech = stripMarkdownToSpeech(block);
    const wc = countWords(speech);
    if (wc > 0) {
      sections.push({
        id: `md-${i + 1}`,
        title: secTitle,
        text: speech,
        wordCount: wc,
        enabled: true,
      });
    }
  });

  if (sections.length === 0) {
    const speech = stripMarkdownToSpeech(md);
    const wc = countWords(speech);
    sections.push({ id: 'md-1', title, text: speech, wordCount: wc, enabled: true });
  }

  return {
    title,
    sourceType: 'md',
    sections,
    totalWords: sections.reduce((sum, s) => sum + s.wordCount, 0),
  };
}

/**
 * Drops page furniture from PDF pages: lines that are only a page number ("12", "- 12 -", "pag. 12")
 * and running headers/footers, i.e. a line among the first or last two of a page that repeats
 * (digits ignored) on at least half of the pages and on two or more of them.
 */
export function stripRunningHeaders(pages: string[][]): string[][] {
  const key = (line: string) => line.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
  const isPageNumber = (line: string) => /^(?:[-–—\s]*|pag(?:ina|\.)?\s*)\d{1,4}(?:\s*(?:\/|di)\s*\d{1,4})?[-–—\s]*$/i.test(line.trim());
  const edge = (lines: string[]) => {
    const body = lines.filter((l) => !isPageNumber(l));
    return new Set([...body.slice(0, 2), ...body.slice(-2)].map(key));
  };
  const counts = new Map<string, number>();
  for (const lines of pages) for (const k of edge(lines)) counts.set(k, (counts.get(k) ?? 0) + 1);
  const threshold = Math.max(2, Math.ceil(pages.length / 2));
  return pages.map((lines) => {
    const body = lines.filter((l) => !isPageNumber(l));
    const edges = new Set([...body.slice(0, 2), ...body.slice(-2)]);
    return body.filter((l) => !(edges.has(l) && (counts.get(key(l)) ?? 0) >= threshold));
  });
}

export async function parsePdfFile(buffer: ArrayBuffer, fileName: string): Promise<ParsedDocument> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const sections: DocumentSection[] = [];
  const pageLines: string[][] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = Math.round((item.transform?.[5] ?? 0) / 4);
      if (lastY !== null && Math.abs(y - lastY) > 1) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += (currentLine && !currentLine.endsWith(' ') && !item.str.startsWith(' ') ? ' ' : '') + item.str;
      }
      lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    pageLines.push(lines);
  }

  const cleanedPages = stripRunningHeaders(pageLines);
  for (let p = 1; p <= cleanedPages.length; p++) {
    const text = cleanTextForSpeech(cleanedPages[p - 1].join('\n'));
    const wc = countWords(text);
    if (wc > 0) {
      sections.push({
        id: `pdf-p${p}`,
        title: `Page ${p}`,
        text,
        wordCount: wc,
        enabled: true,
      });
    }
  }

  return {
    title: fileName.replace(/\.pdf$/i, ''),
    sourceType: 'pdf',
    sections,
    totalWords: sections.reduce((sum, s) => sum + s.wordCount, 0),
  };
}

function resolveZipPath(baseDir: string, href: string): string {
  const cleanHref = decodeURIComponent(href.split('#')[0]);
  if (!baseDir) return cleanHref.replace(/^\/+/, '');
  const parts = `${baseDir}/${cleanHref}`.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') resolved.pop();
    else resolved.push(part);
  }
  return resolved.join('/');
}

export async function parseEpubFile(buffer: ArrayBuffer, fileName: string): Promise<ParsedDocument> {
  const zip = await JSZip.loadAsync(buffer);
  const parser = new DOMParser();

  const containerXml = await zip.file('META-INF/container.xml')?.async('string');
  if (!containerXml) throw new Error('Invalid EPUB: missing META-INF/container.xml');

  const containerDoc = parser.parseFromString(containerXml, 'application/xml');
  const opfPath = containerDoc.querySelector('rootfile')?.getAttribute('full-path');
  if (!opfPath) throw new Error('Invalid EPUB: missing OPF rootfile path');

  const opfXml = await zip.file(opfPath)?.async('string');
  if (!opfXml) throw new Error(`Invalid EPUB: missing ${opfPath}`);

  const opfDoc = parser.parseFromString(opfXml, 'application/xml');
  const bookTitle = opfDoc.querySelector('title')?.textContent?.trim() || fileName.replace(/\.epub$/i, '');
  const baseDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';

  const manifest = new Map<string, string>();
  const navIds = new Set<string>();
  opfDoc.querySelectorAll('manifest > item').forEach((item) => {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) manifest.set(id, resolveZipPath(baseDir, href));
    if (id && /\bnav\b/.test(item.getAttribute('properties') ?? '')) navIds.add(id);
  });

  // Skip the table of contents (EPUB 3 nav document) and auxiliary spine items marked linear="no",
  // otherwise "Indice" / "Contents" is read aloud as a chapter.
  const spineIds: string[] = [];
  opfDoc.querySelectorAll('spine > itemref').forEach((ref) => {
    const idref = ref.getAttribute('idref');
    if (!idref || navIds.has(idref) || ref.getAttribute('linear') === 'no') return;
    spineIds.push(idref);
  });

  const sections: DocumentSection[] = [];
  let chapterNum = 0;

  for (const idref of spineIds) {
    const entryPath = manifest.get(idref);
    if (!entryPath) continue;
    const htmlStr = await zip.file(entryPath)?.async('string');
    if (!htmlStr) continue;

    const htmlDoc = parser.parseFromString(htmlStr, 'text/html');
    htmlDoc.querySelectorAll('script, style, nav').forEach((el) => el.remove());

    const heading =
      htmlDoc.querySelector('h1, h2, h3, title')?.textContent?.trim() || `Chapter ${chapterNum + 1}`;
    const bodyText = cleanTextForSpeech(htmlDoc.body?.textContent ?? '');
    const wc = countWords(bodyText);
    if (wc >= 5) {
      chapterNum++;
      sections.push({
        id: `epub-c${chapterNum}`,
        title: heading.slice(0, 64),
        text: bodyText,
        wordCount: wc,
        enabled: true,
      });
    }
  }

  return {
    title: bookTitle,
    sourceType: 'epub',
    sections,
    totalWords: sections.reduce((sum, s) => sum + s.wordCount, 0),
  };
}

export async function parseUploadedFile(file: File): Promise<ParsedDocument> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) {
    return parsePdfFile(await file.arrayBuffer(), file.name);
  }
  if (lower.endsWith('.epub')) {
    return parseEpubFile(await file.arrayBuffer(), file.name);
  }
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return parseMarkdownText(await file.text(), file.name.replace(/\.(md|markdown)$/i, ''));
  }
  const doc = parsePlainText(await file.text(), file.name.replace(/\.txt$/i, ''));
  doc.sourceType = 'txt';
  return doc;
}
