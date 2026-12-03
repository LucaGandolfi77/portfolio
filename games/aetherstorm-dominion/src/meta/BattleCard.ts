import { FACTIONS } from '../data/factions';
import type { ArmyPaintScheme, FactionId } from '../data/types';

export interface BattleReportData {
  victory: boolean;
  playerFaction: FactionId;
  enemyFaction: FactionId;
  mapName: string;
  durationSec: number;
  kills: number;
  losses: number;
  syncKills: number;
  pointsCaptured: number;
  scheme: ArmyPaintScheme;
  seed?: number;
}

export function downloadBattleCardPng(report: BattleReportData): void {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 960, 540);
  bg.addColorStop(0, '#090c14');
  bg.addColorStop(1, '#1e293b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 540);

  // Accent border
  ctx.strokeStyle = report.victory ? '#f59e0b' : '#ef4444';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 924, 504);

  // Header
  ctx.fillStyle = report.victory ? '#fbbf24' : '#f87171';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(report.victory ? 'AETHERSTORM: VICTORY' : 'AETHERSTORM: DEFEAT', 52, 88);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(
    `${FACTIONS[report.playerFaction].name} vs ${FACTIONS[report.enemyFaction].name} · ${report.mapName}`,
    52,
    126,
  );

  // Army Paint Swatch
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(52, 160, 340, 120);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 160, 340, 120);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`CHAPTER COLORS: ${report.scheme.name.toUpperCase()}`, 70, 194);
  [report.scheme.primary, report.scheme.secondary, report.scheme.trim, report.scheme.emissive].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(70 + i * 74, 214, 58, 44);
  });

  // Stats Grid
  const mins = Math.floor(report.durationSec / 60);
  const secs = Math.floor(report.durationSec % 60).toString().padStart(2, '0');
  const stats = [
    ['BATTLE TIME', `${mins}:${secs}`],
    ['ENEMY KILLS', `${report.kills}`],
    ['SYNC-KILLS', `${report.syncKills}`],
    ['SECTORS CAPTURED', `${report.pointsCaptured}`],
  ];
  stats.forEach(([label, val], i) => {
    const x = 430 + (i % 2) * 245;
    const y = 160 + Math.floor(i / 2) * 120;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, y, 225, 102);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(val, x + 20, y + 54);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(label, x + 20, y + 84);
  });

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(
    `Play Aetherstorm: Dominion PWA${report.seed ? ` · Daily Seed #${report.seed}` : ''}`,
    52,
    476,
  );

  const link = document.createElement('a');
  link.download = `aetherstorm-battle-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
