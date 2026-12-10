import levelStats from './stats.json';
import squadStats from '../squad/stats.json';
import type { DamagePopup } from './defense_stage';
import type { PlayerSnapshot } from '../player/player';
import type { HeroSlotId } from '../../shared/types';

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

  // 2. Elevated Watchtower (Tháp canh) on the top-right overseeing flying & ground lanes
  const towerDeckX = squadStats.slots.tower.x;
  const towerDeckY = squadStats.slots.tower.y;
  const towerLeft = towerDeckX - 48;
  const towerWidth = 98;
  const wallBaseY = laneTopY - 34;

  // Stone tower body / pillar supports
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(towerLeft + 10, towerDeckY, towerWidth - 20, wallBaseY - towerDeckY);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(towerLeft + 10, towerDeckY, towerWidth - 20, wallBaseY - towerDeckY);

  // Diagonal timber brace beams
  ctx.strokeStyle = '#785a3c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(towerLeft + 4, towerDeckY + 4);
  ctx.lineTo(towerLeft + 24, towerDeckY + 34);
  ctx.moveTo(towerLeft + towerWidth - 4, towerDeckY + 4);
  ctx.lineTo(towerLeft + towerWidth - 24, towerDeckY + 34);
  ctx.stroke();

  // Watchtower arrow slit & warm lantern glow
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(towerDeckX - 4, towerDeckY + 28, 8, 28);
  const towerGlow = ctx.createRadialGradient(towerLeft + 2, towerDeckY + 12, 2, towerLeft + 2, towerDeckY + 12, 34);
  towerGlow.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
  towerGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = towerGlow;
  ctx.beginPath();
  ctx.arc(towerLeft + 2, towerDeckY + 12, 34, 0, Math.PI * 2);
  ctx.fill();

  // Watchtower upper wooden balcony deck & crenellations
  ctx.fillStyle = '#64482f';
  ctx.fillRect(towerLeft, towerDeckY - 6, towerWidth, 10);
  ctx.fillStyle = '#9c7853';
  ctx.fillRect(towerLeft, towerDeckY - 6, towerWidth, 3);
  // Battlement parapet rail
  ctx.fillStyle = '#475569';
  ctx.fillRect(towerLeft - 2, towerDeckY - 20, 12, 14);
  ctx.fillRect(towerLeft + towerWidth - 10, towerDeckY - 20, 12, 14);
  ctx.fillStyle = '#334155';
  ctx.fillRect(towerLeft + 10, towerDeckY - 12, towerWidth - 20, 6);

  // 3. Wide 2.5D defense lane corridor (bottom ~50%)
  const floorGrad = ctx.createLinearGradient(0, laneTopY, 0, height);
  floorGrad.addColorStop(0, '#273043');
  floorGrad.addColorStop(0.5, '#1e2638');
  floorGrad.addColorStop(1, '#141a27');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, laneTopY, width, height - laneTopY);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.fillRect(0, laneTopY + 10, width, 2);
  ctx.fillRect(0, laneBottomY, width, 2);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let ly = laneTopY + 48; ly < laneBottomY; ly += 46) {
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.lineTo(width, ly);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, laneBottomY + 2, width, height - (laneBottomY + 2));

  // 4. Vertical defense barricade stakes separating incoming monsters from the squad post
  for (let by = laneTopY + 18; by <= laneBottomY - 12; by += 34) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.fillRect(barricadeX - 10, by + 6, 22, 8);
    ctx.fillStyle = '#785a3c';
    ctx.fillRect(barricadeX - 10, by - 8, 20, 14);
    ctx.fillStyle = '#9c7853';
    ctx.fillRect(barricadeX - 10, by - 8, 20, 4);
    ctx.strokeStyle = '#3f2e1e';
    ctx.lineWidth = 1;
    ctx.strokeRect(barricadeX - 10, by - 8, 20, 14);
  }
}

export function renderDefenseSlotGuides(
  ctx: CanvasRenderingContext2D,
  slots: Array<{ slotId: HeroSlotId; x: number; y: number; isTower: boolean; heroClass: string | null }>,
  activeHeroId: string,
  snapshots: readonly PlayerSnapshot[],
  positioningSlotId: HeroSlotId | null
): void {
  ctx.save();
  for (const slot of slots) {
    if (slot.isTower) continue;
    const isMoving = positioningSlotId === slot.slotId;
    ctx.strokeStyle = isMoving
      ? 'rgba(250, 204, 21, 0.8)'
      : slot.heroClass
      ? 'rgba(148, 163, 184, 0.28)'
      : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = isMoving ? 2 : 1;
    ctx.beginPath();
    ctx.ellipse(slot.x, slot.y + 3, 18, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Render HP, Shield, and Ammo status bars cleanly above each deployed hero
  for (const snap of snapshots) {
    const isFocused = snap.id === activeHeroId;
    const barW = 38;
    const bx = Math.round(snap.x - barW / 2);
    const by = Math.round(snap.y - (snap.heroClass === 'archer' ? 74 : 64));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(bx, by, barW, 5);
    const hpRatio = Math.max(0, snap.hp / snap.maxHp);
    ctx.fillStyle = hpRatio <= 0.35 ? '#ef4444' : snap.heroClass === 'gunner' ? '#38bdf8' : '#10b981';
    ctx.fillRect(bx + 1, by + 1, (barW - 2) * hpRatio, 3);

    if (snap.shield > 0) {
      const shieldRatio = Math.max(0, Math.min(1, snap.shield / snap.maxHp));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx, by - 4, barW, 3);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(bx + 1, by - 3.5, (barW - 2) * shieldRatio, 2);
    }

    if (isFocused) {
      ctx.fillStyle = '#fde047';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Lv.${snap.level}`, Math.round(snap.x), by - (snap.shield > 0 ? 7 : 3));
    }
  }
  ctx.restore();
}

export function renderPopupsAndCrosshair(
  ctx: CanvasRenderingContext2D,
  popups: readonly DamagePopup[],
  aimX: number,
  aimY: number
): void {
  ctx.save();
  ctx.translate(Math.round(aimX), Math.round(aimY));
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.moveTo(-17, 0);
  ctx.lineTo(-6, 0);
  ctx.moveTo(6, 0);
  ctx.lineTo(17, 0);
  ctx.moveTo(0, -17);
  ctx.lineTo(0, -6);
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 17);
  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  for (const popup of popups) {
    const alpha = Math.max(0, 1 - popup.age / popup.lifetime);
    ctx.globalAlpha = alpha;
    ctx.font = popup.isCrit
      ? '800 15px "JetBrains Mono", monospace'
      : '700 13px "JetBrains Mono", monospace';
    ctx.fillStyle = popup.isCrit ? '#7f1d1d' : '#0f172a';
    ctx.fillText(popup.text, Math.round(popup.x) + 1.5, Math.round(popup.y) + 1.5);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, Math.round(popup.x), Math.round(popup.y));
  }
  ctx.restore();
}
