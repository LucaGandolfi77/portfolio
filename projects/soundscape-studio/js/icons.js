/* Soundscape Studio 3D — local SVG icon helper (symbols live in index.html) */

export function iconSvg(id, className = 'ico') {
  const safe = String(id || '').replace(/[^a-z0-9-]/gi, '');
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#i-${safe}"/></svg>`;
}
