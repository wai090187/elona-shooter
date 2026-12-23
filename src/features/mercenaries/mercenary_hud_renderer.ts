import type { HiredMercenarySnapshot } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import { MERC_ROW_X, MERC_ROW_YS } from './mercenary_rows';

export function renderMercRowGuides(
  ctx: CanvasRenderingContext2D,
  hired: readonly HiredMercenarySnapshot[]
): void {
  if (hired.length === 0) return;
  ctx.save();
  for (const row of ['front', 'wall'] as const) {
    const x = MERC_ROW_X[row];
    ctx.strokeStyle = row === 'front' ? 'rgba(251, 191, 36, 0.22)' : 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, MERC_ROW_YS[0] - 8);
    ctx.lineTo(x, MERC_ROW_YS[MERC_ROW_YS.length - 1] + 8);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const y of MERC_ROW_YS) {
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = row === 'front' ? 'rgba(251, 191, 36, 0.55)' : 'rgba(125, 211, 252, 0.55)';
    ctx.fillText(row === 'front' ? 'Lính trước' : 'Lính tường', x, MERC_ROW_YS[0] - 12);
  }
  ctx.restore();
}

export function renderMercenaryHudOverlays(
  ctx: CanvasRenderingContext2D,
  hired: readonly HiredMercenarySnapshot[]
): void {
  for (const m of hired) {
    const base = runtimeConfig.mercenaries.units[m.kind];
    const barW = 40;
    const barH = 4;
    const barX = m.x - barW / 2;
    const barY = m.y - 68;
    const pct = m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = !m.alive ? '#64748b' : pct > 0.45 ? '#fbbf24' : '#f43f5e';
    ctx.fillRect(barX, barY, barW * pct, barH);

    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.lineWidth = 2.4;
    let label = `Lv.${m.level} ${base.displayName.replace('Merc ', '')}`;
    let color = '#e2e8f0';
    if (!m.alive && m.revivesLeft > 0) {
      label = `HS ${Math.ceil(m.reviveTimer)}s`;
      color = '#7dd3fc';
    } else if (!m.alive && m.revivesOnNextMap) {
      label = `Lv.${m.level} · HS map sau`;
      color = '#fde047';
    } else if (!m.alive) {
      label = `Lv.${m.level} · Tử trận`;
      color = '#fda4af';
    }
    ctx.strokeText(label, m.x, barY - 3);
    ctx.fillStyle = color;
    ctx.fillText(label, m.x, barY - 3);
    ctx.restore();
  }
}
