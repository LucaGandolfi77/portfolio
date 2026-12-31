// Interface marks drawn by hand as short strokes.
const P = {
  talk: '<path d="M4 5.5c5-1.5 11-1.5 16 0v10c-3 .9-6 1.2-9 1L6.5 20v-4c-.9-.1-1.7-.3-2.5-.5zM8.5 9.5h7M8.5 12.5h4.5"/>', hand: '<path d="M7 13V7.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V11V6.5a1.5 1.5 0 0 1 3 0V13c0 4-2 7-5 7s-4-1.5-6-5c-.6-1.200 1-2.400 2-1z"/>',
  pencil: '<path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3"/>', wheel: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/>', door: '<path d="M6 21V6c0-2 3-3.5 6-3.5S18 4 18 6v15M4 21h16M14.5 12.5v1.5"/>',
  board: '<path d="M4 5h16v10H4zM7 15l-2 6M17 15l2 6M8 9h8M8 12h5"/>', moon: '<path d="M19 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9 10z"/>', seat: '<path d="M7 3v18M7 12h10v9M7 5h2v7"/>',
  bag: '<path d="M6 9h12l1.5 11h-15zM9 9c0-6 6-6 6 0"/>', book: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6"/>', menu: '<path d="M4 7c3-1.5 5 1.5 8 0s5-1.5 8 0M4 12c3-1.5 5 1.5 8 0s5-1.5 8 0M4 17c3-1.5 5 1.5 8 0s5-1.5 8 0"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M4.5 12.5l5 5L20 6.5"/>', rotate: '<path d="M19 12a7 7 0 1 1-2.200-5.100M17 3v4.5h-4.5"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/>', store: '<path d="M4 9h16v11H4zM12 3v10M8.5 9.5L12 13l3.5-3.5"/>',
  camera: '<path d="M3.500 8h4l1.500-2.500h6L16.500 8h4v11h-17zM17.800 10.700h.1"/><circle cx="12" cy="13.300" r="3.500"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2 2M16.700 16.700l2 2M5.300 18.700l2-2M16.700 7.300l2-2"/>', person: '<circle cx="12" cy="7" r="3.500"/><path d="M5 21c.5-6 3-8.500 7-8.500s6.500 2.500 7 8.500"/>', gift: '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-5 0-6-4-3.500-4S12 7 12 7c0 0 1-4 3.500-4S17 7 12 7"/>',
  spark: '<path d="M12 3c.6 5 3 8 8 9-5 1-7.400 4-8 9-.6-5-3-8-8-9 5-1 7.400-4 8-9z"/>', boat: '<path d="M3 15h18c-1 4-4 5-9 5s-8-1-9-5zM12 15V3c4 2 6 5 6.500 9H12"/>',
  bottle: '<path d="M10 3h4v5c3 1.5 3.5 4 3.5 6.5V20h-11v-5.5C6.5 12 7 9.5 10 8zM6.5 14h11"/>', arrow: '<path d="M12 20V4M6 10l6-6 6 6"/>', knot: '<path d="M2 12c5 0 6-5 10-5s5 4 2 6-7 1-6-2 6-4 9-1 3 2 5 2"/>'
};
export const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
