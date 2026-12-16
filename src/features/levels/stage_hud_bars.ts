import levelStats from '../levels/stats.json';
import squadStats from '../squad/stats.json';
import type { PlayerSnapshot } from '../player/player';

export function drawCastleHpBar(
  ctx: CanvasRenderingContext2D,
  castleStatus: { hp: number; maxHp: number }
): void {
  const cBarW = 112;
  const cBarH = 10;
  const cx = Math.min(
    levelStats.width - cBarW - 8,
    Math.max(8, Math.round(squadStats.slots.tower.x - cBarW / 2))
  );
  const cy = 24;
  const ratio = Math.max(0, Math.min(1, castleStatus.hp / Math.max(1, castleStatus.maxHp)));

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(cx - 2, cy - 15, cBarW + 4, 28);
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - 2, cy - 15, cBarW + 4, 28);

  ctx.fillStyle = '#fda4af';
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `CASTLE ${castleStatus.hp}/${castleStatus.maxHp}`,
    cx + Math.round(cBarW / 2),
    cy - 4
  );

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx, cy, cBarW, cBarH);
  ctx.fillStyle = ratio <= 0.3 ? '#ef4444' : '#f43f5e';
  ctx.fillRect(cx + 1, cy + 1, (cBarW - 2) * ratio, cBarH - 2);
}

export function drawHeroBuffIcons(
  ctx: CanvasRenderingContext2D,
  snap: PlayerSnapshot,
  bx: number,
  by: number,
  barW: number
): void {
  const icons: Array<'shield' | 'damage' | 'heal'> = [];
  if ((snap.shieldBuffRemaining ?? 0) > 0) icons.push('shield');
  if ((snap.damageBuffRemaining ?? 0) > 0) icons.push('damage');
  if ((snap.healBuffRemaining ?? 0) > 0) icons.push('heal');
  if (icons.length === 0) return;

  const size = 9;
  const gap = 2;
  const totalW = icons.length * size + (icons.length - 1) * gap;
  const startX =
    bx + barW + 4 + totalW <= levelStats.width - 4 ? bx + barW + 4 : bx - 4 - totalW;
  const iy = by - 2;

  for (let i = 0; i < icons.length; i++) {
    const kind = icons[i];
    const ix = startX + i * (size + gap);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(ix, iy, size, size);
    ctx.lineWidth = 1;
    ctx.strokeStyle =
      kind === 'shield' ? '#38bdf8' : kind === 'damage' ? '#fb923c' : '#34d399';
    ctx.strokeRect(ix + 0.5, iy + 0.5, size - 1, size - 1);

    if (kind === 'shield') {
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(ix + 2, iy + 2);
      ctx.lineTo(ix + size - 2, iy + 2);
      ctx.lineTo(ix + size - 2, iy + 5);
      ctx.lineTo(ix + size * 0.5, iy + size - 1.5);
      ctx.lineTo(ix + 2, iy + 5);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'damage') {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(ix + size * 0.5, iy + 1.5);
      ctx.lineTo(ix + size - 2, iy + 5.5);
      ctx.lineTo(ix + size * 0.65, iy + 5.5);
      ctx.lineTo(ix + size * 0.65, iy + size - 1.5);
      ctx.lineTo(ix + size * 0.35, iy + size - 1.5);
      ctx.lineTo(ix + size * 0.35, iy + 5.5);
      ctx.lineTo(ix + 2, iy + 5.5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(ix + 3.5, iy + 2, 2, 5);
      ctx.fillRect(ix + 2, iy + 3.5, 5, 2);
    }
  }
}
