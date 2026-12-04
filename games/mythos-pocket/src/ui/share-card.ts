import { CARD_MAP, type CardDef } from '../data/cards.ts';
import { PANTHEONS } from '../data/pantheons.ts';
import { getLocale } from '../i18n/index.ts';
import { nativeBridge } from '../platform/native-bridge.ts';
import { renderCardArtToCanvas } from '../render/card-art-gen.ts';

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export PNG'));
    }, 'image/png');
  });
}

export async function exportPullShowcasePng(cards: CardDef[]): Promise<void> {
  const lang = getLocale();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, '#0a0d1c');
  grad.addColorStop(0.5, '#171d3b');
  grad.addColorStop(1, '#070912');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = '#f0b849';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, 1032, 1302);

  ctx.fillStyle = '#f0b849';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MYTHOS POCKET 3D', 540, 100);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText(
    lang === 'it' ? 'Riepilogo Sbustamento Pantheon' : 'Pantheon Booster Pull Showcase',
    540,
    148
  );

  // Draw up to 5 cards in a 3+2 showcase layout
  const positions = [
    { x: 95, y: 210, w: 270, h: 378 },
    { x: 405, y: 210, w: 270, h: 378 },
    { x: 715, y: 210, w: 270, h: 378 },
    { x: 245, y: 660, w: 270, h: 378 },
    { x: 565, y: 660, w: 270, h: 378 },
  ];

  cards.slice(0, 5).forEach((card, i) => {
    const pos = positions[i];
    const art = renderCardArtToCanvas(card, 300, 420);
    ctx.drawImage(art, pos.x, pos.y, pos.w, pos.h);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(card.name[lang], pos.x + pos.w / 2, pos.y + pos.h - 46);

    ctx.fillStyle = PANTHEONS[card.pantheon].accentHex;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(
      `${card.cost}⚡ / ${card.power}⚔ · ${card.rarity.toUpperCase()}`,
      pos.x + pos.w / 2,
      pos.y + pos.h - 18
    );
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = '22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('lucagandolfi77.github.io/portfolio/games/mythos-pocket/site/', 540, 1280);

  const blob = await canvasToBlob(canvas);
  await nativeBridge.sharePng(
    blob,
    'mythos-pocket-pull.png',
    'Mythos Pocket 3D — Pack Pull',
    'My Pantheon Booster Pull in Mythos Pocket 3D!'
  );
}

export async function exportDecklistPng(deckIds: string[], deckName: string): Promise<void> {
  const lang = getLocale();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, '#090b16');
  grad.addColorStop(1, '#141b38');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, 1032, 1302);

  ctx.fillStyle = '#f0b849';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`MYTHOS POCKET 3D — ${deckName}`, 540, 96);

  const cards = deckIds.map((id) => CARD_MAP[id]).filter(Boolean);
  cards.slice(0, 12).forEach((card, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 68 + col * 324;
    const y = 150 + row * 276;
    const pal = PANTHEONS[card.pantheon];

    ctx.fillStyle = '#11162c';
    ctx.fillRect(x, y, 300, 248);
    ctx.strokeStyle = pal.accentHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, 300, 248);

    const art = renderCardArtToCanvas(card, 160, 224);
    ctx.drawImage(art, x + 12, y + 12, 110, 154);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(card.name[lang], x + 136, y + 48);

    ctx.fillStyle = pal.accentHex;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`${card.cost} ⚡  |  ${card.power} ⚔`, x + 136, y + 84);
    ctx.fillText(pal.name[lang], x + 136, y + 118);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(card.abilityText[lang].slice(0, 32), x + 12, y + 200);
    ctx.fillText(card.abilityText[lang].slice(32, 64), x + 12, y + 224);
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = '22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('12-Card Pantheon Deck • Mythos Pocket 3D', 540, 1295);

  const blob = await canvasToBlob(canvas);
  await nativeBridge.sharePng(
    blob,
    'mythos-pocket-deck.png',
    'Mythos Pocket 3D — Decklist',
    'Check out my 12-card Pantheon Deck!'
  );
}
