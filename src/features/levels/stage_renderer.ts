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

  // 4. Stone Castle Wall (Tường thành) behind the defending squad on the right side
  const wallLeft = barricadeX - 8;
  const wallWidth = width - wallLeft;

  // Floor cast shadow to the left of the Castle Wall
  const wallShadow = ctx.createLinearGradient(wallLeft - 18, 0, wallLeft, 0);
  wallShadow.addColorStop(0, 'rgba(15, 23, 42, 0)');
  wallShadow.addColorStop(1, 'rgba(15, 23, 42, 0.58)');
  ctx.fillStyle = wallShadow;
  ctx.fillRect(wallLeft - 18, laneTopY, 18, laneBottomY - laneTopY + 2);

  // Main stone bastion wall body
  const wallBodyGrad = ctx.createLinearGradient(wallLeft, 0, width, 0);
  wallBodyGrad.addColorStop(0, '#334155');
  wallBodyGrad.addColorStop(0.28, '#283548');
  wallBodyGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = wallBodyGrad;
  ctx.fillRect(wallLeft, laneTopY - 2, wallWidth, laneBottomY - laneTopY + 4);

  // Staggered ashlar stone courses & mortar lines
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

  // Front crenellated stone parapet edge & merlons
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

  // Upper wall battlement crown linking to Watchtower walkway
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

  // Stone base plinth at bottom of wall
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(wallLeft - 6, laneBottomY - 6, wallWidth + 6, 8);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(wallLeft - 4, laneTopY - 2, wallWidth + 4, laneBottomY - laneTopY + 4);
}

export function renderDefenseSlotGuides(
  ctx: CanvasRenderingContext2D,
  slots: Array<{
    slotId: HeroSlotId;
    x: number;
    y: number;
    isTower: boolean;
    isWall?: boolean;
    meleeOnly?: boolean;
    monkOnly?: boolean;
    heroClass: string | null;
  }>,
  activeHeroId: string,
  snapshots: readonly PlayerSnapshot[],
  positioningSlotId: HeroSlotId | null,
  castleStatus?: { hp: number; maxHp: number },
  showUnselectedHeroInfo = true
): void {
  ctx.save();
  for (const slot of slots) {
    if (slot.isTower) continue;
    if (slot.isWall) {
      if (!slot.heroClass) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.ellipse(slot.x, slot.y + 3, 18, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(110, 231, 183, 0.65)';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Monk', slot.x, slot.y + 18);
      }
      continue;
    }
    const isMoving = positioningSlotId === slot.slotId;
    const isMelee = Boolean(slot.meleeOnly);
    ctx.strokeStyle = isMoving
      ? 'rgba(250, 204, 21, 0.85)'
      : isMelee
      ? slot.heroClass
        ? 'rgba(245, 158, 11, 0.45)'
        : 'rgba(245, 158, 11, 0.34)'
      : slot.heroClass
      ? 'rgba(148, 163, 184, 0.28)'
      : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = isMoving ? 2 : isMelee ? 1.5 : 1;
    if (isMelee && !slot.heroClass && !isMoving) {
      ctx.setLineDash([4, 3]);
    } else {
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.ellipse(slot.x, slot.y + 3, isMelee ? 22 : 18, isMelee ? 7 : 6, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (isMelee && !slot.heroClass) {
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Cận chiến', slot.x, slot.y + 19);
    }
  }
  ctx.setLineDash([]);

  if (castleStatus) {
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

  // Render HP, Shield, Damage Buff, and Revive countdown bars cleanly above each deployed hero
  for (const snap of snapshots) {
    const isFocused = snap.id === activeHeroId;
    const barW = 38;
    const bx = Math.round(snap.x - barW / 2);
    const by = Math.round(
      snap.y -
        (snap.heroClass === 'archer'
          ? 74
          : snap.heroClass === 'mage'
          ? 70
          : snap.heroClass === 'monk'
          ? 68
          : snap.heroClass === 'paladin'
          ? 70
          : 64)
    );

    if (snap.activeVisualBuff === 'monk_buff_damage' && snap.hp > 0) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(snap.x, snap.y + 3, 24, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(bx, by, barW, 5);
    const hpRatio = Math.max(0, snap.hp / snap.maxHp);
    ctx.fillStyle =
      hpRatio <= 0.35
        ? '#ef4444'
        : snap.heroClass === 'gunner'
        ? '#38bdf8'
        : snap.heroClass === 'mage'
        ? '#c084fc'
        : snap.heroClass === 'swordman'
        ? '#f59e0b'
        : snap.heroClass === 'paladin'
        ? '#facc15'
        : '#10b981';
    ctx.fillRect(bx + 1, by + 1, (barW - 2) * hpRatio, 3);

    if (snap.shield > 0) {
      const shieldRatio = Math.max(0, Math.min(1, snap.shield / snap.maxHp));
      const shieldW = Math.max(2, Math.round((barW - 2) * shieldRatio));
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(bx + 1, by + 1, shieldW, 3);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(bx + 1, by + 1, shieldW, 1);
    }

    if (snap.hp > 0) {
      drawHeroBuffIcons(ctx, snap, bx, by, barW);
    }

    if (snap.hp <= 0 && snap.reviveRemaining > 0) {
      if (!isFocused && showUnselectedHeroInfo) {
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.strokeText(`Lv.${snap.level}`, Math.round(snap.x), by - 16);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(`Lv.${snap.level}`, Math.round(snap.x), by - 16);
      }
      ctx.fillStyle = '#fda4af';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Hồi sinh ${snap.reviveRemaining.toFixed(1)}s`,
        Math.round(snap.x),
        by - 5
      );
    } else if (isFocused) {
      ctx.fillStyle = '#fde047';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const lvY = by - 3;
      ctx.fillText(`Lv.${snap.level}`, Math.round(snap.x), lvY);
    } else if (showUnselectedHeroInfo) {
      const topBaseY = by - 3;
      const cx = Math.round(snap.x);
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.lineWidth = 2.5;
      ctx.strokeText(`Lv.${snap.level}`, cx, topBaseY - 10);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`Lv.${snap.level}`, cx, topBaseY - 10);

      const hpText = `${snap.hp}/${snap.maxHp}`;
      ctx.strokeText(hpText, cx, topBaseY);
      ctx.fillStyle = hpRatio <= 0.35 ? '#fda4af' : '#e2e8f0';
      ctx.fillText(hpText, cx, topBaseY);
    }
  }
  ctx.restore();
}

function drawHeroBuffIcons(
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

export function renderPopupsAndCrosshair(
  ctx: CanvasRenderingContext2D,
  popups: readonly DamagePopup[],
  aimX: number,
  aimY: number,
  gunnerRangeGuide?: { originX: number; originY: number; maxRange: number }
): void {
  let reticleX = aimX;
  let reticleY = aimY;
  let isOutOfRange = false;

  if (gunnerRangeGuide) {
    const { originX, originY, maxRange } = gunnerRangeGuide;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(originX, originY, maxRange, Math.PI * 0.58, Math.PI * 1.42);
    ctx.stroke();
    ctx.setLineDash([]);

    const dx = aimX - originX;
    const dy = aimY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRange && dist > 1e-6) {
      isOutOfRange = true;
      const ratio = maxRange / dist;
      reticleX = originX + dx * ratio;
      reticleY = originY + dy * ratio;

      ctx.strokeStyle = 'rgba(248, 113, 113, 0.36)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(reticleX, reticleY);
      ctx.lineTo(aimX, aimY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(Math.round(reticleX), Math.round(reticleY));
  ctx.strokeStyle = isOutOfRange
    ? 'rgba(248, 113, 113, 0.9)'
    : gunnerRangeGuide
    ? 'rgba(56, 189, 248, 0.92)'
    : 'rgba(250, 204, 21, 0.85)';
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

  ctx.fillStyle = isOutOfRange ? '#f87171' : '#ef4444';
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
