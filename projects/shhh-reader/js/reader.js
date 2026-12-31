/* SHHH — local reader for PDF, ePub, TXT, Markdown and sanitized HTML. */
const $ = (id) => document.getElementById(id);

export class Reader {
  constructor({ onProgress, onError } = {}) {
    this.onProgress = onProgress || (() => {});
    this.onError = onError || (() => {});
    this.book = null;
    this.kind = null;
    this.pdfDoc = null;
    this.pdfPage = 1;
    this.pdfTotal = 0;
    this.pdfRendering = 0;
    this._pdfQueue = Promise.resolve();
    this.epubBook = null;
    this.epubRendition = null;
    this.epubCfi = null;
    this.epubPercent = 0;
    this.epubTotal = 0;
    this.textLoaded = false;
    this.fontScale = 1;
    this._scrollRaf = 0;
    this._boundScroll = () => {
      if (this._scrollRaf) return;
      this._scrollRaf = requestAnimationFrame(() => {
        this._scrollRaf = 0;
        this._emitScrollProgress(false);
      });
    };
    this._boundResize = () => {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => {
        if (this.kind === 'pdf' && this.pdfDoc) this._renderPdf(this.pdfPage, false);
        if (this.kind === 'epub' && this.epubRendition) {
          try { this.epubRendition.resize(); } catch (e) { /* ignore */ }
        }
      }, 140);
    };
    $('reader-text').addEventListener('scroll', this._boundScroll, { passive: true });
    window.addEventListener('resize', this._boundResize);
    if (typeof MutationObserver !== 'undefined') {
      this._themeObserver = new MutationObserver(() => this._applyEpubTheme());
      this._themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }

  resize() {
    this._boundResize();
  }

  _show(which) {
    $('reader-empty').hidden = which !== 'empty';
    $('reader-pdf').hidden = which !== 'pdf';
    $('reader-epub').hidden = which !== 'epub';
    $('reader-text').hidden = which !== 'text';
    $('reader-nav').hidden = which === 'empty';
    $('reader-nav').classList.toggle('is-pdf', which === 'pdf');
  }

  async open(book, blob) {
    this.close();
    this.book = book;
    this.kind = book.format;
    if (book.format === 'pdf') {
      await this._openPdf(book, blob);
    } else if (book.format === 'epub') {
      await this._openEpub(book, blob);
    } else {
      await this._openText(book, blob);
    }
  }

  async _openPdf(book, blob) {
    if (!window.pdfjsLib) throw new Error('pdfjsLib missing');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.min.js';
    const data = await blob.arrayBuffer();
    this.pdfDoc = await window.pdfjsLib.getDocument({ data }).promise;
    this.pdfTotal = this.pdfDoc.numPages;
    this.pdfPage = Math.max(1, Math.min(this.pdfTotal, Number(book.page) || 1));
    this._show('pdf');
    await this._renderPdf(this.pdfPage, false);
  }

  _renderPdf(pageNum, turned) {
    const token = ++this.pdfRendering;
    this._pdfQueue = this._pdfQueue
      .catch(() => {})
      .then(() => this._drawPdf(pageNum, turned, token));
    return this._pdfQueue;
  }

  async _drawPdf(pageNum, turned, token) {
    const doc = this.pdfDoc;
    if (!doc || token !== this.pdfRendering) return;
    const page = await doc.getPage(pageNum);
    if (token !== this.pdfRendering || this.pdfDoc !== doc) return;
    const canvas = $('reader-pdf-canvas');
    const ctx = canvas.getContext('2d');
    const wrap = $('reader-pdf');
    const availW = Math.max(260, wrap.clientWidth - 28);
    const base = page.getViewport({ scale: 1 });
    const cssScale = Math.min(1.9, availW / base.width);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const viewport = page.getViewport({ scale: cssScale * dpr });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = Math.floor(viewport.width / dpr) + 'px';
    canvas.style.height = Math.floor(viewport.height / dpr) + 'px';
    const task = page.render({ canvasContext: ctx, viewport });
    try {
      await task.promise;
    } catch (err) {
      if (token === this.pdfRendering) throw err;
      return;
    }
    if (token !== this.pdfRendering || this.pdfDoc !== doc) return;
    this.pdfPage = pageNum;
    $('reader-pdf').scrollTop = 0;
    $('readerStage').scrollTop = 0;
    this._emitPdfProgress(turned);
  }

  _emitPdfProgress(turned) {
    const fraction = this.pdfTotal > 1 ? (this.pdfPage - 1) / (this.pdfTotal - 1) : 1;
    this.onProgress({
      kind: 'pdf', page: this.pdfPage, total: this.pdfTotal, fraction,
      turned: !!turned, label: 'page'
    });
  }

  async _openEpub(book, blob) {
    if (!window.ePub) throw new Error('ePub missing');
    const data = await blob.arrayBuffer();
    this.epubBook = window.ePub(data);
    this.epubCfi = book.cfi || null;
    this.epubPercent = Number(book.progress) || 0;
    $('reader-epub').innerHTML = '';
    this._show('epub');
    this.epubRendition = this.epubBook.renderTo('reader-epub', {
      width: '100%', height: '100%', spread: 'none', flow: 'paginated', allowScriptedContent: false
    });
    this._applyEpubTheme();
    this._epubLocated = false;
    this.epubRendition.on('relocated', (loc) => {
      this._epubLocated = true;
      this._emitEpubLocation(loc, !!this._epubTurned);
      this._epubTurned = false;
    });
    if (this.epubCfi) await this.epubRendition.display(this.epubCfi).catch(() => this.epubRendition.display());
    else await this.epubRendition.display();
    if (!this._epubLocated) {
      try {
        const loc = this.epubRendition.currentLocation();
        if (loc) this._emitEpubLocation(loc, false);
      } catch (e) { /* ignore */ }
    }
  }

  _emitEpubLocation(loc, turned) {
    const start = loc && loc.start ? loc.start : {};
    if (start.cfi) this.epubCfi = start.cfi;
    const spineLength = this.epubBook && this.epubBook.spine && this.epubBook.spine.length ? this.epubBook.spine.length : 0;
    const startIndex = Number(start.index) || 0;
    const displayed = (start.displayed && typeof start.displayed === 'object') ? start.displayed : {};
    const displayedTotal = Math.max(1, Number(displayed.total) || 1);
    const displayedPage = Math.max(1, Number(displayed.page) || 1);
    let pct = Number(start.percentage);
    if (!Number.isFinite(pct)) {
      if (spineLength > 1) pct = (startIndex + (displayedPage - 1) / displayedTotal) / (spineLength - 1);
      else pct = (displayedPage - 1) / displayedTotal;
      this.epubPercent = pct;
    } else {
      this.epubPercent = pct;
    }
    pct = Math.max(0, Math.min(1, pct));
    this.epubTotal = spineLength || displayedTotal || this.epubTotal;
    this.onProgress({
      kind: 'epub', page: startIndex + 1, total: this.epubTotal, fraction: pct,
      cfi: this.epubCfi, turned: !!turned, label: 'percent'
    });
  }

  _applyEpubTheme() {
    if (!this.epubRendition) return;
    try {
      this.epubRendition.themes.fontSize(Math.round(100 * this.fontScale) + '%');
    } catch (e) { /* ignore */ }
    try {
      const light = document.documentElement.getAttribute('data-theme') === 'light';
      const styles = getComputedStyle(document.body);
      const ink = (styles.getPropertyValue('--sh-ink') || '').trim() || (light ? '#0c1634' : '#f2f7ff');
      const link = (styles.getPropertyValue('--sh-cyan') || '').trim() || '#6ee7ff';
      const paper = light ? '#f6f8ff' : '#0d1430';
      const serif = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";
      this.epubRendition.themes.default({
        'html': { background: paper + ' !important' },
        'body': {
          color: ink + ' !important',
          background: paper + ' !important',
          'font-family': serif + ' !important',
          'line-height': '1.75 !important',
          padding: '8px clamp(6px, 2vw, 24px) !important'
        },
        'p, li, h1, h2, h3, h4, h5, h6, blockquote, span, div': { color: ink + ' !important' },
        a: { color: link + ' !important' }
      });
    } catch (e) { /* theme is best effort */ }
  }

  async _openText(book, blob) {
    const raw = await blob.arrayBuffer();
    const text = new TextDecoder('utf-8').decode(raw);
    const container = $('reader-text');
    container.innerHTML = '';
    this._show('text');
    let content;
    if (book.format === 'txt') {
      content = document.createElement('div');
      content.className = 'sh-text sh-text--plain';
      content.textContent = text;
    } else if (book.format === 'md') {
      content = document.createElement('article');
      content.className = 'sh-text sh-text--md';
      content.innerHTML = window.ShhhText.renderMarkdown(text);
    } else {
      content = document.createElement('article');
      content.className = 'sh-text sh-text--html';
      content.innerHTML = window.ShhhText.sanitizeHtml(text);
    }
    container.appendChild(content);
    this.textLoaded = true;
    this._applyTextFont();
    const fraction = Math.max(0, Math.min(1, Number(book.progress) || 0));
    requestAnimationFrame(() => {
      container.scrollTop = fraction * Math.max(0, container.scrollHeight - container.clientHeight);
    });
    this._emitScrollProgress(false);
  }

  _applyTextFont() {
    const el = $('reader-text');
    el.style.setProperty('--reader-font-size', (17 * this.fontScale).toFixed(1) + 'px');
  }

  setFontScale(scale) {
    this.fontScale = Math.max(0.8, Math.min(1.7, scale));
    this._applyTextFont();
    this._applyEpubTheme();
  }

  _scrollFraction() {
    const el = $('reader-text');
    const max = Math.max(1, el.scrollHeight - el.clientHeight);
    return Math.max(0, Math.min(1, el.scrollTop / max));
  }

  _emitScrollProgress(turned) {
    if (!this.textLoaded) return;
    const fraction = this._scrollFraction();
    this.onProgress({
      kind: this.kind, page: Math.round(fraction * 100), total: 100, fraction,
      turned: !!turned, label: 'scroll'
    });
  }

  prev() {
    if (this.kind === 'pdf' && this.pdfDoc) {
      if (this.pdfPage > 1) this._renderPdf(this.pdfPage - 1, true);
    } else if (this.kind === 'epub' && this.epubRendition) {
      this._epubTurned = true;
      this.epubRendition.prev();
    } else if (this.textLoaded) {
      const el = $('reader-text');
      el.scrollBy({ top: -el.clientHeight * 0.82, behavior: 'auto' });
      this._emitScrollProgress(true);
    }
  }

  next() {
    if (this.kind === 'pdf' && this.pdfDoc) {
      if (this.pdfPage < this.pdfTotal) this._renderPdf(this.pdfPage + 1, true);
    } else if (this.kind === 'epub' && this.epubRendition) {
      this._epubTurned = true;
      this.epubRendition.next();
    } else if (this.textLoaded) {
      const el = $('reader-text');
      el.scrollBy({ top: el.clientHeight * 0.82, behavior: 'auto' });
      this._emitScrollProgress(true);
    }
  }

  state() {
    return {
      kind: this.kind,
      progress: this.kind === 'pdf' ? (this.pdfTotal > 1 ? (this.pdfPage - 1) / (this.pdfTotal - 1) : 1)
        : this.kind === 'epub' ? this.epubPercent : this.textLoaded ? this._scrollFraction() : 0,
      page: this.kind === 'pdf' ? this.pdfPage : undefined,
      total: this.kind === 'pdf' ? this.pdfTotal : undefined,
      cfi: this.kind === 'epub' ? this.epubCfi : undefined
    };
  }

  hasBook() { return !!this.kind; }

  close() {
    if (this.epubRendition) { try { this.epubRendition.destroy(); } catch (e) { /* ignore */ } }
    if (this.epubBook) { try { this.epubBook.destroy(); } catch (e) { /* ignore */ } }
    this.epubRendition = null;
    this.epubBook = null;
    this.epubCfi = null;
    this.epubPercent = 0;
    this.pdfDoc = null;
    this.pdfPage = 1;
    this.pdfTotal = 0;
    this.pdfRendering += 1;
    this.textLoaded = false;
    this.book = null;
    this.kind = null;
    $('reader-text').innerHTML = '';
    $('reader-epub').innerHTML = '';
    $('reader-pdf-canvas').width = 1;
    $('reader-pdf-canvas').height = 1;
    this._show('empty');
  }
}
