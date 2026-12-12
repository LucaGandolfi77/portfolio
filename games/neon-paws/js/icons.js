/* One small, consistent icon set for the interface (inline SVG, drawn with the current text colour; no emoji, so every
   device shows the same soft, rounded pictures). Each icon is a 24x24 drawing. */
const S = (body, fill = 'none') => `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="${fill}" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
const dots = (pts, r = 1.4) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`).join('');
const PAW = S('<path d="M12 12.5c-3 0-5.5 2.4-5.5 4.6 0 1.6 1.4 2.4 2.8 2.4 1 0 1.6-.5 2.7-.5s1.700.5 2.700.5c1.400 0 2.800-.8 2.800-2.400 0-2.200-2.500-4.600-5.500-4.600z" fill="currentColor" fill-opacity=".25"/>' + dots([[5.5, 10.5], [9.2, 6.2], [14.8, 6.2], [18.5, 10.5]], 2));
export const ICONS_SVG = {
  paw: PAW, scratch: PAW, knock: PAW,
  jump: S('<path d="M4.500 18c1.500-8 7-11 13.500-10"/><path d="M14 4.500l4.500 3.500-3.200 4.300"/>'),
  book: S('<path d="M3.500 5.500c3-1 6-.8 8.500 1.200 2.500-2 5.500-2.200 8.500-1.200v13c-3-1-6-.8-8.500 1.200-2.500-2-5.500-2.200-8.500-1.200z" fill="currentColor" fill-opacity=".2"/><path d="M12 6.700v13"/>'),
  pause: S('<rect x="6" y="5" width="4" height="14" rx="1.600" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.600" fill="currentColor"/>'),
  cat: S('<path d="M5 9.500L4.200 3.500l4.600 2.700a8.500 6.500 0 016.400 0l4.600-2.700-.8 6a7.500 6.500 0 01-.600 8.500H5.600A7.500 6.500 0 015 9.500z" fill="currentColor" fill-opacity=".2"/>' + dots([[9, 12], [15, 12]], 1.500) + '<path d="M10.800 15h2.400l-1.200 1.300z" fill="currentColor"/>'),
  bulb: S('<path d="M12 3.500a5.500 5.500 0 00-3.200 10c.6.500 1 1.200 1 2h4.400c0-.8.400-1.500 1-2A5.500 5.500 0 0012 3.500z" fill="currentColor" fill-opacity=".25"/><path d="M10 19h4M10.800 21h2.400"/>'),
  talk: S('<path d="M4 5.500h16v10.500h-8l-4.500 3.500V16H4z" fill="currentColor" fill-opacity=".2"/>' + dots([[8.500, 10.800], [12, 10.800], [15.500, 10.800]], 1.200)),
  pick: S('<path d="M12 19.500s-7-4.300-7-9.600a4 4 0 017-2.400 4 4 0 017 2.400c0 5.300-7 9.600-7 9.600z" fill="currentColor" fill-opacity=".25"/>'),
  nap: S('<path d="M17.500 14.500a7 7 0 11-8-9.200 6 6 0 008 9.200z" fill="currentColor" fill-opacity=".2"/><path d="M15 3.500h4l-4 4h4"/>'),
  door: S('<path d="M6 20.500V4.500h9l3 1.800v14.200M4 20.500h16" fill="none"/><path d="M6 4.500h9l3 1.800v14.200H6z" fill="currentColor" fill-opacity=".18" stroke="none"/>' + dots([[14.200, 13]], 1.200)),
  memory: S('<path d="M12 3l2.300 6.200L21 12l-6.700 2.800L12 21l-2.300-6.200L3 12l6.700-2.800z" fill="currentColor" fill-opacity=".25"/>'),
  wake: S('<path d="M12 3.500a5.500 5.500 0 00-3.200 10c.6.500 1 1.200 1 2h4.400c0-.8.400-1.500 1-2A5.500 5.500 0 0012 3.500z" fill="currentColor" fill-opacity=".25"/><path d="M10 19h4M10.800 21h2.400"/>'),
  use: S('<path d="M14.500 3.500a4.500 4.500 0 00-4.200 6.200L3.800 16.200 7.800 20.200l6.500-6.500a4.500 4.500 0 006.200-4.200l-3 3-3-1-1-3z" fill="currentColor" fill-opacity=".2"/>'),
  paint: S('<path d="M12 3.500c5 0 8.500 3.200 8.500 7 0 2.500-2 3.500-4 3.500-1.600 0-2.500.8-2.500 2 0 1.800-1.200 3.500-3 3.500-4.500 0-7.500-3.500-7.500-8 0-4.200 3.500-8 8.500-8z" fill="currentColor" fill-opacity=".15"/>' + dots([[8, 9.500], [12, 7.500], [16, 9.500], [7.500, 13.500]], 1.300)),
  shop: S('<path d="M5 8.500h14L18 20H6z" fill="currentColor" fill-opacity=".2"/><path d="M9 8.500a3 3 0 016 0"/>'),
  breaker: S('<path d="M13 2.500L5.500 13.500h6l-1 8 8-11.500h-6z" fill="currentColor" fill-opacity=".3"/>'),
  hatch: S('<path d="M12 3c4 2 6 6 5 11l-3 2.500h-4L7 14c-1-5 1-9 5-11z" fill="currentColor" fill-opacity=".2"/><circle cx="12" cy="9.500" r="1.800"/><path d="M9.500 19.500c.5 1 1 1.500 2.500 2.500 1.500-1 2-1.500 2.500-2.500"/>'),
};
ICONS_SVG.valve = ICONS_SVG.use;
ICONS_SVG.purr = S('<path d="M12 17.500s-6-3.700-6-8.200a3.500 3.500 0 016-2.100 3.500 3.500 0 016 2.100c0 4.500-6 8.200-6 8.200z" fill="currentColor" fill-opacity=".28"/><path d="M3.500 20.500c1.500-1 2.500 1 4 0s2.500 1 4 0 2.500 1 4 0 2.500 1 4 0 " opacity=".6"/>');
Object.assign(ICONS_SVG, {
  water: S('<path d="M12 3.500c3.500 4.200 5.500 7 5.500 10a5.500 5.500 0 01-11 0c0-3 2-5.800 5.500-10z" fill="currentColor" fill-opacity=".25"/><path d="M9.300 14.500a2.800 2.800 0 002.200 2.600"/>'),
  lamp: S('<path d="M9 4.500h6M10 4.500v2.200M14 4.500v2.200"/><ellipse cx="12" cy="12" rx="5.500" ry="5.300" fill="currentColor" fill-opacity=".22"/><path d="M12 6.700v10.600M10.200 17.500h3.600"/>'),
  yarn: S('<circle cx="12" cy="12" r="7.500" fill="currentColor" fill-opacity=".2"/><path d="M5.500 9c4 1.500 9 1.500 13 0M5 13c4.500 2 9.500 2 14 0M8.500 5.500c-1 4 0 9.500 3 13M14.500 5c2 4 1.500 9.500-1 14"/><path d="M19 16.500c1.200 1.600 1.600 3 1.500 4"/>'),
  milk: S('<path d="M8 3.500h8l-1 3.500c1.500 1 2 2.500 2 4.500v7a1.500 1.500 0 01-1.500 1.500h-6A1.500 1.500 0 017 18.500v-7c0-2 .5-3.500 2-4.500z" fill="currentColor" fill-opacity=".2"/><path d="M7.500 12h9"/>'),
  blanket: S('<path d="M4 8c3 2 5 2 8 0s5-2 8 0v9c-3-2-5-2-8 0s-5 2-8 0z" fill="currentColor" fill-opacity=".22"/><path d="M8.500 9.800v8M15.500 7.200v8"/>'),
  log: S('<ellipse cx="12" cy="12" rx="8" ry="5.500" fill="currentColor" fill-opacity=".2"/><ellipse cx="12" cy="12" rx="4.200" ry="2.600"/><path d="M10 12h4"/>'),
  camera: S('<path d="M4 8.500h3l1.500-2.500h7L17 8.500h3v10H4z"/><circle cx="12" cy="13.200" r="3.400"/>'),
  home: S('<path d="M3.500 11.500L12 4l8.500 7.500"/><path d="M6 10v9.500h12V10"/><path d="M10 19.500v-5h4v5"/>'),
  game: S('<rect x="3" y="7.500" width="18" height="10" rx="5"/><path d="M8 10.500v4M6 12.500h4"/><circle cx="15.500" cy="11.500" r=".9" fill="currentColor"/><circle cx="17.500" cy="13.500" r=".9" fill="currentColor"/>'),
  dream: S('<path d="M17.500 14.500a7 7 0 11-8-9.200 6 6 0 008 9.200z" fill="currentColor" fill-opacity=".2"/><path d="M15 3.500h4l-4 4h4"/>'),
});
export const icon = (name) => ICONS_SVG[name] || ICONS_SVG.paw;
