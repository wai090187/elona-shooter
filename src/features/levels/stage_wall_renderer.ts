import { renderWatchtower } from './stage_tower_renderer';

export function renderWatchtowerAndWall(
  ctx: CanvasRenderingContext2D,
  width: number,
  laneTopY: number,
  laneBottomY: number,
  barricadeX: number
): void {
  renderWatchtower(ctx, laneTopY);

  // Stone Castle Wall (Tường thành) behind the defending squad on the right side
  const wallLeft = barricadeX - 8;
  const wallWidth = width - wallLeft;

  const wallShadow = ctx.createLinearGradient(wallLeft - 18, 0, wallLeft, 0);
  wallShadow.addColorStop(0, 'rgba(15, 23, 42, 0)');
  wallShadow.addColorStop(1, 'rgba(15, 23, 42, 0.58)');
  ctx.fillStyle = wallShadow;
  ctx.fillRect(wallLeft - 18, laneTopY, 18, laneBottomY - laneTopY + 2);

  const wallBodyGrad = ctx.createLinearGradient(wallLeft, 0, width, 0);
  wallBodyGrad.addColorStop(0, '#334155');
  wallBodyGrad.addColorStop(0.28, '#283548');
  wallBodyGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = wallBodyGrad;
  ctx.fillRect(wallLeft, laneTopY - 2, wallWidth, laneBottomY - laneTopY + 4);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.lineWidth = 1.5;
  const rowH = 22;
  for (let ry = laneTopY, rowIdx = 0; ry < laneBottomY; ry += rowH, rowIdx++) {
    const h = Math.min(rowH, laneBottomY - ry);
    ctx.beginPath();
    ctx.moveTo(wallLeft, ry);
    ctx.lineTo(width, ry);
    ctx.stroke();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.fillRect(wallLeft + 2, ry + 1, wallWidth - 2, 2);

    const colOffset = rowIdx % 2 === 0 ? 28 : 14;
    for (let cx = wallLeft + colOffset; cx < width; cx += 34) {
      ctx.beginPath();
      ctx.moveTo(cx, ry);
      ctx.lineTo(cx, ry + h);
      ctx.stroke();
    }
  }

  ctx.fillStyle = '#475569';
  ctx.fillRect(wallLeft - 4, laneTopY - 6, 12, laneBottomY - laneTopY + 8);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(wallLeft - 4, laneTopY - 6, 3, laneBottomY - laneTopY + 8);
  for (let my = laneTopY + 8; my < laneBottomY - 12; my += 32) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(wallLeft - 7, my, 9, 18);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(wallLeft - 7, my, 3, 18);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.strokeRect(wallLeft - 7, my, 9, 18);
  }

  ctx.fillStyle = '#475569';
  ctx.fillRect(wallLeft - 6, laneTopY - 20, wallWidth + 6, 18);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(wallLeft - 6, laneTopY - 20, wallWidth + 6, 3);
  for (let mx = wallLeft - 4; mx < width - 10; mx += 26) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(mx, laneTopY - 32, 16, 12);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(mx, laneTopY - 32, 16, 3);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx, laneTopY - 32, 16, 12);
  }

  // Reinforced Castle Gate recessed in the middle of the Wall
  const gateTop = Math.round((laneTopY + laneBottomY) * 0.5) - 38;
  const gateH = 76;
  const gateX = wallLeft + 6;
  const gateW = 30;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(gateX - 4, gateTop - 5, gateW + 8, gateH + 10);
  ctx.fillStyle = '#5c3d28';
  ctx.fillRect(gateX, gateTop, gateW, gateH);
  ctx.strokeStyle = '#3b2516';
  ctx.lineWidth = 1.5;
  for (let py = gateTop + 12; py < gateTop + gateH; py += 12) {
    ctx.beginPath();
    ctx.moveTo(gateX, py);
    ctx.lineTo(gateX + gateW, py);
    ctx.stroke();
  }
  ctx.fillStyle = '#475569';
  ctx.fillRect(gateX - 2, gateTop + 14, gateW + 4, 6);
  ctx.fillRect(gateX - 2, gateTop + gateH - 20, gateW + 4, 6);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(gateX, gateTop, gateW, gateH);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(wallLeft - 6, laneBottomY - 6, wallWidth + 6, 8);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(wallLeft - 4, laneTopY - 2, wallWidth + 4, laneBottomY - laneTopY + 4);
}
