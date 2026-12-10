import type { BossKind, TargetSnapshot } from '../../shared/types';
import type { LoadedBossAtlas } from './boss_atlas';

export function renderBossActor(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedBossAtlas,
  boss: TargetSnapshot,
  aimX?: number,
  aimY?: number
): void {
  if (!boss.alive && !boss.dying) return;

  const bossKind = boss.kind as BossKind;
  const loaded = atlas.getFrame(bossKind, boss.animState, boss.frameIndex);
  if (!loaded) return;

  const { img, meta } = loaded;
  const x = Math.round(boss.x);
  const y = Math.round(boss.y);
  const drawY = Math.round(y - boss.hoverHeight);
  const scale = boss.spriteScale;
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Heavy boss ground shadow
  const shadowRadiusX = bossKind === 'slime_boss' ? 42 : 34;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.46)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, shadowRadiusX, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  if (boss.dying) {
    ctx.globalAlpha = 0.85;
  }

  // Boss attack telegraph aura while winding up or striking
  if (boss.alive && boss.animState === 'attack') {
    const pulse = 0.65 + 0.35 * Math.sin(boss.frameIndex * 1.4);
    const auraRadius = bossKind === 'slime_boss' ? 56 : 48;
    const auraColor =
      bossKind === 'slime_boss'
        ? `rgba(249, 115, 22, ${0.38 * pulse})`
        : `rgba(34, 211, 238, ${0.44 * pulse})`;
    const rimColor =
      bossKind === 'slime_boss'
        ? `rgba(190, 242, 100, ${0.85 * pulse})`
        : `rgba(186, 230, 253, ${0.9 * pulse})`;

    const glow = ctx.createRadialGradient(x, drawY - 26, 4, x, drawY - 26, auraRadius);
    glow.addColorStop(0, auraColor);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, drawY - 26, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, shadowRadiusX + 12, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (meta) {
    ctx.drawImage(
      img,
      x - meta.anchorX * scale,
      drawY - meta.anchorY * scale,
      drawW,
      drawH
    );
  } else {
    ctx.drawImage(img, x - drawW / 2, drawY - drawH + 5, drawW, drawH);
  }

  if (boss.alive && boss.burning) {
    const t = Date.now() * 0.012;
    for (let i = 0; i < 4; i++) {
      const fx = x + (i - 1.5) * 14 + Math.sin(t + i * 1.7) * 4;
      const fy = drawY - 18 - ((t * 7 + i * 9) % 26);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(249, 115, 22, 0.85)';
      ctx.beginPath();
      ctx.arc(fx, fy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Boss HP bar
  if (boss.alive) {
    const barW = 68;
    const barH = 7;
    const topOfSprite = meta ? drawY - meta.anchorY * scale : drawY - drawH;
    const barY = topOfSprite - 10;
    const hpRatio = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(x - barW / 2, barY, barW, barH);

    const fillColor = bossKind === 'slime_boss' ? '#f97316' : '#22d3ee';
    ctx.fillStyle = hpRatio <= 0.35 ? '#ef4444' : fillColor;
    ctx.fillRect(x - barW / 2 + 1, barY + 1, (barW - 2) * hpRatio, barH - 2);

    // Subtle front weak-spot marker when aiming close to the boss
    if (typeof aimX === 'number' && typeof aimY === 'number') {
      const weakX = boss.x + boss.weakSpotOffsetX;
      const weakY = boss.y - boss.hoverHeight - boss.weakSpotOffsetY;
      if (Math.hypot(aimX - weakX, aimY - weakY) <= 115) {
        const ringR = Math.max(6, Math.min(14, boss.weakSpotRadius * 0.72));
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(Math.round(weakX), Math.round(weakY), ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(244, 63, 94, 0.92)';
        ctx.beginPath();
        ctx.arc(Math.round(weakX), Math.round(weakY), 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}
