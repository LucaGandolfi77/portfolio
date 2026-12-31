/* People Simulator 3D — local SVG icon helper (symbols live in index.html) */

export function iconSvg(id, className = 'ico') {
  const safe = String(id || '').replace(/[^a-z0-9-]/gi, '');
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#i-${safe}"/></svg>`;
}

export function activityIcon(activity, className = 'ico') {
  return iconSvg(activity && activity.icon ? activity.icon : 'act-home', className);
}

export function eventIcon(event, className = 'ico') {
  return iconSvg(event && event.icon ? event.icon : 'ev-none', className);
}

export function cohortIcon(cohort, className = 'ico') {
  return iconSvg(cohort && cohort.icon ? cohort.icon : 'coh-adult', className);
}
