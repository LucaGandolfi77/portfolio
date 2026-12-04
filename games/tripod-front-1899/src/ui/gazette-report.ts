import { getLocale, t } from '../i18n/index.ts';
import { CARD_BY_ID } from '../data/units.ts';
import { nativeBridge } from '../platform/native-bridge.ts';
import type { SimMatchResult } from '../sim/types.ts';
import type { FactionId } from '../data/factions.ts';

export async function exportGazettePng(
  result: SimMatchResult,
  playerFaction: FactionId,
  sectorLabel: string,
  seedLabel: string,
): Promise<void> {
  const dict = t();
  const lang = getLocale();
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 1040;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Aged 1899 newsprint background
  ctx.fillStyle = '#efe3c8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle border frame
  ctx.strokeStyle = '#292018';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 752, 992);
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 728, 968);

  // Masthead
  ctx.fillStyle = '#1c1510';
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText(dict.gazette.masthead, 400, 96);

  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = '#6b4c2a';
  ctx.fillText(`${dict.gazette.edition}  ·  ${seedLabel}`, 400, 128);

  ctx.strokeStyle = '#292018';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(56, 148);
  ctx.lineTo(744, 148);
  ctx.stroke();

  // Headline
  const headline =
    result.winner === 'player'
      ? playerFaction === 'martians'
        ? dict.gazette.martianHeadline
        : dict.gazette.victoryHeadline
      : dict.gazette.defeatHeadline;

  ctx.fillStyle = '#7f1d1d';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(headline, 400, 206, 680);

  ctx.fillStyle = '#292018';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText(sectorLabel, 400, 244, 680);

  // Engraving illustration box
  ctx.fillStyle = '#1c1410';
  ctx.fillRect(88, 276, 624, 320);
  ctx.strokeStyle = '#c58b2a';
  ctx.lineWidth = 4;
  ctx.strokeRect(88, 276, 624, 320);

  // Stylized Tripod & Heat-Ray engraving inside box
  ctx.strokeStyle = '#d49a3a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(400, 382, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(372, 418);
  ctx.lineTo(310, 565);
  ctx.moveTo(400, 424);
  ctx.lineTo(400, 572);
  ctx.moveTo(428, 418);
  ctx.lineTo(490, 565);
  ctx.stroke();

  // Heat-Ray beam
  const grad = ctx.createLinearGradient(420, 382, 680, 520);
  grad.addColorStop(0, 'rgba(251, 146, 60, 0.95)');
  grad.addColorStop(1, 'rgba(220, 38, 38, 0.05)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(420, 376);
  ctx.lineTo(680, 480);
  ctx.lineTo(660, 540);
  ctx.closePath();
  ctx.fill();

  // Telemetry stats columns
  const mvpCard = CARD_BY_ID[result.mvpCardId];
  const mvpName = mvpCard ? (lang === 'it' ? mvpCard.nameIt : mvpCard.nameEn) : result.mvpCardId;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1c1510';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(`${dict.hud.crowns}: ${result.playerCrowns} - ${result.enemyCrowns}`, 88, 658);
  ctx.fillText(`${dict.gazette.casualties}: ${result.unitsDeployed}`, 88, 704);
  ctx.fillText(`${dict.gazette.duration}: ${result.durationSec}s`, 88, 750);
  ctx.fillText(`${dict.gazette.mvp}: ${mvpName}`, 88, 796);

  // Brass Medal Stamp
  ctx.textAlign = 'center';
  ctx.fillStyle = '#92400e';
  ctx.font = 'bold 44px Georgia, serif';
  const starsText = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
  ctx.fillText(starsText, 400, 886);

  ctx.fillStyle = '#57534e';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('TRIPOD FRONT 1899 · POCKET SIEGE 3D · PORTFOLIO EDITION', 400, 968);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  await nativeBridge.sharePng(
    blob,
    `tripod-1899-gazette-${Date.now()}.png`,
    dict.gazette.masthead,
    `${headline} (${result.playerCrowns}-${result.enemyCrowns})`,
  );
}
