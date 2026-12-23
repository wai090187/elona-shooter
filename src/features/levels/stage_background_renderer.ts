import levelStats from './stats.json';
import squadStats from '../squad/stats.json';
import { renderWatchtowerAndWall } from './stage_wall_renderer';

export function renderDefenseStageBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const laneTopY = levelStats.laneTopY;
  const laneBottomY = levelStats.laneBottomY;
  const barricadeX = levelStats.barricadeX;

  // 1. Upper bastion stone wall & arched windows (top ~50%)
  const wallGrad = ctx.createLinearGradient(0, 0, 0, laneTopY);
  wallGrad.addColorStop(0, '#111827');
  wallGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, laneTopY);

  const archPositions = [110, 390, 670];
  for (const ax of archPositions) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ax, 128, 74, Math.PI, 0);
    ctx.lineTo(ax + 74, 232);
    ctx.lineTo(ax - 74, 232);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#17253b';
    ctx.beginPath();
    ctx.moveTo(ax - 74, 232);
    ctx.lineTo(ax - 22, 168);
    ctx.lineTo(ax + 24, 198);
    ctx.lineTo(ax + 74, 162);
    ctx.lineTo(ax + 74, 232);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ax, 128, 74, Math.PI, 0);
    ctx.lineTo(ax + 74, 232);
    ctx.lineTo(ax - 74, 232);
    ctx.closePath();
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, 54);
    ctx.lineTo(ax, 232);
    ctx.moveTo(ax - 74, 152);
    ctx.lineTo(ax + 74, 152);
    ctx.moveTo(ax - 74, 192);
    ctx.lineTo(ax + 74, 192);
    ctx.stroke();

    const sconceX = ax + 140;
    if (sconceX < width - 220) {
      const glow = ctx.createRadialGradient(sconceX, 178, 3, sconceX, 178, 42);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sconceX, 178, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sconceX - 3, 172, 6, 10);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(sconceX - 2, 168, 4, 5);
    }
  }

  // Stone walkway ledge separating upper sky area from wide battle lane
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, laneTopY - 34, width, 34);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, laneTopY - 34, width, 3);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, laneTopY - 2, width, 2);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 1;
  for (let sx = 0; sx < width; sx += 56) {
    ctx.beginPath();
    ctx.moveTo(sx, laneTopY - 34);
    ctx.lineTo(sx - 12, laneTopY);
    ctx.stroke();
  }

  // 2. Wide 2.5D defense lane corridor (bottom ~50%)
  const floorGrad = ctx.createLinearGradient(0, laneTopY, 0, height);
  floorGrad.addColorStop(0, '#273043');
  floorGrad.addColorStop(0.5, '#1e2638');
  floorGrad.addColorStop(1, '#141a27');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, laneTopY, width, height - laneTopY);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.fillRect(0, laneTopY + 10, width, 2);
  ctx.fillRect(0, laneBottomY, width, 2);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.setLineDash([8, 8]);
  const rowMids = [
    (squadStats.slots.ground_0.y + squadStats.slots.ground_1.y) * 0.5,
    (squadStats.slots.ground_1.y + squadStats.slots.ground_2.y) * 0.5,
    (squadStats.slots.ground_2.y + squadStats.slots.ground_3.y) * 0.5,
  ];
  for (const ly of rowMids) {
    ctx.beginPath();
    ctx.moveTo(0, Math.round(ly));
    ctx.lineTo(width, Math.round(ly));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, laneBottomY + 2, width, height - (laneBottomY + 2));

  // 3. Elevated watchtower and castle stone wall on the right side
  renderWatchtowerAndWall(ctx, width, laneTopY, laneBottomY, barricadeX);
}
