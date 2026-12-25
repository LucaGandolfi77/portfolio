/**
 * Domus Studio — Accessible Modal Dialogs:
 * 1. Projects & Starter Templates Manager
 * 2. Blueprint Tracing & 2-Point Scale Calibrator
 * 3. Ergonomics & Habitability Advisor
 * 4. Budget & Bill of Materials (BOM) Calculator + CSV/Print
 * 5. Vector SVG / 3D PNG / JSON Export
 */

import { analyzeErgonomics } from '../core/ergonomics.js';
import { bomToCSV, computeBOM } from '../core/bom.js';
import { createEmptyProject, migrateProject, uid, validateProject } from '../core/schema.js';
import { TEMPLATES } from '../storage/templates.js';
import { deleteProject, exportProjectJSON, listProjects, loadProject, saveBlob } from '../storage/db.js';
import { downloadFloorplanSVG } from '../export/svg-plan.js';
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

export function createModalHost(dialogEl, store, hooks = {}) {
  function openModal(title, bodyNodes) {
    dialogEl.innerHTML = '';
    const head = el('div', { className: 'ds-modal__head' }, [
      el('h2', { className: 'ds-modal__title', text: title }),
      el('button', {
        type: 'button',
        className: 'pf-icon-btn ds-modal__close',
        text: '✕',
        'aria-label': t('close'),
        onClick: () => dialogEl.close()
      })
    ]);
    const body = el('div', { className: 'ds-modal__body' }, bodyNodes);
    dialogEl.append(head, body);
    if (!dialogEl.open) dialogEl.showModal();
  }

  dialogEl.addEventListener('click', (e) => {
    if (e.target === dialogEl) dialogEl.close();
  });

  async function openProjectsModal() {
    const lang = getLang();
    const saved = await listProjects();
    const currentId = store.getState().project.id;

    const fileInput = el('input', { type: 'file', accept: '.json,application/json', className: 'ds-sr-only' });
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const check = validateProject(parsed);
        if (!check.valid) {
          hooks.toast?.(check.errors[0]);
          return;
        }
        store.loadProject(migrateProject(parsed));
        hooks.onProjectLoaded?.();
        dialogEl.close();
        hooks.toast?.(lang === 'en' ? 'Project imported' : 'Progetto importato');
      } catch {
        hooks.toast?.(lang === 'en' ? 'Invalid JSON file' : 'File JSON non valido');
      }
    });

    const topActions = el('div', { className: 'ds-btn-row' }, [
      el('button', {
        type: 'button',
        className: 'pf-btn',
        text: `+ ${t('newBlank')}`,
        onClick: () => {
          store.loadProject(createEmptyProject(lang === 'en' ? 'New House' : 'Nuova Casa'));
          hooks.onProjectLoaded?.();
          dialogEl.close();
        }
      }),
      el('button', {
        type: 'button',
        className: 'pf-btn pf-btn--ghost',
        text: t('importJson'),
        onClick: () => fileInput.click()
      }),
      el('button', {
        type: 'button',
        className: 'pf-btn pf-btn--ghost',
        text: t('exportJson'),
        onClick: () => exportProjectJSON(store.getState().project)
      }),
      fileInput
    ]);

    const templatesGrid = el(
      'div',
      { className: 'ds-tpl-grid' },
      TEMPLATES.map((tpl) =>
        el(
          'button',
          {
            type: 'button',
            className: 'ds-tpl-card',
            onClick: () => {
              store.loadProject(tpl.build());
              hooks.onProjectLoaded?.();
              dialogEl.close();
              hooks.toast?.(lang === 'en' ? tpl.nameEn : tpl.nameIt);
            }
          },
          [
            el('strong', { text: lang === 'en' ? tpl.nameEn : tpl.nameIt }),
            el('span', { className: 'ds-muted', text: lang === 'en' ? tpl.descEn : tpl.descIt })
          ]
        )
      )
    );

    const savedList = saved.length
      ? el(
          'div',
          { className: 'ds-saved-list' },
          saved.map((p) =>
            el('div', { className: `ds-saved-row${p.id === currentId ? ' is-active' : ''}` }, [
              el('div', { className: 'ds-saved-row__meta' }, [
                el('strong', { text: p.name }),
                el('span', {
                  className: 'ds-muted',
                  text: `${p.totalSqm || 0} m² · ${p.levelsCount || 1} ${lang === 'en' ? 'floor(s)' : 'piano/i'} · ${p.itemsCount || 0} ${lang === 'en' ? 'items' : 'arredi'}`
                })
              ]),
              el('div', { className: 'ds-btn-row' }, [
                el('button', {
                  type: 'button',
                  className: 'pf-btn pf-btn--ghost',
                  text: lang === 'en' ? 'Open' : 'Apri',
                  onClick: async () => {
                    const doc = await loadProject(p.id);
                    if (doc) {
                      store.loadProject(doc);
                      hooks.onProjectLoaded?.();
                      dialogEl.close();
                    }
                  }
                }),
                p.id !== currentId
                  ? el('button', {
                      type: 'button',
                      className: 'ds-btn-danger',
                      text: t('deleteBtn'),
                      onClick: async () => {
                        await deleteProject(p.id);
                        openProjectsModal();
                      }
                    })
                  : null
              ])
            ])
          )
        )
      : el('p', { className: 'ds-muted', text: lang === 'en' ? 'No saved projects yet.' : 'Nessun progetto salvato.' });

    openModal(t('projects'), [
      topActions,
      el('h3', { className: 'ds-modal__sub', text: t('templatesTitle') }),
      templatesGrid,
      el('h3', { className: 'ds-modal__sub', text: t('savedProjectsTitle') }),
      savedList
    ]);
  }

  function openBlueprintModal() {
    const lang = getLang();
    const { level } = store.getState();
    const bp = level.blueprint;

    const imgInput = el('input', { type: 'file', accept: 'image/*', className: 'ds-sr-only' });
    imgInput.addEventListener('change', () => {
      const f = imgInput.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = async () => {
          // Compress to max 1600px JPEG to respect IndexedDB storage gently
          const maxDim = 1600;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const dataUrl = c.toDataURL('image/jpeg', 0.82);
          const assetId = uid('bp');
          await saveBlob(assetId, dataUrl);
          hooks.onBlueprintImage?.(assetId, dataUrl);
          store.setBlueprint({
            assetId,
            opacity: 0.48,
            mmPerPx: Math.round(12000 / Math.max(400, c.width)),
            offsetMm: [0, 0],
            rotationDeg: 0
          });
          openBlueprintModal();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    });

    const nodes = [
      el('p', {
        className: 'ds-muted',
        text:
          lang === 'en'
            ? 'Import a photo or scan of an existing floorplan, calibrate a known wall length, and trace walls accurately over it.'
            : 'Carica una foto o scansione di una piantina catastale, calibra la scala su un muro di misura nota e ricalca le pareti in scala reale.'
      }),
      el('div', { className: 'ds-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'pf-btn',
          text: t('blueprintUpload'),
          onClick: () => imgInput.click()
        }),
        imgInput
      ])
    ];

    if (bp) {
      const opSlider = el('input', {
        type: 'range',
        className: 'ds-range',
        min: '0.1',
        max: '0.9',
        step: '0.05',
        value: String(bp.opacity ?? 0.45)
      });
      opSlider.addEventListener('input', () => {
        store.setBlueprint({ ...bp, opacity: Number(opSlider.value) });
      });

      nodes.push(
        el('label', { className: 'ds-field' }, [
          el('span', { className: 'ds-field__label', text: t('blueprintOpacity') }),
          opSlider
        ]),
        el('div', { className: 'ds-btn-row' }, [
          el('button', {
            type: 'button',
            className: 'pf-btn',
            text: t('blueprintCalibrate'),
            onClick: () => {
              store.setUI({ tool: 'calibrate', viewMode: store.getState().ui.viewMode === '3d' ? '2d' : store.getState().ui.viewMode });
              dialogEl.close();
              hooks.toast?.(t('calibrateHint'));
            }
          }),
          el('button', {
            type: 'button',
            className: 'ds-btn-danger',
            text: t('blueprintRemove'),
            onClick: () => {
              store.setBlueprint(null);
              openBlueprintModal();
            }
          })
        ])
      );
    }

    openModal(t('blueprint'), nodes);
  }

  function openCalibrateConfirmModal(measuredMm) {
    const lang = getLang();
    const { level } = store.getState();
    const bp = level.blueprint;
    if (!bp) return;

    const metersInput = el('input', {
      type: 'number',
      className: 'pf-input',
      step: '0.05',
      min: '0.2',
      max: '100',
      value: (measuredMm / 1000).toFixed(2)
    });

    openModal(t('blueprintCalibrate'), [
      el('p', {
        className: 'ds-muted',
        text:
          lang === 'en'
            ? 'Enter the real-world length in meters of the segment you just traced:'
            : 'Inserisci la lunghezza reale in metri del segmento appena tracciato:'
      }),
      metersInput,
      el('button', {
        type: 'button',
        className: 'pf-btn',
        text: lang === 'en' ? 'Apply scale' : 'Applica scala',
        onClick: () => {
          const realM = Number(metersInput.value);
          if (realM > 0.1 && measuredMm > 10) {
            const factor = (realM * 1000) / measuredMm;
            store.setBlueprint({ ...bp, mmPerPx: Number((bp.mmPerPx * factor).toFixed(3)) });
            dialogEl.close();
            hooks.toast?.(lang === 'en' ? 'Blueprint calibrated' : 'Piantina calibrata in scala');
          }
        }
      })
    ]);
  }

  function openErgonomicsModal() {
    const lang = getLang();
    const { level } = store.getState();
    const report = analyzeErgonomics(level);

    const scoreClass = report.score >= 85 ? 'is-ok' : report.score >= 60 ? 'is-warn' : 'is-bad';
    const scoreCard = el('div', { className: `ds-score-card ${scoreClass}` }, [
      el('div', { className: 'ds-score-num', text: `${report.score}/100` }),
      el('div', {}, [
        el('strong', { text: t('habitabilityScore') }),
        el('p', {
          className: 'ds-muted',
          text:
            report.issues.length === 0
              ? t('noIssues')
              : lang === 'en'
                ? `${report.summary.errors} ${report.summary.errors === 1 ? 'error' : 'errors'} · ${report.summary.warnings} ${report.summary.warnings === 1 ? 'warning' : 'warnings'}`
                : `${report.summary.errors} ${report.summary.errors === 1 ? 'errore' : 'errori'} · ${report.summary.warnings} ${report.summary.warnings === 1 ? 'avviso' : 'avvisi'}`
        })
      ])
    ]);

    const issuesList = report.issues.length
      ? el(
          'div',
          { className: 'ds-issue-list' },
          report.issues.map((iss) =>
            el(
              'button',
              {
                type: 'button',
                className: `ds-issue-row is-${iss.severity}`,
                onClick: () => {
                  if (iss.posMm && hooks.onFocusPoint) hooks.onFocusPoint(iss.posMm.x, iss.posMm.y);
                  if (iss.itemId) store.setUI({ selection: { type: 'item', id: iss.itemId } });
                  else if (iss.roomId) store.setUI({ selection: { type: 'room', id: iss.roomId } });
                  dialogEl.close();
                }
              },
              [
                el('strong', { text: lang === 'en' ? iss.titleEn : iss.titleIt }),
                el('span', { className: 'ds-muted', text: lang === 'en' ? iss.detailEn : iss.detailIt })
              ]
            )
          )
        )
      : null;

    const lightTable = report.roomLightMetrics.length
      ? el('table', { className: 'ds-table' }, [
          el('thead', {}, el('tr', {}, [
            el('th', { text: lang === 'en' ? 'Room' : 'Stanza' }),
            el('th', { text: 'm²' }),
            el('th', { text: lang === 'en' ? 'Glass m²' : 'Finestre m²' }),
            el('th', { text: lang === 'en' ? 'Ratio' : 'Rapporto' })
          ])),
          el(
            'tbody',
            {},
            report.roomLightMetrics.map((m) =>
              el('tr', {}, [
                el('td', { text: m.roomName }),
                el('td', { text: m.areaSqm.toFixed(1) }),
                el('td', { text: m.glazedSqm.toFixed(2) }),
                el('td', {
                  className: m.ok ? 'ds-txt-ok' : 'ds-txt-warn',
                  text: m.ratio > 0 ? `1/${(1 / m.ratio).toFixed(1)} ${m.ok ? '✓' : '⚠'}` : '0 ⚠'
                })
              ])
            )
          )
        ])
      : null;

    openModal(t('ergonomics'), [
      scoreCard,
      issuesList,
      lightTable ? el('h3', { className: 'ds-modal__sub', text: t('daylightTable') }) : null,
      lightTable
    ]);
  }

  function openBOMModal(wastePct = 10) {
    const lang = getLang();
    const { project } = store.getState();
    const bom = computeBOM(project, { wastePct });

    const budgetInput = el('input', {
      type: 'number',
      className: 'pf-input ds-num-input',
      step: '500',
      min: '0',
      value: String(project.meta.budgetTargetEur || 15000)
    });
    budgetInput.addEventListener('change', () => {
      store.updateProjectMeta({ budgetTargetEur: Math.max(0, Number(budgetInput.value) || 0) });
      openBOMModal(wastePct);
    });

    const wasteInput = el('input', {
      type: 'number',
      className: 'pf-input ds-num-input',
      min: '0',
      max: '30',
      step: '5',
      value: String(wastePct)
    });
    wasteInput.addEventListener('change', () => {
      openBOMModal(Math.max(0, Math.min(30, Number(wasteInput.value) || 10)));
    });

    const ratioPct = Math.min(100, Math.round((bom.totals.budgetRatio || 0) * 100));
    const overBudget = bom.totals.budgetTargetEur > 0 && bom.totals.grandTotalEur > bom.totals.budgetTargetEur;

    const progressFill = el('div', { className: `ds-budget-fill${overBudget ? ' is-over' : ''}` });
    progressFill.style.width = `${ratioPct}%`;

    const summaryGrid = el('div', { className: 'ds-kpi-grid ds-kpi-grid--4' }, [
      el('div', { className: 'ds-kpi' }, [
        el('span', { className: 'ds-kpi__val', text: `${bom.totals.floorNetSqm} m²` }),
        el('span', { className: 'ds-kpi__lbl', text: `${t('floorNet')} (${bom.totals.floorOrderSqm} m²)` })
      ]),
      el('div', { className: 'ds-kpi' }, [
        el('span', { className: 'ds-kpi__val', text: `${bom.totals.wallPaintSqm} m²` }),
        el('span', { className: 'ds-kpi__lbl', text: `${t('wallsPaintable')} · ~${bom.totals.paintLitersEst} L` })
      ]),
      el('div', { className: 'ds-kpi' }, [
        el('span', { className: 'ds-kpi__val', text: `${bom.totals.baseboardM} m` }),
        el('span', { className: 'ds-kpi__lbl', text: t('baseboardM') })
      ]),
      el('div', { className: 'ds-kpi' }, [
        el('span', { className: 'ds-kpi__val', text: `€${bom.totals.grandTotalEur.toLocaleString('it-IT')}` }),
        el('span', { className: 'ds-kpi__lbl', text: t('budgetEst') })
      ])
    ]);

    const itemTable = el('table', { className: 'ds-table' }, [
      el('thead', {}, el('tr', {}, [
        el('th', { text: lang === 'en' ? 'Item' : 'Voce' }),
        el('th', { text: 'Qty' }),
        el('th', { text: '€' })
      ])),
      el(
        'tbody',
        {},
        bom.items.map((it) =>
          el('tr', {}, [
            el('td', { text: lang === 'en' ? it.nameEn : it.nameIt }),
            el('td', { text: String(it.qty) }),
            el('td', { text: `€${it.subtotalEur.toLocaleString('it-IT')}` })
          ])
        )
      )
    ]);

    openModal(t('bom'), [
      summaryGrid,
      el('div', { className: 'ds-budget-box' }, [
        el('div', { className: 'ds-grid-2' }, [
          el('label', { className: 'ds-field' }, [
            el('span', { className: 'ds-field__label', text: 'Budget Target (€)' }),
            budgetInput
          ]),
          el('label', { className: 'ds-field' }, [
            el('span', { className: 'ds-field__label', text: t('wastePct') }),
            wasteInput
          ])
        ]),
        el('div', { className: 'ds-budget-bar' }, progressFill)
      ]),
      el('div', { className: 'ds-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'pf-btn',
          text: t('downloadCsv'),
          onClick: () => {
            const csv = bomToCSV(bom, lang);
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${(project.meta.name || 'preventivo').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
        }),
        el('button', {
          type: 'button',
          className: 'pf-btn pf-btn--ghost',
          text: t('printPdf'),
          onClick: () => window.print()
        })
      ]),
      itemTable
    ]);
  }

  function openExportModal() {
    const { project, ui } = store.getState();
    openModal(t('exportBtn'), [
      el('div', { className: 'ds-export-grid' }, [
        el('button', {
          type: 'button',
          className: 'ds-tpl-card',
          onClick: () => {
            hooks.onHousePostcard?.();
            dialogEl.close();
          }
        }, [el('strong', { text: `✨ ${t('postcardBtn')}` }), el('span', { className: 'ds-muted', text: 'Render 3D + Pianta 2D + Scheda ambienti' })]),
        el('button', {
          type: 'button',
          className: 'ds-tpl-card',
          onClick: () => {
            hooks.onExportOBJ?.();
            dialogEl.close();
          }
        }, [el('strong', { text: `📦 ${t('objBtn')}` }), el('span', { className: 'ds-muted', text: 'Esporta tutta la casa per Blender / 3D' })]),
        el('button', {
          type: 'button',
          className: 'ds-tpl-card',
          onClick: () => {
            downloadFloorplanSVG(project, ui.levelIndex, 100);
            hooks.toast?.(t('downloadSvg100'));
          }
        }, [el('strong', { text: t('downloadSvg100') }), el('span', { className: 'ds-muted', text: 'Vettoriale quotato stampabile' })]),
        el('button', {
          type: 'button',
          className: 'ds-tpl-card',
          onClick: () => {
            downloadFloorplanSVG(project, ui.levelIndex, 50);
            hooks.toast?.(t('downloadSvg50'));
          }
        }, [el('strong', { text: t('downloadSvg50') }), el('span', { className: 'ds-muted', text: 'Dettaglio architettonico 1:50' })]),
        el('button', {
          type: 'button',
          className: 'ds-tpl-card',
          onClick: () => {
            hooks.onSnapshot3D?.();
            dialogEl.close();
          }
        }, [el('strong', { text: t('downloadPng') }), el('span', { className: 'ds-muted', text: 'Immagine HD della vista 3D attiva' })]),
        el('button', {
          type: 'button',
          className: 'ds-tpl-card',
          onClick: () => {
            exportProjectJSON(project);
            hooks.toast?.(t('exportJson'));
          }
        }, [el('strong', { text: t('exportJson') }), el('span', { className: 'ds-muted', text: 'File portabile .casa.json' })])
      ])
    ]);
  }

  function openCompareModal(beforeDataUrl, afterDataUrl) {
    if (!beforeDataUrl) {
      openModal(t('compareBtn'), [
        el('p', {
          className: 'ds-muted',
          text: 'Salva prima uno scatto "Prima", modifica stanze o arredi e riapri per confrontare Prima / Dopo con lo slider!'
        }),
        el('button', {
          type: 'button',
          className: 'pf-btn',
          text: 'Salva scatto "Prima"',
          onClick: () => {
            hooks.onCaptureBefore?.();
            dialogEl.close();
          }
        })
      ]);
      return;
    }

    const wrap = el('div', { style: 'position:relative;width:100%;aspect-ratio:16/10;overflow:hidden;border-radius:12px;border:1px solid var(--pf-line-strong);background:#17120e' });
    const imgAfter = el('img', { src: afterDataUrl, alt: 'Dopo', style: 'width:100%;height:100%;object-fit:cover;display:block' });
    const beforeClip = el('div', { style: 'position:absolute;inset:0;width:50%;overflow:hidden;border-right:2px solid var(--pf-accent)' });
    const imgBefore = el('img', { src: beforeDataUrl, alt: 'Prima', style: 'width:100%;height:100%;object-fit:cover;display:block;max-width:none' });
    beforeClip.appendChild(imgBefore);
    wrap.append(imgAfter, beforeClip);

    const slider = el('input', { type: 'range', className: 'ds-range', min: '0', max: '100', value: '50' });
    slider.addEventListener('input', () => {
      beforeClip.style.width = `${slider.value}%`;
    });

    openModal(t('compareBtn'), [
      wrap,
      slider,
      el('div', { className: 'ds-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'pf-btn pf-btn--ghost',
          text: 'Aggiorna scatto "Prima"',
          onClick: () => {
            hooks.onCaptureBefore?.();
            dialogEl.close();
          }
        })
      ])
    ]);
  }

  return {
    openProjectsModal,
    openBlueprintModal,
    openCalibrateConfirmModal,
    openErgonomicsModal,
    openBOMModal,
    openExportModal,
    openCompareModal
  };
}
