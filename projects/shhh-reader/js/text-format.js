/* SHHH — safe Markdown renderer and HTML sanitizer for local books. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShhhText = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]);
    });
  }

  function safeUrl(raw) {
    var url = String(raw || '').trim();
    if (/^(https?:|mailto:|#)/i.test(url)) return url;
    return null;
  }

  function inlineMarkdown(line) {
    var tokens = [];
    var text = String(line || '');
    text = text.replace(/`([^`]+)`/g, function (all, code) {
      tokens.push('<code>' + escapeHtml(code) + '</code>');
      return '\u0000' + (tokens.length - 1) + '\u0000';
    });
    text = escapeHtml(text);
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (all, label, url) {
      var clean = url.replace(/&amp;/g, '&');
      var safe = safeUrl(clean);
      if (!safe) return label;
      var ext = /^https?:/i.test(safe) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return '<a href="' + escapeHtml(safe) + '"' + ext + '>' + label + '</a>';
    });
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    text = text.replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');
    text = text.replace(/\u0000(\d+)\u0000/g, function (all, i) { return tokens[Number(i)] || ''; });
    return text;
  }

  function renderMarkdown(source) {
    var lines = String(source == null ? '' : source).replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (/^```/.test(line)) {
        var code = [];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i += 1; }
        i += 1;
        out.push('<pre><code>' + escapeHtml(code.join('\n')) + '</code></pre>');
        continue;
      }
      if (!line.trim()) { i += 1; continue; }
      var h = line.match(/^(#{1,6})\s+(.+)$/);
      if (h) {
        var level = h[1].length;
        out.push('<h' + level + '>' + inlineMarkdown(h[2].trim()) + '</h' + level + '>');
        i += 1;
        continue;
      }
      if (/^>\s?/.test(line)) {
        var quote = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { quote.push(lines[i].replace(/^>\s?/, '')); i += 1; }
        out.push('<blockquote>' + quote.map(inlineMarkdown).join('<br>') + '</blockquote>');
        continue;
      }
      if (/^\s*[-*+]\s+/.test(line)) {
        var items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*+]\s+/, '')); i += 1; }
        out.push('<ul>' + items.map(function (it) { return '<li>' + inlineMarkdown(it) + '</li>'; }).join('') + '</ul>');
        continue;
      }
      if (/^\s*\d+[.)]\s+/.test(line)) {
        var oitems = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { oitems.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i += 1; }
        out.push('<ol>' + oitems.map(function (it) { return '<li>' + inlineMarkdown(it) + '</li>'; }).join('') + '</ol>');
        continue;
      }
      if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push('<hr>'); i += 1; continue; }
      var para = [line];
      i += 1;
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>\s?|\s*[-*+]\s+|\s*\d+[.)]\s+|(-{3,}|\*{3,}|_{3,})\s*$)/.test(lines[i])) {
        para.push(lines[i]);
        i += 1;
      }
      out.push('<p>' + para.map(inlineMarkdown).join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  var ALLOWED_TAGS = {
    H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, P: 1, BR: 1, HR: 1, EM: 1, STRONG: 1, B: 1, I: 1, U: 1, S: 1,
    BLOCKQUOTE: 1, UL: 1, OL: 1, LI: 1, A: 1, CODE: 1, PRE: 1, SPAN: 1, DIV: 1, TABLE: 1, THEAD: 1, TBODY: 1,
    TR: 1, TD: 1, TH: 1, FIGURE: 1, FIGCAPTION: 1, SUP: 1, SUB: 1, SECTION: 1, ARTICLE: 1
  };
  var DROP_TAGS = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, LINK: 1, META: 1, FORM: 1, INPUT: 1, BUTTON: 1, TEXTAREA: 1, SELECT: 1, SVG: 1, MATH: 1, VIDEO: 1, AUDIO: 1, SOURCE: 1, CANVAS: 1, NOSCRIPT: 1 };

  function sanitizeHtml(html) {
    var source = String(html == null ? '' : html);
    if (typeof DOMParser === 'undefined') return '<p>' + escapeHtml(source) + '</p>';
    var doc = new DOMParser().parseFromString(source, 'text/html');
    function clean(node) {
      var children = Array.prototype.slice.call(node.childNodes);
      children.forEach(function (child) {
        if (child.nodeType === 3) return; // text
        if (child.nodeType !== 1) { child.remove(); return; }
        var tag = child.tagName;
        if (DROP_TAGS[tag]) { child.remove(); return; }
        if (tag === 'IMG') {
          var alt = child.getAttribute('alt') || '';
          child.replaceWith(doc.createTextNode(alt));
          return;
        }
        if (!ALLOWED_TAGS[tag]) {
          while (child.firstChild) node.insertBefore(child.firstChild, child);
          child.remove();
          // continue cleaning unwrapped children
          clean(node);
          return;
        }
        var href = tag === 'A' ? safeUrl(child.getAttribute('href')) : null;
        Array.prototype.slice.call(child.attributes).forEach(function (attr) {
          if (tag === 'A' && attr.name.toLowerCase() === 'href') return;
          child.removeAttribute(attr.name);
        });
        if (tag === 'A') {
          if (href) {
            child.setAttribute('href', href);
            if (/^https?:/i.test(href)) {
              child.setAttribute('target', '_blank');
              child.setAttribute('rel', 'noopener noreferrer');
            }
          } else {
            child.removeAttribute('href');
          }
        }
        clean(child);
      });
    }
    clean(doc.body);
    return doc.body.innerHTML;
  }

  return {
    escapeHtml: escapeHtml,
    renderMarkdown: renderMarkdown,
    sanitizeHtml: sanitizeHtml,
    safeUrl: safeUrl
  };
});
