/*
 * Fruit Eater — original 2D fruit emoji sprites.
 * Ten flat vector fruits, rendered as SVG data URLs and pre-baked to small
 * canvases at runtime. The game draws them with exactly 10% transparency
 * (alpha 0.90, never lower): see emoji2d.js and TWO_D_ALPHA below.
 */

export const TWO_D_TRANSPARENCY = 0.1;
export const TWO_D_ALPHA = 1 - TWO_D_TRANSPARENCY; // 0.90 — never draw 2D fruit below this

export const FRUIT_TYPES = [
  { name: 'apple', label: 'Apple' },
  { name: 'banana', label: 'Banana' },
  { name: 'grapes', label: 'Grapes' },
  { name: 'orange', label: 'Orange' },
  { name: 'strawberry', label: 'Strawberry' },
  { name: 'cherry', label: 'Cherries' },
  { name: 'peach', label: 'Peach' },
  { name: 'pineapple', label: 'Pineapple' },
  { name: 'kiwi', label: 'Kiwi' },
  { name: 'watermelon', label: 'Watermelon' }
];

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">';
const CLOSE = '</svg>';

export const FRUIT_SVGS = {
  apple: `${OPEN}
    <path d="M48 27c-8-6-23-8-30 4-7 12-6 34 5 47 6 7 13 9 18 9 3 0 5-2 7-2s4 2 7 2c5 0 12-2 18-9 11-13 12-35 5-47-7-12-22-10-30-4Z" fill="#ff4d5e" stroke="#9d1b32" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M46 26c1-7 1-11-2-16" fill="none" stroke="#7a4a25" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M49 25c2-9 9-14 19-14-1 10-7 15-19 14Z" fill="#57cc63" stroke="#237d39" stroke-width="2.6" stroke-linejoin="round"/>
    <ellipse cx="33" cy="47" rx="7" ry="12" fill="#ff9aa4" transform="rotate(18 33 47)"/>
    <path d="M66 40c3 4 4 9 3 14" fill="none" stroke="#ffbfc6" stroke-width="3.4" stroke-linecap="round" opacity=".7"/>
  ${CLOSE}`,

  banana: `${OPEN}
    <path d="M15 31c6 25 24 43 51 45 8 1 16-2 17-9 1-7-5-11-13-10-21 3-35-10-41-30-2-6-15-4-14 4Z" fill="#ffd84d" stroke="#9b6712" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M24 36c6 17 19 29 38 32" fill="none" stroke="#fff3a1" stroke-width="5" stroke-linecap="round" opacity=".85"/>
    <path d="M16 27c1-4 6-6 11-4" fill="none" stroke="#7b4a16" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="80" cy="66" r="3.4" fill="#7b4a16"/>
  ${CLOSE}`,

  grapes: `${OPEN}
    <path d="M48 24c0-7 3-12 8-15" fill="none" stroke="#7a4a25" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M52 22c5-8 15-10 22-6-4 8-12 11-22 6Z" fill="#57cc63" stroke="#237d39" stroke-width="2.6" stroke-linejoin="round"/>
    <g fill="#8b5cf6" stroke="#4d2cab" stroke-width="2.8">
      <circle cx="37" cy="31" r="11"/><circle cx="59" cy="31" r="11"/>
      <circle cx="26" cy="48" r="11"/><circle cx="48" cy="48" r="11"/><circle cx="70" cy="48" r="11"/>
      <circle cx="36" cy="65" r="11"/><circle cx="60" cy="65" r="11"/>
      <circle cx="48" cy="80" r="11"/>
    </g>
    <g fill="#d8c9ff" opacity=".85">
      <circle cx="33" cy="27" r="3"/><circle cx="55" cy="27" r="3"/><circle cx="22" cy="44" r="3"/>
      <circle cx="44" cy="44" r="3"/><circle cx="66" cy="44" r="3"/><circle cx="32" cy="61" r="3"/>
      <circle cx="56" cy="61" r="3"/><circle cx="44" cy="76" r="3"/>
    </g>
  ${CLOSE}`,

  orange: `${OPEN}
    <circle cx="48" cy="53" r="29" fill="#ff9f1c" stroke="#a85700" stroke-width="3.2"/>
    <path d="M48 25c2-8 8-13 18-13-1 9-6 14-18 13Z" fill="#57cc63" stroke="#237d39" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M47 25c0-5-1-9-4-12" fill="none" stroke="#7a4a25" stroke-width="4.2" stroke-linecap="round"/>
    <ellipse cx="34" cy="42" rx="8" ry="11" fill="#ffd18a" transform="rotate(24 34 42)" opacity=".9"/>
    <g fill="#d97706" opacity=".55">
      <circle cx="63" cy="46" r="2"/><circle cx="69" cy="57" r="2"/><circle cx="60" cy="68" r="2"/>
      <circle cx="48" cy="73" r="2"/><circle cx="38" cy="66" r="2"/><circle cx="33" cy="55" r="2"/>
    </g>
  ${CLOSE}`,

  strawberry: `${OPEN}
    <path d="M48 88C37 86 16 72 14 52c-2-14 8-24 21-22 5 1 10 4 13 9 3-5 8-8 13-9 13-2 23 8 21 22-2 20-23 34-34 36Z" fill="#ff3b5c" stroke="#981135" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M48 31c-4-8-13-12-22-11 4 7 11 12 22 11Zm0 0c4-8 13-12 22-11-4 7-11 12-22 11Z" fill="#57cc63" stroke="#237d39" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M46 30c0-5 1-9 4-13" fill="none" stroke="#2c7d3c" stroke-width="4.2" stroke-linecap="round"/>
    <g fill="#ffe38a">
      <ellipse cx="32" cy="50" rx="2.2" ry="3.4"/><ellipse cx="46" cy="45" rx="2.2" ry="3.4"/><ellipse cx="61" cy="49" rx="2.2" ry="3.4"/>
      <ellipse cx="24" cy="64" rx="2.2" ry="3.4"/><ellipse cx="40" cy="61" rx="2.2" ry="3.4"/><ellipse cx="56" cy="62" rx="2.2" ry="3.4"/><ellipse cx="69" cy="63" rx="2.2" ry="3.4"/>
      <ellipse cx="34" cy="76" rx="2.2" ry="3.4"/><ellipse cx="50" cy="76" rx="2.2" ry="3.4"/><ellipse cx="61" cy="74" rx="2.2" ry="3.4"/>
    </g>
    <ellipse cx="27" cy="42" rx="4" ry="7" fill="#ff98aa" transform="rotate(22 27 42)" opacity=".8"/>
  ${CLOSE}`,

  cherry: `${OPEN}
    <path d="M34 59C37 41 46 27 57 18" fill="none" stroke="#3e8e41" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M63 60C62 43 59 29 57 18" fill="none" stroke="#3e8e41" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M57 19c8-8 19-9 26-3-7 7-16 9-26 3Z" fill="#57cc63" stroke="#237d39" stroke-width="2.6" stroke-linejoin="round"/>
    <circle cx="31" cy="66" r="17" fill="#ff3b5c" stroke="#981135" stroke-width="3.2"/>
    <circle cx="66" cy="68" r="17" fill="#ff4d5e" stroke="#981135" stroke-width="3.2"/>
    <ellipse cx="25" cy="59" rx="4.5" ry="7" fill="#ff9aa4" transform="rotate(25 25 59)"/>
    <ellipse cx="60" cy="61" rx="4.5" ry="7" fill="#ff9aa4" transform="rotate(25 60 61)"/>
  ${CLOSE}`,

  peach: `${OPEN}
    <defs><linearGradient id="peachBody" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#ffc09f"/><stop offset="0.55" stop-color="#ff977e"/><stop offset="1" stop-color="#ff6f75"/></linearGradient></defs>
    <path d="M48 29c-7-7-21-8-29 0-10 10-9 32 4 47 8 9 17 12 25 12s17-3 25-12c13-15 14-37 4-47-8-8-22-7-29 0Z" fill="url(#peachBody)" stroke="#a43f4a" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M48 31c-6 15-6 35 2 50" fill="none" stroke="#d95e69" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <path d="M49 29c2-9 9-14 19-14-1 10-7 15-19 14Z" fill="#57cc63" stroke="#237d39" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M47 28c0-5-1-8-4-11" fill="none" stroke="#7a4a25" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="31" cy="48" rx="7" ry="12" fill="#ffe1cf" transform="rotate(20 31 48)" opacity=".85"/>
  ${CLOSE}`,

  pineapple: `${OPEN}
    <defs>
      <clipPath id="pineBody"><ellipse cx="48" cy="60" rx="24" ry="29"/></clipPath>
      <linearGradient id="pineGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe067"/><stop offset="1" stop-color="#ffb52e"/></linearGradient>
    </defs>
    <g fill="#4cc35a" stroke="#237d39" stroke-width="2.6" stroke-linejoin="round">
      <path d="M48 31C43 20 35 13 26 11c2 10 8 17 18 21Z"/>
      <path d="M48 31C47 18 50 8 56 2c4 9 3 20-3 30Z"/>
      <path d="M48 31c6-11 15-17 25-18-3 10-11 17-22 20Z"/>
    </g>
    <ellipse cx="48" cy="60" rx="24" ry="29" fill="url(#pineGrad)" stroke="#9a5a0a" stroke-width="3.2"/>
    <g clip-path="url(#pineBody)" fill="none" stroke="#c07b12" stroke-width="2.6" opacity=".85">
      <path d="M22 39 74 82M36 31 82 69M58 30 26 68M72 37 20 81M34 87 74 45M64 88 24 47"/>
    </g>
    <ellipse cx="35" cy="42" rx="5" ry="8" fill="#fff4b0" transform="rotate(25 35 42)" opacity=".85"/>
  ${CLOSE}`,

  kiwi: `${OPEN}
    <circle cx="48" cy="50" r="34" fill="#8f6238" stroke="#4f3218" stroke-width="3.2"/>
    <circle cx="48" cy="50" r="28" fill="#8fd14f" stroke="#4d8a2a" stroke-width="2.4"/>
    <circle cx="48" cy="50" r="11" fill="#f4f8d8"/>
    <g fill="none" stroke="#f4f8d8" stroke-width="2.2" stroke-linecap="round" opacity=".8">
      <path d="M48 22v12M48 66v12M20 50h12M64 50h12M28 30l8 8M60 62l8 8M68 30l-8 8M36 62l-8 8"/>
    </g>
    <g fill="#1e2a1a">
      <ellipse cx="48" cy="37" rx="2" ry="3"/><ellipse cx="58" cy="40" rx="2" ry="3"/><ellipse cx="62" cy="50" rx="3" ry="2"/>
      <ellipse cx="58" cy="60" rx="2" ry="3"/><ellipse cx="48" cy="63" rx="2" ry="3"/><ellipse cx="38" cy="60" rx="2" ry="3"/>
      <ellipse cx="34" cy="50" rx="3" ry="2"/><ellipse cx="38" cy="40" rx="2" ry="3"/>
    </g>
  ${CLOSE}`,

  watermelon: `${OPEN}
    <path d="M8 40h80c0 24-18 44-40 44S8 64 8 40Z" fill="#2eb85c" stroke="#176b34" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M15 42h66c0 19-15 35-33 35S15 61 15 42Z" fill="#f4fbe8"/>
    <path d="M21 44h54c0 16-12 29-27 29S21 60 21 44Z" fill="#ff4d5e" stroke="#b3203a" stroke-width="2.2" stroke-linejoin="round"/>
    <g fill="#2a1620">
      <ellipse cx="34" cy="54" rx="2.2" ry="3.4" transform="rotate(-20 34 54)"/>
      <ellipse cx="48" cy="52" rx="2.2" ry="3.4"/>
      <ellipse cx="62" cy="54" rx="2.2" ry="3.4" transform="rotate(20 62 54)"/>
      <ellipse cx="41" cy="64" rx="2.2" ry="3.4" transform="rotate(-12 41 64)"/>
      <ellipse cx="55" cy="64" rx="2.2" ry="3.4" transform="rotate(12 55 64)"/>
    </g>
    <path d="M29 47c8-2 30-2 38 0" fill="none" stroke="#ff9aa4" stroke-width="3" stroke-linecap="round" opacity=".75"/>
  ${CLOSE}`
};

/** Browser helper: bake each SVG string into a crisp 160px canvas sprite. */
export async function loadFruitSprites(size = 160) {
  const sprites = new Map();
  await Promise.all(Object.entries(FRUIT_SVGS).map(([name, svg]) => new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, size, size);
      sprites.set(name, canvas);
      resolve();
    };
    img.onerror = () => reject(new Error(`2D sprite failed to load: ${name}`));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  })));
  return sprites;
}
