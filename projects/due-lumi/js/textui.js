/* I DUE LUMI — Text UI (dialoghi, scelte, typewriter) */
const TEXTUI = {
  visible: false,
  lines: [],
  charIdx: 0,
  lineIdx: 0,
  callback: null,
  name: '',
  options: null,
  selOpt: 0
};

function dlgEls(){
  return {
    box: document.getElementById('dlg'),
    name: document.getElementById('dlgname'),
    txt: document.getElementById('dlgtxt'),
    opt: document.getElementById('dlgopt'),
    hint: document.getElementById('dlgHint')
  };
}

function npcDisplayName(name){
  if (!name) return '';
  const key = 'npc_' + name;
  const label = typeof t === 'function' ? t(key) : key;
  return label === key ? name : label;
}

function showText(name, lines, cb){
  const els = dlgEls();
  if (!els.box) return;
  TEXTUI.name = name || '';
  TEXTUI.lines = Array.isArray(lines) ? lines.slice() : [String(lines == null ? '' : lines)];
  TEXTUI.charIdx = 0;
  TEXTUI.lineIdx = 0;
  TEXTUI.visible = true;
  TEXTUI.callback = cb || null;
  TEXTUI.options = null;
  TEXTUI.selOpt = 0;
  els.box.hidden = false;
  els.box.classList.add('is-open');
  const displayName = npcDisplayName(TEXTUI.name);
  els.name.textContent = displayName;
  els.name.hidden = !displayName;
  els.txt.textContent = '';
  els.opt.innerHTML = '';
  els.opt.hidden = true;
  if (els.hint){
    els.hint.hidden = false;
    els.hint.textContent = typeof t === 'function' ? t('dialogContinue') : '[Z] continua';
  }
  document.body.classList.add('dialogue-open');
  if (typeof setStageState === 'function') setStageState('dialogue');
}

function showOptions(opts, cb){
  const els = dlgEls();
  if (!els.box) return;
  if (!Array.isArray(opts)) opts = [];
  TEXTUI.options = opts;
  TEXTUI.callback = cb || null;
  TEXTUI.selOpt = 0;
  TEXTUI.visible = true;
  TEXTUI.lines = [];
  els.box.hidden = false;
  els.box.classList.add('is-open');
  els.name.hidden = true;
  els.txt.textContent = '';
  els.hint && (els.hint.hidden = true);
  els.opt.innerHTML = '';
  els.opt.hidden = false;
  opts.forEach((o, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lumi-dialogue__option' + (i === 0 ? ' sel' : '');
    btn.textContent = typeof o === 'string' ? o : o.text;
    btn.dataset.opt = String(i);
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    els.opt.appendChild(btn);
  });
  document.body.classList.add('dialogue-open');
  if (typeof setStageState === 'function') setStageState('dialogue');
}

function hideText(){
  const els = dlgEls();
  TEXTUI.visible = false;
  TEXTUI.options = null;
  if (els.box){
    els.box.hidden = true;
    els.box.classList.remove('is-open');
  }
  if (els.opt) els.opt.innerHTML = '';
  document.body.classList.remove('dialogue-open');
  if (typeof setStageState === 'function' && typeof GAME !== 'undefined' && GAME.phase === 'overworld' && !(typeof BATTLE !== 'undefined' && BATTLE)){
    setStageState('explore');
  }
}

function advanceDialog(advance){
  if (!TEXTUI.visible || TEXTUI.options) return;
  const els = dlgEls();
  if (!els.txt) return;
  const line = TEXTUI.lines[TEXTUI.lineIdx] || '';
  if (TEXTUI.charIdx < line.length){
    TEXTUI.charIdx++;
    els.txt.textContent = line.slice(0, TEXTUI.charIdx);
    if (advance){
      TEXTUI.charIdx = line.length;
      els.txt.textContent = line;
    }
    return;
  }
  if (!advance) return;
  TEXTUI.lineIdx++;
  TEXTUI.charIdx = 0;
  if (TEXTUI.lineIdx >= TEXTUI.lines.length){
    const cb = TEXTUI.callback;
    const lines = TEXTUI.lines.slice();
    hideText();
    if (cb) cb(-1, lines);
  } else {
    els.txt.textContent = '';
  }
}

function chooseOption(index){
  if (!TEXTUI.options) return;
  const cb = TEXTUI.callback;
  const options = TEXTUI.options;
  hideText();
  if (cb) cb(index, options);
}

function updateOptSel(){
  const els = dlgEls();
  if (!els.opt) return;
  els.opt.querySelectorAll('.lumi-dialogue__option').forEach((d, i) => {
    const on = i === TEXTUI.selOpt;
    d.classList.toggle('sel', on);
    d.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}

function updateText(){
  if (!TEXTUI.visible) return;
  if (!TEXTUI.options){
    advanceDialog(justPressedA());
    return;
  }
  const prevUp = INPUT._upPrev;
  const prevDown = INPUT._downPrev;
  if (INPUT.up && !prevUp) TEXTUI.selOpt = Math.max(0, TEXTUI.selOpt - 1);
  if (INPUT.down && !prevDown) TEXTUI.selOpt = Math.min(TEXTUI.options.length - 1, TEXTUI.selOpt + 1);
  INPUT._upPrev = INPUT.up;
  INPUT._downPrev = INPUT.down;
  if (INPUT.up && !prevUp || INPUT.down && !prevDown) updateOptSel();
  if (justPressedA()) chooseOption(TEXTUI.selOpt);
}

/* Click / tap sul pannello: avanza il testo; click su una scelta la conferma. */
(function bindDialogueClicks(){
  const setup = () => {
    const els = dlgEls();
    if (!els.box) return;
    els.box.addEventListener('click', e => {
      if (!TEXTUI.visible) return;
      const opt = e.target.closest('.lumi-dialogue__option');
      if (opt){
        chooseOption(parseInt(opt.dataset.opt, 10) || 0);
        return;
      }
      if (TEXTUI.options) return;
      advanceDialog(true);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
