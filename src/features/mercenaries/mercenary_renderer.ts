import type { HiredMercenarySnapshot } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import type { LoadedMercenaryAtlas } from './mercenary_atlas';
import type { MercEffect, MercProjectile } from './mercenary_combat';
export { renderMercMudZones } from './mercenary_mud_zone';

export function renderMercenaries(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedMercenaryAtlas,
  hired: readonly HiredMercenarySnapshot[]
): void {
  for (const m of hired) {
    const base = runtimeConfig.mercenaries.units[m.kind];
    const scale = base?.spriteScale ?? 0.28;
    const frame = atlas.getFrame(m.kind, m.animState, m.frameIndex);

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y - 2, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (frame) {
      const drawW = frame.meta.width * scale;
      const drawH = frame.meta.height * scale;
      ctx.translate(m.x, m.y);
      ctx.scale(-1, 1);
      if (!m.alive) ctx.globalAlpha = 0.65;
      ctx.drawImage(frame.img, -frame.meta.anchorX * scale, -frame.meta.anchorY * scale, drawW, drawH);
    }
    ctx.restore();

    const barW = 40;
    const barH = 4;
    const barX = m.x - barW / 2;
    const barY = m.y - 68;
    const pct = m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = !m.alive ? '#64748b' : pct > 0.45 ? '#fbbf24' : '#f43f5e';
    ctx.fillRect(barX, barY, barW * pct, barH);

    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    if (!m.alive && m.revivesLeft > 0) {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`HS ${Math.ceil(m.reviveTimer)}s`, m.x, barY - 3);
    } else if (!m.alive && m.revivesOnNextMap) {
      ctx.fillStyle = '#fde047';
      ctx.fillText(`Lv.${m.level} · HS map sau`, m.x, barY - 3);
    } else if (!m.alive) {
      ctx.fillStyle = '#fda4af';
      ctx.fillText(`Lv.${m.level} · Tử trận`, m.x, barY - 3);
    } else {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`Lv.${m.level} ${base.displayName.replace('Merc ', '')}`, m.x, barY - 3);
    }
    ctx.restore();
  }
}

export function renderMercProjectilesAndEffects(
  ctx: CanvasRenderingContext2D,
  projectiles: readonly MercProjectile[],
  effects: readonly MercEffect[]
): void {
  for (const p of projectiles) {
    ctx.save();
    if (p.kind === 'arrow') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(6, -3.5);
      ctx.lineTo(6, 3.5);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'mud_glob') {
      ctx.fillStyle = '#5c461f';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 11, 8, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9c863a';
      ctx.beginPath();
      ctx.ellipse(p.x - 2, p.y - 2, 6, 4.5, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#735a28';
      ctx.fillRect(p.x + 9, p.y - 3, 5, 3);
      ctx.fillRect(p.x + 15, p.y + 1, 3, 3);
    } else {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 13);
      g.addColorStop(0, '#fbcfe8');
      g.addColorStop(0.5, '#ec4899');
      g.addColorStop(1, 'rgba(131, 24, 67, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const e of effects) {
    const t = Math.min(1, e.age / Math.max(0.01, e.lifetime));
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (e.kind === 'mud_splash') {
      const spread = e.radius * (0.35 + 0.65 * t);
      ctx.fillStyle = '#6f5927';
      for (let i = -3; i <= 3; i++) {
        const dx = i * (spread * 0.28);
        const dy = -Math.sin(t * Math.PI) * (18 + (3 - Math.abs(i)) * 10);
        ctx.fillRect(Math.round(e.x + dx - 3), Math.round(e.y + dy - 3), 6, 6);
      }
      ctx.strokeStyle = '#9e883c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, spread, spread * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'dark_splash') {
      ctx.fillStyle = 'rgba(236, 72, 153, 0.25)';
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * (0.45 + 0.55 * t), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * (0.5 + 0.5 * t), Math.PI * 0.7, Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.restore();
  }
}
