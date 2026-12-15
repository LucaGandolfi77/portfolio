import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODELS, QWERTY_ROWS, TEXT_SCREENS, findModel, modelForForm, isTextScreen,
  modelControls, REQUIRED_CONTROLS, keyboardAction, qwertyKeyValue
} from '../js/models.js';
import {
  COLOR_PALETTES, COLOR_DEPTHS, DEPTHS, colorPaletteFor, normalizeAppearance, DEFAULT_APPEARANCE, quantizeHex
} from '../js/appearance.js';
import { T9Input } from '../js/t9.js';

test('registers five original models with unique ids and names', () => {
  assert.equal(MODELS.length, 5);
  assert.equal(new Set(MODELS.map((m) => m.id)).size, 5);
  assert.equal(new Set(MODELS.map((m) => m.name)).size, 5);
  assert.deepEqual(MODELS.map((m) => m.id), ['brick', 'slide', 'clam', 'joy', 'keys']);
});

test('no model name or tagline uses third-party handset trademarks', () => {
  // Built from parts so the trademark words never appear literally in the repo.
  const banned = new RegExp(['black' + 'berry', 'moto' + 'rola', 'raz' + 'r', '\\bv' + '3\\b'].join('|'), 'i');
  for (const model of MODELS) {
    assert.doesNotMatch(model.name, banned);
    assert.doesNotMatch(model.tagline, banned);
  }
});

test('every model declares a shell form the phone already knows', () => {
  const forms = ['brick', 'flip', 'slider'];
  for (const model of MODELS) assert.ok(forms.includes(model.form), model.id);
  assert.equal(findModel('clam').form, 'flip');
  assert.equal(findModel('slide').form, 'slider');
  assert.equal(findModel('keys').keys, 'qwerty');
  assert.equal(findModel('nope').id, 'brick');
});

test('legacy form maps to a matching model', () => {
  assert.equal(modelForForm('flip'), 'clam');
  assert.equal(modelForForm('slider'), 'slide');
  assert.equal(modelForForm('brick'), 'brick');
  assert.equal(modelForForm('anything'), 'brick');
});

test('every model declares the required controls (no unreachable app)', () => {
  for (const model of MODELS) {
    const controls = modelControls(model);
    for (const required of REQUIRED_CONTROLS) {
      assert.ok(controls.includes(required), `${model.id} is missing ${required}`);
    }
  }
});

test('the handset markup has an element for every control each model declares', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const root = path.dirname(fileURLToPath(import.meta.url)) + '/..';
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'css', 'models.css'), 'utf8');
  const hasId = (id) => html.includes(`id="${id}"`);
  // Fixed controls that every model shows.
  for (const id of ['btnSoftLeft', 'btnSoftRight', 'btnCenter', 'btnUp', 'btnDown', 'btnLeft', 'btnRight', 'btnCall', 'btnEnd']) {
    assert.ok(hasId(id), 'missing #' + id);
  }
  // Digits and * # are either physical keys or on the QWERTY keyboard.
  for (const digit of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '#']) {
    assert.ok(html.includes(`data-key="${digit}"`), 'missing keypad key ' + digit);
  }
  for (const model of MODELS) {
    if (model.side) assert.ok(hasId('btnSide'), 'side key needed by ' + model.id);
    if (model.trackpad) assert.ok(hasId('trackpad'), 'trackpad needed by ' + model.id);
    if (model.menuRow) {
      for (const id of ['btnMenu', 'btnHome', 'btnEsc']) assert.ok(hasId(id), id + ' needed by ' + model.id);
    }
    if (model.keys === 'qwerty') {
      assert.ok(hasId('qwerty'), 'qwerty needed by ' + model.id);
      // Keys Pro hides the 12-key pad, so its QWERTY must carry every digit and * #.
      const flat = QWERTY_ROWS.flat();
      for (const symbol of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '#']) {
        assert.ok(flat.includes(symbol), 'QWERTY missing ' + symbol);
      }
      assert.match(css, /html\[data-model="keys"\] \.keypad \{ display: none; \}/);
    }
  }
});

test('colour depth quantizes palette colours per channel', () => {
  assert.equal(quantizeHex('#ffffff', [8, 8, 8]), '#ffffff');
  assert.equal(quantizeHex('#123456', [8, 8, 8]), '#123456');
  // 4 bits per channel: 0x12 -> level 1 -> 0x11, 0x34 -> level 3 -> 0x33, 0x56 -> level 5 -> 0x55
  assert.equal(quantizeHex('#123456', [4, 4, 4]), '#113355');
  assert.equal(quantizeHex('#000000', [4, 4, 4]), '#000000');
  assert.equal(quantizeHex('#ffffff', [5, 6, 5]), '#ffffff');
  assert.equal(quantizeHex('rgba(0, 0, 0, .3)', [4, 4, 4]), 'rgba(0, 0, 0, .3)', 'non-hex values are unchanged');
});

test('flip and slide models expose the shell toggle, brick models do not', () => {
  assert.ok(modelControls('clam').includes('shell'));
  assert.ok(modelControls('slide').includes('shell'));
  assert.ok(!modelControls('brick').includes('shell'));
  assert.ok(modelControls('slide').includes('side:back'));
  assert.ok(modelControls('keys').includes('trackpad'));
  assert.ok(modelControls('keys').includes('menu'));
});

test('keyboard mapping is per model and per screen', () => {
  assert.equal(keyboardAction('brick', 'ArrowUp'), 'up');
  assert.equal(keyboardAction('brick', 'Enter'), 'center');
  assert.equal(keyboardAction('brick', 'Escape'), 'back');
  assert.equal(keyboardAction('brick', 'Backspace'), 'softRight');
  assert.equal(keyboardAction('brick', '5'), 'digit:5');
  assert.equal(keyboardAction('brick', '*'), 'star');
  assert.equal(keyboardAction('brick', '#'), 'hash');
  assert.equal(keyboardAction('brick', 'f'), 'shell');
  assert.equal(keyboardAction('brick', 'c'), 'call');
  assert.equal(keyboardAction('brick', 'x'), 'end');
  assert.equal(keyboardAction('brick', 'm'), null, 'menu key only on the menu-row model');
  assert.equal(keyboardAction('keys', 'm'), 'menu');
  assert.equal(keyboardAction('brick', 'q'), null);
});

test('QWERTY model types letters into text screens instead of shortcuts', () => {
  assert.equal(keyboardAction('keys', 'c', true), 'text:c');
  assert.equal(keyboardAction('keys', 'f', true), 'text:f');
  assert.equal(keyboardAction('keys', 'x', true), 'text:x');
  assert.equal(keyboardAction('keys', '7', true), 'text:7');
  assert.equal(keyboardAction('keys', ' ', true), 'text: ');
  assert.equal(keyboardAction('keys', 'c', false), 'call', 'outside text screens c still calls');
  assert.equal(keyboardAction('keys', 'ArrowLeft', true), 'left', 'arrows still navigate in text');
  assert.equal(keyboardAction('keys', 'Shift', true), null);
  assert.equal(keyboardAction('brick', 'c', true), 'call', 'brick model keeps shortcuts on text screens');
});

test('QWERTY layout has numbers, letters, * and # on the on-screen keyboard', () => {
  const flat = QWERTY_ROWS.flat();
  for (const digit of '0123456789') assert.ok(flat.includes(digit), digit);
  for (const symbol of ['*', '#']) assert.ok(flat.includes(symbol), symbol);
  assert.equal(QWERTY_ROWS[1].join(''), 'qwertyuiop');
  assert.equal(QWERTY_ROWS[2].join(''), 'asdfghjkl' + 'DEL');
});

test('on-screen QWERTY keys produce the right key values', () => {
  assert.equal(qwertyKeyValue('a'), 'a');
  assert.equal(qwertyKeyValue('a', true), 'A');
  assert.equal(qwertyKeyValue('DEL'), 'Backspace');
  assert.equal(qwertyKeyValue('ENTER'), 'Enter');
  assert.equal(qwertyKeyValue('SPACE'), ' ');
  assert.equal(qwertyKeyValue('SHIFT'), null);
});

test('text screens are the composers only', () => {
  assert.deepEqual(TEXT_SCREENS, ['compose', 'noteEdit', 'calCompose']);
  assert.equal(isTextScreen('compose'), true);
  assert.equal(isTextScreen('home'), false);
});

test('T9Input.insert appends letters directly and respects the limit', () => {
  const input = new T9Input();
  assert.equal(input.insert('h'), true);
  assert.equal(input.insert('i'), true);
  assert.equal(input.value, 'hi');
  assert.equal(input.insert('!', 2), false, 'limit reached');
  assert.equal(input.value, 'hi');
  input.caps = true;
  input.insert('a');
  assert.equal(input.value, 'hiA');
});

test('T9Input.insert does not cycle the previous multi-tap key', () => {
  const input = new T9Input();
  input.press('2', 1000);
  input.insert('z');
  input.press('2', 1100);
  assert.equal(input.value, 'aza', 'a fresh press after insert starts a new cycle');
});

test('colour palettes are a separate registry with all semantic colours', () => {
  assert.equal(COLOR_PALETTES.length >= 3, true);
  for (const palette of COLOR_PALETTES) {
    for (const key of ['bg', 'ink', 'line', 'dim', 'glow', 'ok', 'warn', 'bad', 'accent']) {
      assert.ok(palette[key], palette.id + ' ' + key);
    }
  }
  assert.equal(DEPTHS.map((d) => d.id).join(','), 'mono,color');
  assert.equal(colorPaletteFor('oled').id, 'oled');
  assert.equal(colorPaletteFor('missing').id, COLOR_PALETTES[0].id);
});

test('appearance defaults include model and display depth', () => {
  assert.equal(DEFAULT_APPEARANCE.model, 'brick');
  assert.equal(DEFAULT_APPEARANCE.depth, 'mono');
  assert.equal(DEFAULT_APPEARANCE.colorPalette, 'night');
});

test('model is authoritative for shell form and survives a 0.3 form-only save', () => {
  const migrated = normalizeAppearance({ form: 'slider' });
  assert.equal(migrated.model, 'slide');
  assert.equal(migrated.form, 'slider');
  const explicit = normalizeAppearance({ model: 'keys', form: 'flip' });
  assert.equal(explicit.model, 'keys');
  assert.equal(explicit.form, 'brick', 'form follows the model when both are present');
  const broken = normalizeAppearance({ model: 'nope', depth: 'rainbow', colorPalette: 'nope' });
  assert.equal(broken.model, 'brick');
  assert.equal(broken.depth, 'mono');
  assert.equal(broken.colorPalette, 'night');
});

test('every model has a short jingle for its easter egg', () => {
  for (const model of MODELS) {
    assert.ok(model.jingle.length >= 3, model.id);
    assert.ok(model.jingle.every((note) => note > 100 && note < 2000), model.id);
  }
});

test('a 0.3 save keeps contacts, messages, notes, events and settings after migration', async () => {
  const { normalizePhone } = await import('../js/store.js');
  const legacy = {
    battery: 41, lastBatteryAt: 1000, theme: 'amber', ui: 'metro', accent: 'lime', form: 'flip',
    finish: 'gold', scanlines: false, keySounds: false, vibration: false, airplane: true,
    pinEnabled: true, ringtone: 1, tetrisBest: 880, invadersBest: 310,
    alarm: { enabled: true, time: '06:45' },
    speedDial: { 1: 'alex' },
    contacts: [{ id: 'alex', name: 'Alex', number: '+39 340 555 0199', reply: 'Ciao' }, { id: 'nina', name: 'Nina', number: '+39 0 1', reply: 'ok' }],
    threads: [{ id: 'alex', contactId: 'alex', messages: [{ from: 'them', text: 'Ciao', at: 1 }, { from: 'me', text: 'Hi', at: 2 }] }],
    calls: [{ id: 'c1', contactId: 'nina', type: 'missed', at: 3 }],
    notes: [{ id: 'n1', text: 'Buy bread', at: 4 }],
    events: [{ id: 'e1', date: '2026-12-24', title: 'Dinner', at: 5 }]
  };
  const phone = normalizePhone(legacy, 10);
  assert.equal(phone.contacts.length, 2);
  assert.equal(phone.threads[0].messages.length, 2);
  assert.equal(phone.calls[0].type, 'missed');
  assert.equal(phone.notes[0].text, 'Buy bread');
  assert.equal(phone.events[0].title, 'Dinner');
  assert.equal(phone.speedDial['1'], 'alex');
  assert.equal(phone.tetrisBest, 880);
  assert.equal(phone.invadersBest, 310);
  assert.equal(phone.alarm.time, '06:45');
  assert.equal(phone.airplane, true);
  assert.equal(phone.pinEnabled, true);
  assert.equal(phone.ringtone, 1);
  assert.equal(phone.theme, 'amber');
  assert.equal(phone.ui, 'metro');
  assert.equal(phone.finish, 'gold');
  // The 0.3 flip form becomes the Clam Slim handset, and the new options get defaults.
  assert.equal(phone.model, 'clam');
  assert.equal(phone.form, 'flip');
  assert.equal(phone.depth, 'mono');
  assert.equal(phone.colorPalette, 'night');
});

test('every file in the service worker precache exists on disk', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const root = path.dirname(fileURLToPath(import.meta.url)) + '/..';
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const block = /const CORE = \[([\s\S]*?)\];/.exec(sw)[1];
  const files = [...block.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]).filter((f) => f !== '');
  assert.ok(files.includes('js/models.js'));
  assert.ok(files.includes('css/models.css'));
  for (const file of files) {
    assert.ok(fs.existsSync(path.join(root, file)), 'missing ' + file);
  }
});

test('colour depth has three levels, defaults to 16M and survives bad values', () => {
  assert.deepEqual(COLOR_DEPTHS.map((depth) => depth.id), ['12', '16', '24']);
  assert.equal(normalizeAppearance({}).colorBits, '24');
  assert.equal(normalizeAppearance({ colorBits: 16 }).colorBits, '16');
  assert.equal(normalizeAppearance({ colorBits: '12' }).colorBits, '12');
  assert.equal(normalizeAppearance({ colorBits: '7' }).colorBits, '24');
});
