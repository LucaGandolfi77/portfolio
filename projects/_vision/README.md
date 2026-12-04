# _vision — shared camera/vision kit

`projects/_vision` is the shared layer for MIRA and future camera apps. It is
not a catalogued project: the leading underscore keeps it out of the portfolio
index.

## `hands/`

| File | Origin | What it does |
|---|---|---|
| `hands.js` | MIRA 0.2 | Hand geometry, pinch, 21-landmark mapping and the Air Draw stroke store |
| `nail-design.js` | Nail Art AR | Nail presets and design state |
| `nail-geometry.js` | Nail Art AR | Cover mapping, smoothing and back-of-hand detection |
| `nail-renderer.js` | Nail Art AR | Canvas nail renderer |
| `puppet-config.js` | Virtual Puppeteer | 12 characters, props, scenes, particles and gestures |
| `puppet-rig.js` | Virtual Puppeteer | Hand metrics, gesture detection and spring-damped rig |
| `puppet-render.js` | Virtual Puppeteer | Canvas puppet renderer |

The modules are deliberately plain ES modules with no app shell dependency.
MIRA imports them from `projects/_vision/hands/`; the original Nails and
Virtual Puppeteer apps keep their own copies until they are archived.
