/**
 * Domus Studio — Cozy Deep-Customization Property Inspector Panel.
 * Supports custom HEX color pickers alongside curated cozy material swatches,
 * 3D atmosphere & warmth controls, baseboard styling, item mirroring (flipX),
 * quick proportional scaling, custom labels, per-item light toggles, and 8 styles.
 */

import { getCatalogItem, getMaterial, MATERIALS, PET_COAT_PRESETS, PET_EYE_PRESETS } from '../core/catalog.js';
import { DESIGN_STYLES } from '../core/auto-furnish.js';
import { computeBOM } from '../core/bom.js';
import { buildNodeMap, wallLength } from '../core/geometry.js';
import { ROOM_CATEGORIES } from '../core/rooms.js';
import { ATMOSPHERES } from '../viewer3d/engine3d.js';
import { WEATHER_MODES } from '../viewer3d/weather.js';
import { getLang, t } from './i18n.js';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, String(v));
  }
  for (const c of Array.isArray(children) ? children : [children]) {
    if (c === null || c === undefined) continue;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

/**
 * Material swatches + integrated custom HEX color wheel picker & reset button.
 */
function finishPicker(label, group, currentMatId, currentHex, onPickMat, onPickHex) {
  const list = group === 'all' ? MATERIALS : MATERIALS.filter((m) => m.group === group);
  const lang = getLang();
  const activeHex = currentHex || getMaterial(currentMatId).color;

  const colorInput = el('input', {
    type: 'color',
    className: 'ds-color-input',
    value: activeHex,
    title: t('customColor'),
    'aria-label': `${label} — ${t('customColor')}`
  });
  colorInput.addEventListener('input', () => onPickHex(colorInput.value));

  const header = el('div', { className: 'ds-sec__head' }, [
    el('span', { className: 'ds-field__label', text: label }),
    el('div', { className: 'ds-color-bar' }, [
      colorInput,
      currentHex
        ? el('button', {
            type: 'button',
            className: 'ds-link-btn',
            text: t('resetColor'),
            onClick: () => onPickHex(null)
          })
        : null
    ])
  ]);

  const grid = el(
    'div',
    { className: 'ds-swatches' },
    list.map((m) => {
      const btn = el('button', {
        type: 'button',
        className: `ds-swatch${!currentHex && m.id === currentMatId ? ' is-active' : ''}`,
        title: lang === 'en' ? m.nameEn : m.nameIt,
        'aria-label': lang === 'en' ? m.nameEn : m.nameIt,
        onClick: () => {
          onPickMat(m.id);
          if (currentHex) onPickHex(null);
        }
      });
      btn.style.background = `linear-gradient(135deg, ${m.color} 55%, ${m.secondary} 100%)`;
      return btn;
    })
  );

  return el('div', { className: 'ds-sec' }, [header, grid]);
}

function numField(label, value, { min = 0, max = 10000, step = 5, onChange }) {
  const input = el('input', {
    type: 'number',
    className: 'pf-input ds-num-input',
    value: String(Math.round(value)),
    min: String(min),
    max: String(max),
    step: String(step)
  });
  input.addEventListener('change', () => {
    const v = Number(input.value);
    if (Number.isFinite(v)) onChange(Math.max(min, Math.min(max, v)));
  });
  return el('label', { className: 'ds-field' }, [
    el('span', { className: 'ds-field__label', text: label }),
    input
  ]);
}

export function renderInspector(container, store, actions = {}) {
  const { project, level, ui } = store.getState();
  const lang = getLang();
  container.innerHTML = '';

  const sel = ui.selection;

  if (sel?.type === 'item') {
    const item = level.items.find((i) => i.id === sel.id);
    if (item) return renderItemInspector(container, item, store, lang, actions);
  }
  if (sel?.type === 'room') {
    const room = level.rooms.find((r) => r.id === sel.id);
    if (room) return renderRoomInspector(container, room, store, lang, actions);
  }
  if (sel?.type === 'wall') {
    const wall = level.walls.find((w) => w.id === sel.id);
    if (wall) return renderWallInspector(container, wall, level, store, lang);
  }
  if (sel?.type === 'opening') {
    const wall = level.walls.find((w) => w.id === sel.wallId);
    const op = wall?.openings.find((o) => o.id === sel.id);
    if (wall && op) return renderOpeningInspector(container, wall, op, store, lang);
  }

  return renderProjectOverview(container, project, level, ui, store, lang, actions);
}

function renderProjectOverview(container, project, level, ui, store, lang, actions) {
  const bom = computeBOM(project);
  const env = project.environment || {};

  const nameInput = el('input', {
    type: 'text',
    className: 'pf-input',
    value: project.meta.name || 'Casa',
    'aria-label': 'Project name'
  });
  nameInput.addEventListener('change', () => {
    const val = nameInput.value.trim();
    if (val) store.updateProjectMeta({ name: val });
  });

  const kpis = el('div', { className: 'ds-kpi-grid' }, [
    el('div', { className: 'ds-kpi' }, [
      el('span', { className: 'ds-kpi__val', text: `${bom.totals.floorNetSqm.toFixed(1)} m²` }),
      el('span', { className: 'ds-kpi__lbl', text: t('totalNetArea') })
    ]),
    el('div', { className: 'ds-kpi' }, [
      el('span', { className: 'ds-kpi__val', text: `€${bom.totals.grandTotalEur.toLocaleString('it-IT')}` }),
      el('span', { className: 'ds-kpi__lbl', text: t('budgetEst') })
    ])
  ]);

  // 5 Cozy 3D Atmospheres + Live Weather particles + Roof & Beams
  const atmoRow = el(
    'div',
    { className: 'ds-chip-row' },
    ATMOSPHERES.map((a) =>
      el('button', {
        type: 'button',
        className: `ds-chip${(env.atmosphere || 'golden_garden') === a.id ? ' is-active' : ''}`,
        text: lang === 'en' ? a.nameEn : a.nameIt,
        onClick: () => store.updateEnvironment({ atmosphere: a.id })
      })
    )
  );

  const weatherRow = el(
    'div',
    { className: 'ds-chip-row' },
    WEATHER_MODES.map((wm) =>
      el('button', {
        type: 'button',
        className: `ds-chip${(env.weather || 'auto') === wm.id ? ' is-active' : ''}`,
        text: lang === 'en' ? wm.nameEn : wm.nameIt,
        onClick: () => store.updateEnvironment({ weather: wm.id })
      })
    )
  );

  const roofRow = el(
    'div',
    { className: 'ds-chip-row' },
    [
      ['none', t('roofNone')],
      ['pitched', t('roofPitched')],
      ['chalet', t('roofChalet')],
      ['flat_skylight', t('roofFlat')]
    ].map(([rid, rlbl]) =>
      el('button', {
        type: 'button',
        className: `ds-chip${(project.meta?.roofStyle || 'none') === rid ? ' is-active' : ''}`,
        text: rlbl,
        onClick: () => store.updateProjectMeta({ roofStyle: rid })
      })
    )
  );

  const beamsToggle = el('button', {
    type: 'button',
    className: `ds-chip${project.meta?.exposedBeams ? ' is-active' : ''}`,
    text: `${t('exposedBeams')}: ${project.meta?.exposedBeams ? 'ON' : 'OFF'}`,
    onClick: () => store.updateProjectMeta({ exposedBeams: !project.meta?.exposedBeams })
  });

  // Solar hour + Warmth glow sliders
  const hour = env.sunHour ?? 16.5;
  const hh = Math.floor(hour);
  const mm = Math.round((hour - hh) * 60);
  const hourLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

  const sunSlider = el('input', {
    type: 'range',
    className: 'ds-range',
    min: '6',
    max: '21.5',
    step: '0.5',
    value: String(hour)
  });
  sunSlider.addEventListener('input', () => {
    store.updateEnvironment({ sunHour: Number(sunSlider.value) }, { recordHistory: false });
  });

  const warmth = env.warmth ?? 0.72;
  const warmthSlider = el('input', {
    type: 'range',
    className: 'ds-range',
    min: '0',
    max: '1',
    step: '0.05',
    value: String(warmth)
  });
  warmthSlider.addEventListener('input', () => {
    store.updateEnvironment({ warmth: Number(warmthSlider.value) }, { recordHistory: false });
  });

  const timePresets = el(
    'div',
    { className: 'ds-chip-row' },
    [
      [7.5, t('morning')],
      [13.5, t('noon')],
      [18.0, t('sunset')],
      [21, t('night')]
    ].map(([hVal, lbl]) =>
      el('button', {
        type: 'button',
        className: `ds-chip${Math.abs(hour - hVal) < 0.8 ? ' is-active' : ''}`,
        text: lbl,
        onClick: () => store.updateEnvironment({ sunHour: hVal })
      })
    )
  );

  // House baseboard finish quick selector
  const bbOptions = [
    ['wood_honey', 'Miele', 'Honey'],
    ['wood_walnut', 'Noce', 'Walnut'],
    ['lacquer_cream', 'Panna', 'Cream'],
    ['lacquer_white', 'Bianco', 'White'],
    ['metal_anthracite', 'Antracite', 'Iron']
  ];
  const curBB = project.meta?.baseboardMaterial || 'wood_honey';
  const bbRow = el(
    'div',
    { className: 'ds-chip-row' },
    bbOptions.map(([mid, itLbl, enLbl]) =>
      el('button', {
        type: 'button',
        className: `ds-chip${curBB === mid ? ' is-active' : ''}`,
        text: lang === 'en' ? enLbl : itLbl,
        onClick: () => store.updateProjectMeta({ baseboardMaterial: mid })
      })
    )
  );

  // Rooms list
  const roomsBlock = level.rooms.length
    ? el(
        'div',
        { className: 'ds-room-list' },
        level.rooms.map((r) =>
          el(
            'button',
            {
              type: 'button',
              className: 'ds-room-row',
              onClick: () => {
                store.setUI({ selection: { type: 'room', id: r.id } });
                if (r.centroidMm && actions.onFocusPoint) actions.onFocusPoint(r.centroidMm.x, r.centroidMm.y);
              }
            },
            [
              el('span', { className: 'ds-room-row__name', text: r.name }),
              el('span', { className: 'ds-room-row__area', text: `${r.areaSqm.toFixed(1)} m²` })
            ]
          )
        )
      )
    : el('p', { className: 'ds-hint', text: t('noRoomsYet') });

  // 8 Auto-furnish styles
  const styleCards = el(
    'div',
    { className: 'ds-style-grid' },
    DESIGN_STYLES.map((st) =>
      el(
        'button',
        {
          type: 'button',
          className: 'ds-style-card',
          onClick: () => {
            store.autoFurnishLevel(st.id);
            actions.onToast?.(`${t('autoFurnishHouse')}: ${lang === 'en' ? st.nameEn : st.nameIt}`);
          }
        },
        [
          el(
            'div',
            { className: 'ds-style-card__dots' },
            st.swatch.map((hex) => {
              const d = el('span', { className: 'ds-style-dot' });
              d.style.background = hex;
              return d;
            })
          ),
          el('span', { className: 'ds-style-card__name', text: lang === 'en' ? st.nameEn : st.nameIt })
        ]
      )
    )
  );

  container.append(
    el('div', { className: 'ds-sec' }, [nameInput, kpis]),
    el('div', { className: 'ds-sec' }, [
      el('div', { className: 'ds-sec__head' }, [el('span', { text: t('atmosphere') })]),
      atmoRow,
      el('div', { className: 'ds-sec__head' }, [el('span', { text: t('weatherLabel') })]),
      weatherRow,
      el('div', { className: 'ds-sec__head' }, [el('span', { text: t('sunHour') }), el('strong', { text: hourLabel })]),
      sunSlider,
      timePresets,
      el('div', { className: 'ds-sec__head' }, [
        el('span', { text: t('warmth') }),
        el('strong', { text: `${Math.round(warmth * 100)}%` })
      ]),
      warmthSlider
    ]),
    el('div', { className: 'ds-sec' }, [
      el('div', { className: 'ds-sec__head' }, [el('span', { text: t('roofStyle') })]),
      roofRow,
      beamsToggle,
      el('div', { className: 'ds-sec__head' }, [el('span', { text: t('baseboardFinish') })]),
      bbRow
    ]),
    el('div', { className: 'ds-sec' }, [
      el('div', { className: 'ds-sec__head' }, [el('span', { text: t('roomsHeading') }), el('span', { text: String(level.rooms.length) })]),
      roomsBlock
    ]),
    el('div', { className: 'ds-sec' }, [
      el('div', { className: 'ds-sec__head' }, [el('span', { text: t('autoFurnishTitle') })]),
      styleCards
    ])
  );
}

function renderRoomInspector(container, room, store, lang, actions) {
  const nameIn = el('input', { type: 'text', className: 'pf-input', value: room.name || '' });
  nameIn.addEventListener('change', () => store.updateRoom(room.id, { name: nameIn.value.trim() || 'Stanza' }));

  const catSel = el(
    'select',
    { className: 'pf-input' },
    ROOM_CATEGORIES.map((c) => {
      const opt = el('option', { value: c.id, text: lang === 'en' ? c.nameEn : c.nameIt });
      if (c.id === room.category) opt.selected = true;
      return opt;
    })
  );
  catSel.addEventListener('change', () => {
    const cat = ROOM_CATEGORIES.find((c) => c.id === catSel.value);
    store.updateRoom(room.id, {
      category: catSel.value,
      name: room.name.startsWith('Stanza ') && cat ? (lang === 'en' ? cat.nameEn : cat.nameIt) : room.name
    });
  });

  const styleBtns = el(
    'div',
    { className: 'ds-style-grid' },
    DESIGN_STYLES.map((st) =>
      el(
        'button',
        {
          type: 'button',
          className: 'ds-style-card',
          onClick: () => {
            store.autoFurnishRoom(room.id, st.id);
            actions.onToast?.(`${room.name} → ${lang === 'en' ? st.nameEn : st.nameIt}`);
          }
        },
        [
          el(
            'div',
            { className: 'ds-style-card__dots' },
            st.swatch.map((hex) => {
              const d = el('span', { className: 'ds-style-dot' });
              d.style.background = hex;
              return d;
            })
          ),
          el('span', { className: 'ds-style-card__name', text: lang === 'en' ? st.nameEn : st.nameIt })
        ]
      )
    )
  );

  container.append(
    el('div', { className: 'ds-sec' }, [
      el('div', { className: 'ds-sec__head' }, [
        el('strong', { text: room.name }),
        el('span', { className: 'ds-badge', text: `${room.areaSqm.toFixed(1)} m² · ${room.perimeterM} m` })
      ]),
      el('label', { className: 'ds-field' }, [el('span', { className: 'ds-field__label', text: t('roomName') }), nameIn]),
      el('label', { className: 'ds-field' }, [el('span', { className: 'ds-field__label', text: t('roomType') }), catSel])
    ]),
    finishPicker(
      t('floorFinish'),
      'floor',
      room.floorMaterial,
      room.floorColor || null,
      (matId) => store.updateRoom(room.id, { floorMaterial: matId }),
      (hex) => store.updateRoom(room.id, { floorColor: hex })
    ),
    el('div', { className: 'ds-sec' }, [
      el('span', { className: 'ds-field__label', text: t('autoFurnishRoom') }),
      styleBtns
    ])
  );
}

function renderWallInspector(container, wall, level, store) {
  const nm = buildNodeMap(level);
  const lenM = (wallLength(wall, nm) / 1000).toFixed(2);

  const thickPresets = el(
    'div',
    { className: 'ds-chip-row' },
    [120, 180, 260, 320].map((mm) =>
      el('button', {
        type: 'button',
        className: `ds-chip${Math.abs(wall.thicknessMm - mm) < 15 ? ' is-active' : ''}`,
        text: `${mm / 10} cm`,
        onClick: () => store.updateWall(wall.id, { thicknessMm: mm })
      })
    )
  );

  container.append(
    el('div', { className: 'ds-sec' }, [
      el('div', { className: 'ds-sec__head' }, [
        el('strong', { text: `${t('toolWall')} · ${lenM} m` }),
        el('button', {
          type: 'button',
          className: 'ds-btn-danger',
          text: t('deleteBtn'),
          onClick: () => store.deleteWall(wall.id)
        })
      ]),
      el('span', { className: 'ds-field__label', text: t('wallThickness') }),
      thickPresets,
      numField(t('wallHeight'), (wall.heightMm || 2700) / 10, {
        min: 40,
        max: 450,
        step: 10,
        onChange: (cm) => store.updateWall(wall.id, { heightMm: cm * 10 })
      }),
      el('div', { className: 'ds-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'pf-btn pf-btn--ghost',
          text: `+ ${t('toolDoor')}`,
          onClick: () => store.addOpening(wall.id, 'door_hinged', wallLength(wall, nm) / 2)
        }),
        el('button', {
          type: 'button',
          className: 'pf-btn pf-btn--ghost',
          text: `+ ${t('toolWindow')}`,
          onClick: () => store.addOpening(wall.id, 'window_double', wallLength(wall, nm) / 2)
        })
      ])
    ]),
    finishPicker(
      t('wallLeft'),
      'wall',
      wall.materialLeft,
      wall.colorLeft || null,
      (matId) => store.updateWall(wall.id, { materialLeft: matId }),
      (hex) => store.updateWall(wall.id, { colorLeft: hex })
    ),
    finishPicker(
      t('wallRight'),
      'wall',
      wall.materialRight,
      wall.colorRight || null,
      (matId) => store.updateWall(wall.id, { materialRight: matId }),
      (hex) => store.updateWall(wall.id, { colorRight: hex })
    )
  );
}

function renderOpeningInspector(container, wall, op, store, lang) {
  const def = getCatalogItem(op.type);
  const title = def ? (lang === 'en' ? def.nameEn : def.nameIt) : op.type;
  const swings = ['inward_left', 'inward_right', 'outward_left', 'outward_right'];

  container.append(
    el('div', { className: 'ds-sec' }, [
      el('div', { className: 'ds-sec__head' }, [
        el('strong', { text: title }),
        el('button', {
          type: 'button',
          className: 'ds-btn-danger',
          text: t('deleteBtn'),
          onClick: () => store.deleteOpening(wall.id, op.id)
        })
      ]),
      el('div', { className: 'ds-grid-2' }, [
        numField(t('widthCm'), op.widthMm / 10, {
          min: 50,
          max: 340,
          step: 5,
          onChange: (cm) => store.updateOpening(wall.id, op.id, { widthMm: cm * 10 })
        }),
        numField(t('heightCm'), op.heightMm / 10, {
          min: 50,
          max: 260,
          step: 5,
          onChange: (cm) => store.updateOpening(wall.id, op.id, { heightMm: cm * 10 })
        }),
        numField(t('sillCm'), (op.sillHeightMm || 0) / 10, {
          min: 0,
          max: 180,
          step: 5,
          onChange: (cm) => store.updateOpening(wall.id, op.id, { sillHeightMm: cm * 10 })
        })
      ]),
      op.type.startsWith('door')
        ? el('div', { className: 'ds-btn-row' }, [
            el('button', {
              type: 'button',
              className: 'pf-btn pf-btn--ghost',
              text: `${t('doorOpenToggle')}`,
              onClick: () => store.updateOpening(wall.id, op.id, { isOpen: op.isOpen === false })
            }),
            el('button', {
              type: 'button',
              className: 'pf-btn pf-btn--ghost',
              text: `${t('flipSwing')} (${op.swing})`,
              onClick: () => {
                const next = swings[(swings.indexOf(op.swing) + 1) % swings.length];
                store.updateOpening(wall.id, op.id, { swing: next });
              }
            })
          ])
        : null
    ]),
    finishPicker(
      t('frameFinish'),
      'finish',
      op.frameMaterial,
      op.frameColor || null,
      (matId) => store.updateOpening(wall.id, op.id, { frameMaterial: matId }),
      (hex) => store.updateOpening(wall.id, op.id, { frameColor: hex })
    )
  );
}

function petColorPicker(label, presets, currentHex, defaultHex, onPickHex) {
  const lang = getLang();
  const activeHex = currentHex || defaultHex || '#d4a05e';

  const colorInput = el('input', {
    type: 'color',
    className: 'ds-color-input',
    value: activeHex,
    title: t('customColor'),
    'aria-label': `${label} — ${t('customColor')}`
  });
  colorInput.addEventListener('input', () => onPickHex(colorInput.value));

  const header = el('div', { className: 'ds-sec__head' }, [
    el('span', { className: 'ds-field__label', text: label }),
    el('div', { className: 'ds-color-bar' }, [
      colorInput,
      currentHex && currentHex !== defaultHex
        ? el('button', {
            type: 'button',
            className: 'ds-link-btn',
            text: t('resetColor'),
            onClick: () => onPickHex(defaultHex)
          })
        : null
    ])
  ]);

  const grid = el(
    'div',
    { className: 'ds-swatches' },
    presets.map((p) => {
      const btn = el('button', {
        type: 'button',
        className: `ds-swatch${activeHex.toLowerCase() === p.hex.toLowerCase() ? ' is-active' : ''}`,
        title: lang === 'en' ? p.nameEn : p.nameIt,
        'aria-label': lang === 'en' ? p.nameEn : p.nameIt,
        onClick: () => onPickHex(p.hex)
      });
      btn.style.background = p.hex;
      return btn;
    })
  );

  return el('div', { className: 'ds-sec' }, [header, grid]);
}

function renderItemInspector(container, item, store, lang, actions = {}) {
  const def = getCatalogItem(item.catalogId);
  const defaultTitle = def ? (lang === 'en' ? def.nameEn : def.nameIt) : item.catalogId;
  const title = item.customLabel || defaultTitle;
  const isGlbPet = def?.meshType === 'glb_pet';
  const isRoamPet = def?.petBehavior === 'roam';

  const labelInput = el('input', {
    type: 'text',
    className: 'pf-input',
    value: item.customLabel || '',
    placeholder: defaultTitle
  });
  labelInput.addEventListener('change', () => {
    store.updateItem(item.id, { customLabel: labelInput.value.trim() });
  });

  const rotRow = el(
    'div',
    { className: 'ds-chip-row' },
    [-90, -15, 15, 90].map((delta) =>
      el('button', {
        type: 'button',
        className: 'ds-chip',
        text: `${delta > 0 ? '+' : ''}${delta}°`,
        onClick: () =>
          store.updateItem(item.id, { rotationDeg: (((item.rotationDeg || 0) + delta) % 360 + 360) % 360 })
      })
    )
  );

  const scaleChoices = isGlbPet
    ? [
        [lang === 'en' ? 'Mini' : 'Cucciolo', 0.78],
        ['Standard', 1.0],
        [lang === 'en' ? 'Large' : 'Grande', 1.24]
      ]
    : [
        ['S', 0.82],
        ['M', 1.0],
        ['L', 1.15],
        ['XL', 1.3]
      ];

  const scaleRow = def
    ? el(
        'div',
        { className: 'ds-chip-row' },
        scaleChoices.map(([lbl, factor]) =>
          el('button', {
            type: 'button',
            className: 'ds-chip',
            text: `${lbl} (${Math.round(factor * 100)}%)`,
            onClick: () =>
              store.updateItem(item.id, {
                dimensionsMm: {
                  w: Math.round((def.w * factor) / 10) * 10,
                  d: Math.round((def.d * factor) / 10) * 10,
                  h: Math.round((def.h * factor) / 10) * 10
                }
              })
          })
        )
      )
    : null;

  const isLightItem = def?.kind === 'light';
  const isSeating = ['sofa', 'sofa_cozy', 'sofa_corner', 'armchair', 'rocking_chair', 'chaise', 'chair', 'office_chair'].includes(def?.meshType);
  const canCustomImage = item.catalogId === 'artwork_frame' || item.catalogId === 'tv_unit';

  let artInput = null;
  if (canCustomImage) {
    artInput = el('input', { type: 'file', accept: 'image/*', className: 'ds-sr-only' });
    artInput.addEventListener('change', () => {
      const f = artInput.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        store.updateItem(item.id, { customImage: reader.result });
      };
      reader.readAsDataURL(f);
    });
  }

  const roamRow = isRoamPet
    ? el('div', { className: 'ds-sec' }, [
        el('span', { className: 'ds-field__label', text: t('petRoamBehavior') }),
        el(
          'div',
          { className: 'ds-chip-row' },
          [
            ['house', t('roamHouse')],
            ['room', t('roamRoom')],
            ['stay', t('roamStay')]
          ].map(([mode, lbl]) =>
            el('button', {
              type: 'button',
              className: `ds-chip${(item.roamMode || 'house') === mode ? ' is-active' : ''}`,
              text: lbl,
              onClick: () => store.updateItem(item.id, { roamMode: mode })
            })
          )
        )
      ])
    : null;

  const sections = [
    el('div', { className: 'ds-sec' }, [
      el('div', { className: 'ds-sec__head' }, [
        el('strong', { text: title }),
        el('span', { className: 'ds-badge', text: isGlbPet ? 'Blender 3D' : `${item.rotationDeg || 0}°` })
      ]),
      el('label', { className: 'ds-field' }, [
        el('span', { className: 'ds-field__label', text: t('customLabel') }),
        labelInput
      ]),
      el('div', { className: 'ds-btn-row' }, [
        isGlbPet
          ? el('button', {
              type: 'button',
              className: 'pf-btn',
              text: `🐾 ${t('petHappyBtn')}`,
              onClick: () => {
                actions.onPetHappy?.(item.id);
                actions.onToast?.(`${title} ♥`);
              }
            })
          : null,
        el('button', {
          type: 'button',
          className: `pf-btn pf-btn--ghost${item.flipX ? ' is-active' : ''}`,
          text: t('mirrorBtn'),
          onClick: () => store.updateItem(item.id, { flipX: !item.flipX })
        }),
        isLightItem
          ? el('button', {
              type: 'button',
              className: 'pf-btn pf-btn--ghost',
              text: item.lightOn !== false ? t('itemLightOn') : t('itemLightOff'),
              onClick: () => store.updateItem(item.id, { lightOn: item.lightOn === false })
            })
          : null,
        isSeating
          ? el('button', {
              type: 'button',
              className: 'pf-btn pf-btn--ghost',
              text: `🪑 ${t('sitBtn')}`,
              onClick: () => actions.onSitItem?.(item)
            })
          : null,
        canCustomImage
          ? el('button', {
              type: 'button',
              className: 'pf-btn pf-btn--ghost',
              text: `🖼️ ${t('uploadArt')}`,
              onClick: () => artInput.click()
            })
          : null,
        artInput,
        el('button', {
          type: 'button',
          className: 'pf-btn pf-btn--ghost',
          text: t('duplicateBtn'),
          onClick: () => store.duplicateItem(item.id)
        }),
        el('button', {
          type: 'button',
          className: 'pf-btn pf-btn--ghost',
          text: item.locked ? t('unlockBtn') : t('lockBtn'),
          onClick: () => store.updateItem(item.id, { locked: !item.locked })
        }),
        el('button', {
          type: 'button',
          className: 'ds-btn-danger',
          text: t('deleteBtn'),
          onClick: () => store.deleteItem(item.id)
        })
      ])
    ]),
    roamRow,
    el('div', { className: 'ds-sec' }, [
      el('span', { className: 'ds-field__label', text: t('rotation') }),
      rotRow,
      scaleRow ? el('span', { className: 'ds-field__label', text: t('quickScale') }) : null,
      scaleRow,
      el('div', { className: 'ds-grid-2' }, [
        numField(t('widthCm'), item.dimensionsMm.w / 10, {
          min: 15,
          max: 500,
          step: 5,
          onChange: (cm) => store.updateItem(item.id, { dimensionsMm: { w: cm * 10 } })
        }),
        numField(t('depthCm'), item.dimensionsMm.d / 10, {
          min: 5,
          max: 400,
          step: 5,
          onChange: (cm) => store.updateItem(item.id, { dimensionsMm: { d: cm * 10 } })
        }),
        numField(t('heightCm'), item.dimensionsMm.h / 10, {
          min: 2,
          max: 350,
          step: 5,
          onChange: (cm) => store.updateItem(item.id, { dimensionsMm: { h: cm * 10 } })
        }),
        numField(t('elevCm'), (item.zMm || 0) / 10, {
          min: 0,
          max: 300,
          step: 5,
          onChange: (cm) => store.updateItem(item.id, { zMm: cm * 10 })
        })
      ]),
      !isRoamPet
        ? numField(t('priceEur'), item.priceEur ?? 0, {
            min: 0,
            max: 99999,
            step: 10,
            onChange: (val) => store.updateItem(item.id, { priceEur: val })
          })
        : null
    ]),
    ...(isGlbPet
      ? [
          petColorPicker(t('petCoatPrimary'), PET_COAT_PRESETS, item.colors?.primary, def.defaultColors?.primary, (hex) =>
            store.updateItem(item.id, { colors: { primary: hex } })
          ),
          petColorPicker(t('petCoatSecondary'), PET_COAT_PRESETS, item.colors?.secondary, def.defaultColors?.secondary, (hex) =>
            store.updateItem(item.id, { colors: { secondary: hex } })
          ),
          petColorPicker(t('petCoatAccent'), PET_COAT_PRESETS, item.colors?.accent, def.defaultColors?.accent, (hex) =>
            store.updateItem(item.id, { colors: { accent: hex } })
          ),
          petColorPicker(t('petEyesColor'), PET_EYE_PRESETS, item.colors?.eyes, def.defaultColors?.eyes, (hex) =>
            store.updateItem(item.id, { colors: { eyes: hex } })
          )
        ]
      : [
          finishPicker(
            t('primaryFinish'),
            'finish',
            item.materials?.primary || def?.materials?.primary,
            item.colors?.primary || null,
            (matId) => store.updateItem(item.id, { materials: { primary: matId } }),
            (hex) => store.updateItem(item.id, { colors: { primary: hex } })
          ),
          finishPicker(
            t('secondaryFinish'),
            'finish',
            item.materials?.secondary || def?.materials?.secondary,
            item.colors?.secondary || null,
            (matId) => store.updateItem(item.id, { materials: { secondary: matId } }),
            (hex) => store.updateItem(item.id, { colors: { secondary: hex } })
          ),
          finishPicker(
            t('accentFinish'),
            'finish',
            item.materials?.accent || def?.materials?.accent || 'fabric_terracotta',
            item.colors?.accent || null,
            (matId) => store.updateItem(item.id, { materials: { accent: matId } }),
            (hex) => store.updateItem(item.id, { colors: { accent: hex } })
          )
        ])
  ].filter(Boolean);
  container.append(...sections);
}
