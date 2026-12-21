import squadStats from '../squad/stats.json';

export function renderWatchtower(ctx: CanvasRenderingContext2D, laneTopY: number): void {
  const towerDeckX = squadStats.slots.tower.x;
  const towerDeckY = squadStats.slots.tower.y;
  const towerLeft = towerDeckX - 48;
  const towerWidth = 98;
  const wallBaseY = laneTopY - 2;

  ctx.fillStyle = '#334155';
  ctx.fillRect(towerLeft + towerWidth - 12, laneTopY - 22, 90, 18);
  ctx.fillStyle = '#475569';
  ctx.fillRect(towerLeft + towerWidth - 12, laneTopY - 22, 90, 3);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(towerLeft + 10, towerDeckY, towerWidth - 20, wallBaseY - towerDeckY);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(towerLeft + 10, towerDeckY, towerWidth - 20, wallBaseY - towerDeckY);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(towerLeft + 4, wallBaseY - 8, towerWidth - 8, 8);

  ctx.strokeStyle = '#785a3c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(towerLeft + 4, towerDeckY + 4);
  ctx.lineTo(towerLeft + 24, towerDeckY + 34);
  ctx.moveTo(towerLeft + towerWidth - 4, towerDeckY + 4);
  ctx.lineTo(towerLeft + towerWidth - 24, towerDeckY + 34);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(towerDeckX - 4, towerDeckY + 28, 8, 28);
  const towerGlow = ctx.createRadialGradient(
    towerLeft + 2,
    towerDeckY + 12,
    2,
    towerLeft + 2,
    towerDeckY + 12,
    34
  );
  towerGlow.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
  towerGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = towerGlow;
  ctx.beginPath();
  ctx.arc(towerLeft + 2, towerDeckY + 12, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#64482f';
  ctx.fillRect(towerLeft, towerDeckY - 6, towerWidth, 10);
  ctx.fillStyle = '#9c7853';
  ctx.fillRect(towerLeft, towerDeckY - 6, towerWidth, 3);
  ctx.fillStyle = '#475569';
  ctx.fillRect(towerLeft - 2, towerDeckY - 20, 12, 14);
  ctx.fillRect(towerLeft + towerWidth - 10, towerDeckY - 20, 12, 14);
  ctx.fillStyle = '#334155';
  ctx.fillRect(towerLeft + 10, towerDeckY - 12, towerWidth - 20, 6);
}
