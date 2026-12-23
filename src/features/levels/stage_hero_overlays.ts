import type { PlayerSnapshot } from '../player/player';
import type { HeroSlotId } from '../../shared/types';
import { drawCastleHpBar, drawHeroBuffIcons } from './stage_hud_bars';
import { renderSlotRingGuides, type SlotGuideEntry } from './stage_slot_ring_renderer';

export function renderDefenseSlotGuides(
  ctx: CanvasRenderingContext2D,
  slots: SlotGuideEntry[],
  _activeHeroId: string,
  snapshots: readonly PlayerSnapshot[],
  positioningSlotId: HeroSlotId | null,
  castleStatus?: { hp: number; maxHp: number },
  _showUnselectedHeroInfo = true
): void {
  ctx.save();
  renderSlotRingGuides(ctx, slots, positioningSlotId);
  if (castleStatus) drawCastleHpBar(ctx, castleStatus);
  for (const snap of snapshots) {
    if (snap.activeVisualBuff === 'monk_buff_damage' && snap.hp > 0) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(snap.x, snap.y + 3, 24, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderHeroHudOverlays(
  ctx: CanvasRenderingContext2D,
  activeHeroId: string,
  snapshots: readonly PlayerSnapshot[],
  showUnselectedHeroInfo = true
): void {
  ctx.save();
  const ordered = [...snapshots].sort((a, b) => a.y - b.y);
  for (const snap of ordered) {
    const isFocused = snap.id === activeHeroId;
    const barW = 38;
    const bx = Math.round(snap.x - barW / 2);
    const by = Math.round(
      snap.y -
        (snap.heroClass === 'archer'
          ? 74
          : snap.heroClass === 'mage' || snap.heroClass === 'paladin'
          ? 70
          : snap.heroClass === 'monk'
          ? 68
          : 64)
    );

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

    if (snap.hp > 0) drawHeroBuffIcons(ctx, snap, bx, by, barW);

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
      ctx.fillText(`Hồi sinh ${snap.reviveRemaining.toFixed(1)}s`, Math.round(snap.x), by - 5);
    } else if (isFocused) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.strokeText(`Lv.${snap.level}`, Math.round(snap.x), by - 3);
      ctx.fillStyle = '#fde047';
      ctx.fillText(`Lv.${snap.level}`, Math.round(snap.x), by - 3);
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
