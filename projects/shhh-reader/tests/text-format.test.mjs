import test from 'node:test';
import assert from 'node:assert/strict';
import TextModule from '../js/text-format.js';

const Text = TextModule.default || TextModule;

test('escapeHtml escapes all HTML metacharacters', () => {
  assert.equal(Text.escapeHtml('<script>"a" & \'b\'</script>'), '&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;');
  assert.equal(Text.escapeHtml(null), '');
  assert.equal(Text.escapeHtml(undefined), '');
});

test('safeUrl only accepts http(s), mailto and anchors', () => {
  assert.equal(Text.safeUrl('https://example.org/a?b=1'), 'https://example.org/a?b=1');
  assert.equal(Text.safeUrl('http://example.org'), 'http://example.org');
  assert.equal(Text.safeUrl('mailto:someone@example.org'), 'mailto:someone@example.org');
  assert.equal(Text.safeUrl('#capitolo'), '#capitolo');
  assert.equal(Text.safeUrl('javascript:alert(1)'), null);
  assert.equal(Text.safeUrl('data:text/html,<script>'), null);
  assert.equal(Text.safeUrl('vbscript:msgbox(1)'), null);
  assert.equal(Text.safeUrl('/relative/path'), null);
});

test('renderMarkdown renders headings, emphasis, lists, quotes, code and safe links', () => {
  const md = [
    '# Titolo <script>alert(1)</script>',
    '',
    'Paragrafo con **forte**, *corsivo*, `codice <b>` e [link](https://example.org/x?y=1&z=2).',
    'Anche [cattivo](javascript:alert(1)) e [ancora](#inizio).',
    '',
    '> citazione *bella*',
    '',
    '- uno',
    '- due',
    '',
    '1. primo',
    '2. secondo',
    '',
    '```html',
    '<script>alert("x")</script>',
    '```',
    '',
    '---'
  ].join('\n');
  const html = Text.renderMarkdown(md);
  assert.match(html, /<h1>Titolo &lt;script&gt;alert\(1\)&lt;\/script&gt;<\/h1>/);
  assert.match(html, /<strong>forte<\/strong>/);
  assert.match(html, /<em>corsivo<\/em>/);
  assert.match(html, /<code>codice &lt;b&gt;<\/code>/);
  assert.match(html, /<a href="https:\/\/example\.org\/x\?y=1&amp;z=2" target="_blank" rel="noopener noreferrer">link<\/a>/);
  assert.match(html, /cattivo/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /<a href="#inizio">ancora<\/a>/);
  assert.match(html, /<blockquote>citazione <em>bella<\/em><\/blockquote>/);
  assert.match(html, /<ul><li>uno<\/li><li>due<\/li><\/ul>/);
  assert.match(html, /<ol><li>primo<\/li><li>secondo<\/li><\/ol>/);
  assert.match(html, /<pre><code>&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;<\/code><\/pre>/);
  assert.match(html, /<hr>/);
  assert.doesNotMatch(html, /<script>/);
});

test('renderMarkdown does not interpret raw HTML blocks or inline tags', () => {
  const html = Text.renderMarkdown('<img src=x onerror=alert(1)>\n\n<iframe src="https://evil"></iframe>\n\nNormal <b>bold</b>');
  assert.doesNotMatch(html, /<img/i);
  assert.doesNotMatch(html, /<iframe/i);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;b&gt;bold&lt;\/b&gt;/);
});

test('sanitizeHtml escapes as a paragraph when DOMParser is unavailable', () => {
  const out = Text.sanitizeHtml('<script>alert(1)</script><p onclick="x">ciao</p>');
  assert.equal(out, '<p>&lt;script&gt;alert(1)&lt;/script&gt;&lt;p onclick=&quot;x&quot;&gt;ciao&lt;/p&gt;</p>');
});
