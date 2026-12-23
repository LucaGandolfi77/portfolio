// Lightweight syntax highlighter. Produces escaped HTML per line; handles block
// comments and multi-line strings across lines. Not a parser — good enough to read.
import { escapeHtml as esc } from './names.js';

const KW = {
  c: 'if else for while do switch case break continue return struct class public private protected void const static virtual new delete template typename namespace using typedef enum union this try catch throw auto extern inline sizeof true false nullptr NULL unsigned signed long short override final constexpr import package extends implements interface abstract synchronized throws instanceof super var let fn mut pub impl trait match loop crate use mod self Self where async await func go defer chan select range type map interface struct elif',
  js: 'var let const function return if else for while do switch case break continue new class extends super this typeof instanceof in of try catch finally throw async await yield import from export default delete void null undefined true false static get set interface type enum implements readonly as',
  py: 'def class return if elif else for while import from as with try except finally raise lambda pass break continue yield global nonlocal in not and or is None True False async await del assert match case self',
  sh: 'if then else elif fi for while do done case esac function return in export local echo exit set unset source alias',
  sql: 'select from where insert into values update set delete create table drop alter join left right inner outer on group by order having limit as distinct and or not null like case when then else end primary key foreign references index view union all',
  css: 'important media keyframes import from to',
};
const TYPES = {
  c: 'int float double char bool void size_t string vector map set list std uint8_t uint32_t int32_t i32 u32 i64 u64 f32 f64 usize String Vec Option Result',
  js: 'Array Object String Number Boolean Promise Date RegExp Map Set JSON Math Error console window document',
  py: 'str int float bool list dict set tuple bytes object type range len print',
};
const sets = {};
for (const [k, v] of Object.entries(KW)) sets[k] = new Set(v.split(' '));
const tsets = {};
for (const [k, v] of Object.entries(TYPES)) tsets[k] = new Set(v.split(' '));

export function langFor(ext, name = '') {
  const e = (ext || '').toLowerCase();
  if (['py'].includes(e)) return 'py';
  if (['c', 'cc', 'cpp', 'h', 'hpp', 'cs', 'java', 'kt', 'swift', 'go', 'rs', 'dart', 'php'].includes(e)) return 'c';
  if (['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'json', 'vue', 'svelte'].includes(e)) return 'js';
  if (['sh', 'bash', 'zsh', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'env', 'rb', 'r', 'pl'].includes(e) || /makefile|dockerfile|\.gitignore/i.test(name)) return 'sh';
  if (e === 'sql') return 'sql';
  if (['css', 'scss', 'less'].includes(e)) return 'css';
  if (['html', 'htm', 'xml', 'svg'].includes(e)) return 'html';
  return 'plain';
}

function span(cls, s) { return `<span class="tok-${cls}">${esc(s)}</span>`; }

function lexCode(line, st, lang) {
  let out = '';
  let i = 0;
  const lineCom = lang === 'py' || lang === 'sh' ? '#' : lang === 'sql' ? '--' : lang === 'css' ? null : '//';
  const blockOk = lang === 'c' || lang === 'js' || lang === 'css' || lang === 'sql';
  const kw = sets[lang] || new Set();
  const ty = tsets[lang] || new Set();
  const n = line.length;
  while (i < n) {
    if (st.block) {
      const end = line.indexOf('*/', i);
      if (end < 0) { out += span('com', line.slice(i)); return out; }
      out += span('com', line.slice(i, end + 2)); i = end + 2; st.block = false; continue;
    }
    if (st.triple) {
      const end = line.indexOf(st.triple, i);
      if (end < 0) { out += span('str', line.slice(i)); return out; }
      out += span('str', line.slice(i, end + 3)); i = end + 3; st.triple = null; continue;
    }
    if (st.tmpl) {
      let j = i;
      while (j < n && line[j] !== '`') { if (line[j] === '\\') j++; j++; }
      if (j >= n) { out += span('str', line.slice(i)); return out; }
      out += span('str', line.slice(i, j + 1)); i = j + 1; st.tmpl = false; continue;
    }
    const c = line[i];
    if (blockOk && c === '/' && line[i + 1] === '*') { st.block = true; continue; }
    if (lineCom && line.startsWith(lineCom, i) && !(lang === 'sh' && i > 0 && /\S/.test(line[i - 1]) && line[i - 1] !== ' ')) { out += span('com', line.slice(i)); return out; }
    if (lang === 'py' && (line.startsWith('"""', i) || line.startsWith("'''", i))) { st.triple = line.slice(i, i + 3); out += span('str', st.triple); i += 3; continue; }
    if (lang === 'js' && c === '`') { st.tmpl = true; out += span('str', '`'); i++; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && line[j] !== c) { if (line[j] === '\\') j++; j++; }
      out += span('str', line.slice(i, j + 1)); i = j + 1; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(line[i + 1] || ''))) {
      const m = line.slice(i).match(/^(0x[0-9a-f_]+|[0-9][0-9_]*\.?[0-9_]*(e[+-]?[0-9]+)?[a-z]*|\.[0-9]+)/i);
      out += span('num', m[0]); i += m[0].length; continue;
    }
    if (/[A-Za-z_$@#]/.test(c)) {
      const m = line.slice(i).match(/^[@#]?[A-Za-z_$][\w$-]*/);
      let w = m[0];
      if (lang !== 'css' && lang !== 'sh') w = w.replace(/-.*/, '');
      const lw = lang === 'sql' ? w.toLowerCase() : w;
      const next = line.slice(i + w.length).match(/^\s*\(/);
      if (kw.has(lw)) out += span(/^(def|class|function|fn|func)$/.test(w) ? 'def' : 'kw', w);
      else if (ty.has(w)) out += span('type', w);
      else if (next) out += span('fn', w);
      else if (lang === 'css' && /^[@#]/.test(w)) out += span('kw', w);
      else out += esc(w);
      i += w.length; continue;
    }
    if (/[+\-*/%=<>!&|^~?:]/.test(c)) { out += span('op', c); i++; continue; }
    out += esc(c); i++;
  }
  return out;
}

function lexHtml(line, st) {
  let out = '';
  let i = 0;
  const n = line.length;
  while (i < n) {
    if (st.com) {
      const end = line.indexOf('-->', i);
      if (end < 0) { out += span('com', line.slice(i)); return out; }
      out += span('com', line.slice(i, end + 3)); i = end + 3; st.com = false; continue;
    }
    if (line.startsWith('<!--', i)) { st.com = true; continue; }
    if (line[i] === '<') {
      const m = line.slice(i).match(/^<\/?[\w:-]+/);
      if (m) { out += span('kw', m[0]); i += m[0].length; st.tag = true; continue; }
    }
    if (st.tag) {
      if (line[i] === '>' || line.startsWith('/>', i)) { const s = line[i] === '>' ? '>' : '/>'; out += span('kw', s); i += s.length; st.tag = false; continue; }
      if (line[i] === '"' || line[i] === "'") {
        const q = line[i]; let j = line.indexOf(q, i + 1); if (j < 0) j = n - 1;
        out += span('str', line.slice(i, j + 1)); i = j + 1; continue;
      }
      const a = line.slice(i).match(/^[\w:-]+/);
      if (a) { out += span('type', a[0]); i += a[0].length; continue; }
    }
    if (line[i] === '&') {
      const e = line.slice(i).match(/^&[#\w]+;/);
      if (e) { out += span('num', e[0]); i += e[0].length; continue; }
    }
    out += esc(line[i]); i++;
  }
  return out;
}

/** Returns an array of HTML strings, one per line. */
export function highlightLines(text, ext, name) {
  const lang = langFor(ext, name);
  const lines = text.split(/\r\n|\r|\n/);
  const st = {};
  if (lang === 'plain' || text.length > 1_500_000) return lines.map(esc);
  return lines.map((l) => (l.length > 4000 ? esc(l) : lang === 'html' ? lexHtml(l, st) : lexCode(l, st, lang)));
}
