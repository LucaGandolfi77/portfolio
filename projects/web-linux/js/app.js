/* WebLinux — boot chooser, loader, runtime chrome and VM orchestration */

import { initGlass } from './glass.js';
import {
  applyStatic,
  detectLang,
  getLang,
  initLang,
  localeFor,
  setLang,
  t
} from './i18n.js';
import {
  MAX_CUSTOM_BYTES,
  PROFILES,
  clampMemory,
  formatBytes,
  getProfile,
  validateCustomSource
} from './profiles.js';
import {
  BootError,
  loadPrefs,
  loadProfileImage,
  savePrefs
} from './storage.js';
import { WebLinuxVM } from './vm.js';

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';

const els = {
  app: $('app'),
  bootView: $('bootView'),
  runView: $('runView'),
  profileGrid: $('profileGrid'),
  selectedSummary: $('selectedSummary'),
  ramRange: $('ramRange'),
  ramValue: $('ramValue'),
  ramHint: $('ramHint'),
  networkToggle: $('networkToggle'),
  customFields: $('customFields'),
  customUrl: $('customUrl'),
  customFileBtn: $('customFileBtn'),
  customFileName: $('customFileName'),
  customFileInput: $('customFileInput'),
  customDevice: $('customDevice'),
  customDisplay: $('customDisplay'),
  customCmdline: $('customCmdline'),
  profileError: $('profileError'),
  bootBtn: $('bootBtn'),
  bootBtnLabel: $('bootBtnLabel'),
  vmBadge: $('vmBadge'),
  vmDot: $('vmDot'),
  vmLabel: $('vmLabel'),
  displayBtn: $('displayBtn'),
  infoBtn: $('infoBtn'),
  restartBtn: $('restartBtn'),
  changeKernelBtn: $('changeKernelBtn'),
  terminal: $('terminal'),
  terminalWrap: $('terminalWrap'),
  vgaWrap: $('vgaWrap'),
  vgaScreen: $('vgaScreen'),
  screenText: $('screen-text'),
  screenCanvas: $('screen-canvas'),
  softkeys: $('softkeys'),
  btnKbd: $('btnKbd'),
  loader: $('loader'),
  loaderIcon: $('loaderIcon'),
  loaderTitle: $('loaderTitle'),
  loaderStage: $('loaderStage'),
  loaderProgress: $('loaderProgress'),
  loaderBar: $('loaderBar'),
  loaderDetail: $('loaderDetail'),
  loaderPct: $('loaderPct'),
  loaderError: $('loaderError'),
  loaderErrorTitle: $('loaderErrorTitle'),
  loaderErrorText: $('loaderErrorText'),
  loaderCancel: $('loaderCancel'),
  loaderBack: $('loaderBack'),
  loaderRetry: $('loaderRetry'),
  infoModal: $('infoModal'),
  infoClose: $('infoClose'),
  infoBody: $('infoBody'),
  toast: $('toast'),
  toastMsg: $('toastMsg')
};

let prefs = loadPrefs();
let selectedId = prefs.profileId;
let customFile = null;
let view = 'boot';
let isBooting = false;
let abortController = null;
let currentRun = null;
let vm = null;
let badgeState = '';
let badgeLabelKey = '';
let loaderStageKey = '';
let loaderPct = 0;
let toastTimer = 0;
let infoTrigger = null;
let infoOpen = false;
let themeObserver = null;

/* ------------------------------------------------------------------ helpers */

function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'on') {
      for (const [event, handler] of Object.entries(value)) node.addEventListener(event, handler);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function icon(name, className = 'ico') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.appendChild(use);
  return svg;
}

function profileName(profile) {
  return profile.nameKey ? t(profile.nameKey) : profile.name;
}

function displayLabel(mode) {
  return t(mode === 'vga' ? 'displayShortVga' : 'displayShortSerial');
}

function selectedProfile() {
  return getProfile(selectedId) || PROFILES[0];
}

function clipText(value, max = 60) {
  const text = String(value || '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function showToast(message) {
  els.toastMsg.textContent = message;
  els.toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('on'), 2200);
}

function setBadge(state, labelKey) {
  badgeState = state || '';
  badgeLabelKey = labelKey || '';
  els.vmBadge.classList.toggle('hidden', !state);
  if (!state) return;
  els.vmBadge.dataset.state = state;
  els.vmLabel.textContent = t(labelKey);
}

/* ------------------------------------------------------------------ profiles UI */

function buildProfiles() {
  const fragment = document.createDocumentFragment();
  for (const profile of PROFILES) {
    const name = profileName(profile);
    const meta = [
      `${profile.memory.default} MB`,
      profile.image ? formatBytes(profile.image.bytes, localeFor()) : t('customBadge'),
      displayLabel(profile.display),
      profile.image ? t('bundledBadge') : t('customBadge')
    ];
    const card = h('button', {
      class: 'wl-kernel',
      type: 'button',
      role: 'radio',
      dataset: { profile: profile.id },
      style: `--wl-accent:${profile.accent}`
    }, [
      h('span', { class: 'wl-kernel__top' }, [
        h('span', { class: 'wl-kernel__icon' }, [icon(profile.icon)]),
        h('span', { class: 'wl-kernel__titles' }, [
          h('strong', { class: 'wl-kernel__name', text: name }),
          h('span', { class: 'wl-kernel__family', text: profile.family })
        ]),
        h('span', { class: 'wl-kernel__badge', text: t(profile.badge) })
      ]),
      h('span', { class: 'wl-kernel__desc', text: t(profile.descKey) }),
      h('span', { class: 'wl-kernel__meta' }, meta.map((text) => h('span', { class: 'wl-chip', text }))),
      h('span', { class: 'wl-kernel__features' }, profile.featureKeys.map((key) => h('span', { text: t(key) })))
    ]);
    card.addEventListener('click', () => selectProfile(profile.id));
    card.addEventListener('keydown', (event) => onCardKeydown(event, profile.id));
    fragment.appendChild(card);
  }
  els.profileGrid.replaceChildren(fragment);
  syncCardSelection();
}

function onCardKeydown(event, id) {
  if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const index = PROFILES.findIndex((profile) => profile.id === id);
  let next = index;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % PROFILES.length;
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + PROFILES.length) % PROFILES.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = PROFILES.length - 1;
  const nextId = PROFILES[next].id;
  selectProfile(nextId);
  const card = els.profileGrid.querySelector(`[data-profile="${nextId}"]`);
  if (card) card.focus();
}

function syncCardSelection() {
  els.profileGrid.querySelectorAll('.wl-kernel[data-profile]').forEach((card) => {
    const active = card.dataset.profile === selectedId;
    card.setAttribute('aria-checked', String(active));
    card.tabIndex = active ? 0 : -1;
  });
}

function renderSelectedSummary(profile) {
  const name = profileName(profile);
  els.selectedSummary.replaceChildren(
    h('div', { class: 'wl-selected__head' }, [
      h('span', { class: 'wl-selected__icon' }, [icon(profile.icon)]),
      h('strong', { class: 'wl-selected__name', text: name }),
      h('span', { class: 'wl-selected__family', text: profile.family })
    ]),
    h('p', { class: 'wl-selected__desc', text: t(profile.descKey) }),
    h('div', { class: 'wl-selected__cmds' }, profile.commands.slice(0, 10).map((cmd) => h('span', { text: cmd })))
  );
}

function customValidationErrors() {
  const profile = selectedProfile();
  if (profile.id !== 'custom') return [];
  return validateCustomSource({
    url: els.customUrl.value,
    file: customFile,
    device: els.customDevice.value,
    display: els.customDisplay.value,
    bytes: customFile ? customFile.size : NaN
  });
}

function customErrorKey(code) {
  switch (code) {
    case 'customMissing': return 'errorCustomMissing';
    case 'customBoth': return 'errorCustomBoth';
    case 'customUrl': return 'errorCustomUrl';
    case 'customTooLarge': return 'errorTooLarge';
    case 'customTooSmall': return 'errorTooSmall';
    default: return 'errorCustomMissing';
  }
}

function updateOptionsUI() {
  const profile = selectedProfile();
  prefs.profileId = profile.id;
  prefs.ram = clampMemory(profile, prefs.ram);
  const limits = profile.memory;
  els.ramRange.min = String(limits.min);
  els.ramRange.max = String(limits.max);
  els.ramRange.step = String(limits.step);
  els.ramRange.value = String(prefs.ram);
  els.ramRange.disabled = isBooting;
  els.ramValue.textContent = `${prefs.ram} MB`;
  els.ramHint.textContent = t('ramHint', { min: limits.min, max: limits.max });

  const networkAvailable = Boolean(profile.network);
  els.networkToggle.checked = networkAvailable ? Boolean(prefs.network) : false;
  els.networkToggle.disabled = !networkAvailable || isBooting;

  els.customFields.classList.toggle('hidden', profile.id !== 'custom');
  if (profile.id === 'custom') {
    els.customDevice.value = prefs.custom.device;
    els.customDisplay.value = prefs.custom.display;
    els.customCmdline.value = prefs.custom.cmdline;
    els.customUrl.disabled = isBooting;
    els.customFileBtn.disabled = isBooting;
    els.customDevice.disabled = isBooting;
    els.customDisplay.disabled = isBooting;
    els.customCmdline.disabled = isBooting;
    const name = customFile ? customFile.name : '';
    els.customFileName.textContent = name ? t('customFileSelected', { name: clipText(name, 48) }) : t('customNoFile');
  }

  const errors = customValidationErrors();
  const showError = profile.id === 'custom' && errors.length > 0;
  els.profileError.hidden = !showError;
  if (showError) els.profileError.textContent = t(customErrorKey(errors[0]));

  els.bootBtnLabel.textContent = t('bootButton', { name: profileName(profile) });
  els.bootBtn.disabled = isBooting || showError;
}

function selectProfile(id) {
  const profile = getProfile(id) || PROFILES[0];
  if (isBooting) return;
  selectedId = profile.id;
  prefs.profileId = profile.id;
  prefs.ram = clampMemory(profile, prefs.ram);
  savePrefs(prefs);
  syncCardSelection();
  renderSelectedSummary(profile);
  updateOptionsUI();
  // Rebuild cards on next language change, not needed here.
}

function refreshLanguage() {
  applyStatic(document);
  const profile = selectedProfile();
  buildProfiles();
  renderSelectedSummary(profile);
  updateOptionsUI();
  if (badgeState) els.vmLabel.textContent = t(badgeLabelKey);
  if (loaderStageKey && !els.loader.hidden) {
    els.loaderTitle.textContent = t('loadingTitle', { name: profileName(loaderProfile() || profile) });
    els.loaderStage.textContent = t(loaderStageKey);
  }
  updateDisplayButton();
  if (infoOpen) renderInfoContent();
}

/* ------------------------------------------------------------------ display chrome */

function updateDisplayButton() {
  const current = els.app.dataset.display === 'vga' ? 'vga' : 'serial';
  const nextLabelKey = current === 'vga' ? 'showTerminal' : 'showVga';
  const label = t(nextLabelKey);
  els.displayBtn.setAttribute('aria-label', label);
  els.displayBtn.title = label;
  els.displayBtn.dataset.target = current === 'vga' ? 'serial' : 'vga';
  els.displayBtn.replaceChildren(icon(current === 'vga' ? 'terminal' : 'monitor'));
}

function setRuntimeChrome(visible) {
  for (const btn of [els.displayBtn, els.infoBtn, els.restartBtn]) {
    btn.classList.toggle('hidden', !visible);
  }
  els.changeKernelBtn.classList.toggle('hidden', !visible);
}

function showBootView() {
  view = 'boot';
  els.app.dataset.view = 'boot';
  els.bootView.hidden = false;
  els.runView.hidden = true;
  els.softkeys.hidden = true;
  els.toast.classList.remove('is-run');
  setRuntimeChrome(false);
  setBadge('', '');
}

function showRunView(display) {
  view = 'run';
  els.app.dataset.view = 'run';
  els.app.dataset.display = display === 'vga' ? 'vga' : 'serial';
  els.bootView.hidden = true;
  els.runView.hidden = false;
  els.softkeys.hidden = false;
  els.toast.classList.add('is-run');
  setRuntimeChrome(true);
  setBadge('ready', 'statusReady');
  updateDisplayButton();
}

/* ------------------------------------------------------------------ loader */

let currentLoaderProfile = null;

function loaderProfile() {
  return currentLoaderProfile;
}

function openLoader(profile) {
  currentLoaderProfile = profile;
  loaderStageKey = 'stageImage';
  loaderPct = 0;
  els.loader.hidden = false;
  els.loaderIcon.replaceChildren(icon(profile.icon));
  els.loaderTitle.textContent = t('loadingTitle', { name: profileName(profile) });
  els.loaderStage.textContent = t('stageImage');
  els.loaderDetail.textContent = '';
  els.loaderPct.textContent = '0%';
  els.loaderBar.style.width = '0%';
  els.loaderProgress.classList.remove('is-indeterminate');
  els.loaderProgress.setAttribute('aria-valuenow', '0');
  els.loaderError.hidden = true;
  els.loaderErrorText.textContent = '';
  els.loaderCancel.hidden = false;
  els.loaderBack.hidden = true;
  els.loaderRetry.hidden = true;
  try { els.loaderCancel.focus(); } catch (err) { /* ignore */ }
}

function updateLoaderStage(stageKey, pct, detail) {
  loaderStageKey = stageKey;
  els.loaderStage.textContent = t(stageKey);
  if (detail !== undefined) els.loaderDetail.textContent = detail;
  if (pct === null) {
    els.loaderProgress.classList.add('is-indeterminate');
    els.loaderPct.textContent = '…';
    return;
  }
  if (typeof pct === 'number') {
    loaderPct = Math.max(0, Math.min(100, Math.round(pct)));
    els.loaderProgress.classList.remove('is-indeterminate');
    els.loaderBar.style.width = `${loaderPct}%`;
    els.loaderProgress.setAttribute('aria-valuenow', String(loaderPct));
    els.loaderPct.textContent = `${loaderPct}%`;
  }
}

function errorKeyFor(err) {
  const code = err instanceof BootError ? err.code : 'download';
  switch (code) {
    case 'hash': return 'errorHash';
    case 'network': return 'errorNetwork';
    case 'unsupported': return 'errorUnsupported';
    case 'tooLarge': return 'errorTooLarge';
    case 'tooSmall': return 'errorTooSmall';
    case 'customMissing': return 'errorCustomMissing';
    case 'customBoth': return 'errorCustomBoth';
    case 'customUrl': return 'errorCustomUrl';
    case 'customDevice': return 'errorCustomMissing';
    case 'customDisplay': return 'errorCustomMissing';
    case 'config': return 'errorConfig';
    case 'aborted': return 'errorAborted';
    default: return 'errorDownload';
  }
}

function handleBootError(err) {
  isBooting = false;
  abortController = null;
  if (vm.emulator) void vm.destroyEmulator();
  const key = errorKeyFor(err);
  if (!els.loader.hidden) {
    els.loaderError.hidden = false;
    els.loaderErrorTitle.textContent = t('errorTitle');
    els.loaderErrorText.textContent = key === 'errorConfig'
      ? t('errorConfig', { message: (err && err.detail) || (err && err.message) || '' })
      : t(key);
    els.loaderCancel.hidden = true;
    els.loaderBack.hidden = false;
    els.loaderRetry.hidden = false;
    els.loaderStage.textContent = t('errorTitle');
    els.loaderProgress.classList.remove('is-indeterminate');
    els.loaderBar.style.width = '0%';
    els.loaderPct.textContent = '0%';
    try { els.loaderRetry.focus(); } catch (errFocus) { /* ignore */ }
  } else {
    showToast(key === 'errorConfig'
      ? t('errorConfig', { message: (err && err.detail) || '' })
      : t(key));
  }
  setBadge('error', 'statusError');
}

function closeLoader() {
  els.loader.hidden = true;
  currentLoaderProfile = null;
  loaderStageKey = '';
  els.loaderError.hidden = true;
}

function cancelBoot() {
  if (abortController) {
    try { abortController.abort(); } catch (err) { /* ignore */ }
    abortController = null;
  }
  const wasBooting = isBooting;
  isBooting = false;
  if (vm.emulator) void vm.destroyEmulator();
  closeLoader();
  showBootView();
  updateOptionsUI();
  if (wasBooting) showToast(t('errorAborted'));
}

function resetToKernelChooser() {
  if (isBooting) cancelBoot();
  if (vm.emulator) void vm.destroyEmulator();
  closeLoader();
  showBootView();
  updateOptionsUI();
  syncCardSelection();
  const card = els.profileGrid.querySelector(`[data-profile="${selectedId}"]`);
  if (card) card.focus();
}

/* ------------------------------------------------------------------ boot flow */

function collectBootOptions(profile) {
  const isCustom = profile.id === 'custom';
  const errors = customValidationErrors();
  if (errors.length) throw new BootError(errors[0]);
  const device = isCustom ? els.customDevice.value : profile.bootDevice;
  const display = isCustom ? els.customDisplay.value : profile.display;
  const cmdline = isCustom ? els.customCmdline.value.trim() : profile.cmdline;
  const filesystem = isCustom ? device === 'bzimage' : Boolean(profile.filesystem);
  return {
    ram: prefs.ram,
    network: profile.network ? Boolean(prefs.network) : false,
    display,
    bootDevice: device,
    cmdline,
    filesystem,
    custom: isCustom
      ? { file: customFile, url: customFile ? '' : els.customUrl.value.trim() }
      : null
  };
}

function finishBoot(display) {
  const profile = currentLoaderProfile || selectedProfile();
  isBooting = false;
  abortController = null;
  updateLoaderStage('stageReady', 100, '');
  closeLoader();
  showRunView(display);
  const card = els.profileGrid.querySelector(`[data-profile="${profile.id}"]`);
  if (card) card.setAttribute('aria-checked', 'true');
  vm.applyDisplayMode(display);
  vm.setCtrlLock(false);
}

async function startBoot() {
  if (isBooting) return;
  const profile = selectedProfile();
  updateOptionsUI();
  let options;
  try {
    options = collectBootOptions(profile);
  } catch (err) {
    showToast(t(errorKeyFor(err)));
    return;
  }
  isBooting = true;
  abortController = new AbortController();
  prefs.profileId = profile.id;
  savePrefs(prefs);
  updateOptionsUI();
  openLoader(profile);
  setBadge('loading', 'statusLoading');
  const signal = abortController.signal;
  const locale = localeFor();
  try {
    const { buffer } = await loadProfileImage(profile, options.custom, {
      signal,
      onProgress: (progress) => {
        if (isBooting === false) return;
        if (progress.verifying) {
          updateLoaderStage('stageVerify', 78, '');
          return;
        }
        const loaded = Number(progress.loaded) || 0;
        const total = Number(progress.total) || 0;
        const pct = total > 0 ? Math.min(72, Math.round((loaded / total) * 72)) : null;
        const detail = total > 0
          ? `${formatBytes(loaded, locale)} / ${formatBytes(total, locale)}`
          : formatBytes(loaded, locale);
        updateLoaderStage('stageImage', pct, detail);
      }
    });
    if (!isBooting || signal.aborted) throw new BootError('aborted');
    updateLoaderStage('stageVerify', 78, '');
    updateLoaderStage('stageEngine', 82, '');
    currentRun = { profile, options };
    await vm.start({
      profile,
      imageBuffer: buffer,
      ram: options.ram,
      network: options.network,
      display: options.display,
      bootDevice: options.bootDevice,
      cmdline: options.cmdline,
      filesystem: options.filesystem
    });
  } catch (err) {
    if (signal.aborted || (err && err.name === 'AbortError')) {
      if (isBooting) cancelBoot();
      return;
    }
    handleBootError(err);
  }
}

/* ------------------------------------------------------------------ runtime actions */

async function changeKernel() {
  if (isBooting) return;
  await vm.destroyEmulator();
  currentRun = null;
  closeLoader();
  showBootView();
  updateOptionsUI();
  syncCardSelection();
  const card = els.profileGrid.querySelector(`[data-profile="${selectedId}"]`);
  if (card) card.focus();
}

function restartVM() {
  if (!vm.emulator) return;
  showToast(t('toastRestart'));
  setBadge('booting', 'statusBooting');
  vm.restart();
}

function toggleDisplay() {
  if (!vm.emulator) return;
  const current = els.app.dataset.display === 'vga' ? 'vga' : 'serial';
  const next = current === 'vga' ? 'serial' : 'vga';
  els.app.dataset.display = next;
  vm.switchDisplay(next);
  updateDisplayButton();
}

/* ------------------------------------------------------------------ info modal */

function renderInfoContent() {
  if (!currentRun) return;
  const { profile, options } = currentRun;
  els.infoBody.replaceChildren();
  const sections = [];
  sections.push(h('div', { class: 'wl-info__section' }, [
    h('p', { text: t(profile.descKey) })
  ]));
  const meta = [
    `${t('infoMemory')}: ${options.ram} MB`,
    `${t('infoDisplay')}: ${t(options.display === 'vga' ? 'displayVga' : 'displaySerial')}`,
    `${t('infoSource')}: ${profile.image ? profile.image.file : (options.custom && options.custom.file ? options.custom.file.name : options.custom && options.custom.url ? options.custom.url : profile.family)}`
  ];
  sections.push(h('div', { class: 'wl-info__section' }, [
    h('h3', { text: t('infoShortcuts') }),
    h('p', { text: t('shortcutsText') })
  ]));
  sections.push(h('div', { class: 'wl-info__section' }, [
    h('h3', { text: t('infoMemory') }),
    h('div', { class: 'wl-info__chips' }, meta.map((text) => h('span', { text })))
  ]));
  sections.push(h('div', { class: 'wl-info__section' }, [
    h('h3', { text: t('infoFeatures') }),
    h('div', { class: 'wl-info__chips' }, profile.featureKeys.map((key) => h('span', { text: t(key) })))
  ]));
  sections.push(h('div', { class: 'wl-info__section' }, [
    h('h3', { text: t('infoCommands') }),
    h('div', { class: 'wl-info__chips' }, profile.commands.map((cmd) => h('span', { text: cmd })))
  ]));
  els.infoBody.append(...sections);
}

function openInfo() {
  if (!currentRun) return;
  infoTrigger = document.activeElement;
  infoOpen = true;
  renderInfoContent();
  els.infoModal.hidden = false;
  try { els.infoClose.focus(); } catch (err) { /* ignore */ }
}

function closeInfo() {
  if (!infoOpen) return;
  infoOpen = false;
  els.infoModal.hidden = true;
  const trigger = infoTrigger;
  infoTrigger = null;
  if (trigger && document.contains(trigger) && typeof trigger.focus === 'function') {
    try { trigger.focus(); } catch (err) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ focus trap & events */

function focusable(container) {
  return Array.from(container.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((node) => node.getClientRects().length > 0);
}

function trapFocus(event, container) {
  const items = focusable(container);
  if (!items.length) {
    event.preventDefault();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !container.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function decodeKey(value) {
  return String(value || '').replace(/\\x1b/g, '\x1b').replace(/\\t/g, '\t');
}

function onSoftKey(button) {
  if (button.id === 'btnKbd') {
    if (els.app.dataset.display === 'vga') {
      try { els.vgaScreen.focus(); } catch (err) { /* ignore */ }
    } else {
      try { vm.term?.focus(); } catch (err) { /* ignore */ }
    }
    return;
  }
  const key = button.dataset.key;
  if (!key) return;
  if (key === 'ctrl') {
    vm.setCtrlLock(!vm.getDebugState().ctrlLock);
    return;
  }
  vm.sendSoftKey(decodeKey(key));
  if (els.app.dataset.display === 'vga') {
    try { els.vgaScreen.focus(); } catch (err) { /* ignore */ }
  } else {
    try { vm.term?.focus(); } catch (err) { /* ignore */ }
  }
}

function onDocumentKeydown(event) {
  if (infoOpen) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeInfo();
      return;
    }
    if (event.key === 'Tab') {
      trapFocus(event, els.infoModal.querySelector('.wl-modal__box'));
    }
    return;
  }
  if (!els.loader.hidden) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (els.loaderCancel.hidden) resetToKernelChooser();
      else cancelBoot();
      return;
    }
    if (event.key === 'Tab') {
      trapFocus(event, els.loader.querySelector('.wl-loader__box'));
    }
    return;
  }
  if (event.key === 'F9' && view === 'run') {
    event.preventDefault();
    els.softkeys.classList.toggle('hidden');
    return;
  }
  if (event.key === 'Enter' && view === 'boot') {
    const active = document.activeElement;
    const tag = active ? active.tagName : '';
    if (/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(tag)) return;
    if (!els.bootBtn.disabled && !isBooting) {
      event.preventDefault();
      void startBoot();
    }
  }
}

function bindEvents() {
  els.bootBtn.addEventListener('click', () => void startBoot());

  els.ramRange.addEventListener('input', () => {
    prefs.ram = clampMemory(selectedProfile(), els.ramRange.value);
    els.ramValue.textContent = `${prefs.ram} MB`;
    savePrefs(prefs);
  });

  els.networkToggle.addEventListener('change', () => {
    prefs.network = els.networkToggle.checked;
    savePrefs(prefs);
  });

  els.customDevice.addEventListener('change', () => {
    prefs.custom.device = els.customDevice.value;
    savePrefs(prefs);
    updateOptionsUI();
  });
  els.customDisplay.addEventListener('change', () => {
    prefs.custom.display = els.customDisplay.value;
    savePrefs(prefs);
  });
  els.customCmdline.addEventListener('input', () => {
    prefs.custom.cmdline = els.customCmdline.value.slice(0, 200);
    savePrefs(prefs);
  });
  els.customUrl.addEventListener('input', () => {
    if (els.customUrl.value && customFile) {
      customFile = null;
      els.customFileInput.value = '';
    }
    updateOptionsUI();
  });
  els.customFileBtn.addEventListener('click', () => {
    els.customFileInput.value = '';
    els.customFileInput.click();
  });
  els.customFileInput.addEventListener('change', () => {
    const file = els.customFileInput.files && els.customFileInput.files[0];
    customFile = file || null;
    if (customFile) els.customUrl.value = '';
    updateOptionsUI();
  });

  els.loaderCancel.addEventListener('click', cancelBoot);
  els.loaderBack.addEventListener('click', resetToKernelChooser);
  els.loaderRetry.addEventListener('click', () => {
    closeLoader();
    isBooting = false;
    void startBoot();
  });

  els.infoBtn.addEventListener('click', openInfo);
  els.infoClose.addEventListener('click', closeInfo);
  els.infoModal.addEventListener('click', (event) => {
    if (event.target === els.infoModal) closeInfo();
  });

  els.restartBtn.addEventListener('click', restartVM);
  els.changeKernelBtn.addEventListener('click', () => { void changeKernel(); });
  els.displayBtn.addEventListener('click', toggleDisplay);

  els.softkeys.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) onSoftKey(button);
  });

  window.addEventListener('keydown', onDocumentKeydown);
  window.addEventListener('project:langchange', (event) => {
    const lang = event && event.detail && event.detail.lang;
    if (lang) setLang(lang);
    applyStatic(document);
    refreshLanguage();
  });
}

/* ------------------------------------------------------------------ init */

function initVM() {
  vm = new WebLinuxVM({
    terminal: els.terminal,
    terminalWrap: els.terminalWrap,
    vgaWrap: els.vgaWrap,
    vga: els.vgaScreen,
    screenText: els.screenText,
    screenCanvas: els.screenCanvas
  }, {
    onStatus: (statusKey) => {
      if (view === 'run') setBadge('booting', statusKey);
    },
    onStage: (stageKey) => {
      if (isBooting && !els.loader.hidden) updateLoaderStage(stageKey, 92, '');
    },
    onEngineProgress: (event) => {
      if (isBooting && !els.loader.hidden && event) {
        updateLoaderStage('stageEngine', 86, event.file_name || '');
      }
    },
    onReady: (display) => {
      if (view === 'run') {
        setBadge('ready', 'statusReady');
      } else if (isBooting) {
        finishBoot(display);
      }
    },
    onError: (err) => {
      if (isBooting || view === 'boot') handleBootError(err);
    },
    onDisplay: (mode) => {
      els.app.dataset.display = mode === 'vga' ? 'vga' : 'serial';
      updateDisplayButton();
    },
    onCtrlChange: (locked) => {
      const ctrl = els.softkeys.querySelector('[data-key="ctrl"]');
      if (!ctrl) return;
      ctrl.classList.toggle('on', locked);
      ctrl.setAttribute('aria-pressed', String(locked));
    }
  });
  const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  vm.setTheme(theme);
  themeObserver = new MutationObserver(() => {
    const next = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    vm.setTheme(next);
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detectLang();
  initLang(shellLang);
  applyStatic(document);
  initVM();
  buildProfiles();
  renderSelectedSummary(selectedProfile());
  updateOptionsUI();
  showBootView();
  bindEvents();
  initGlass(document);

  window.__webLinux = {
    getState: () => ({
      view,
      selectedId,
      profileIdRunning: currentRun ? currentRun.profile.id : null,
      prefs: {
        profileId: prefs.profileId,
        ram: prefs.ram,
        network: prefs.network,
        custom: { ...prefs.custom }
      },
      customFile: customFile ? customFile.name : null,
      isBooting,
      badgeState,
      display: els.app.dataset.display,
      lang: getLang()
    }),
    getVM: () => vm,
    selectProfile,
    startBoot,
    cancelBoot,
    changeKernel,
    restartVM,
    toggleDisplay,
    openInfo,
    closeInfo,
    profiles: PROFILES.map((profile) => profile.id)
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
