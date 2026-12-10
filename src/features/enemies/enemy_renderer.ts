import type { RegularEnemyKind, TargetSnapshot } from '../../shared/types';
import type { LoadedEnemyAtlas } from './enemy_atlas';

export function renderEnemyActor(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedEnemyAtlas,
  enemy: TargetSnapshot,
  aimX?: number,
  aimY?: number
): void {
  if (!enemy.alive && !enemy.dying) return;

  const kind = enemy.kind as RegularEnemyKind;
  const loaded = atlas.getFrame(kind, enemy.animState, enemy.frameIndex);
  if (!loaded) return;

  const { img, meta } = loaded;
  const x = Math.round(enemy.x);
  const y = Math.round(enemy.y);
  const drawY = Math.round(y - enemy.hoverHeight);
  const scale = enemy.spriteScale;
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Ground shadow stays on the enemy's own lane floor (upper ledge for flying Bird, corridor for ground units)
  const isAirborne = enemy.hoverHeight > 20;
  const shadowRadiusX =
    kind === 'white_bear'
      ? 26
      : kind === 'slime'
      ? 18
      : kind === 'bird'
      ? 14
      : kind === 'mouse_pike'
      ? 10
      : kind === 'monkey_thrower'
      ? 11
      : 15;
  ctx.fillStyle = isAirborne ? 'rgba(15, 23, 42, 0.22)' : 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, shadowRadiusX, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.dying) {
    ctx.globalAlpha = 0.85;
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

  if (enemy.alive && enemy.burning) {
    const t = Date.now() * 0.012;
    for (let i = 0; i < 3; i++) {
      const fx = x + (i - 1) * 9 + Math.sin(t + i * 2) * 3;
      const fy = drawY - 12 - ((t * 6 + i * 8) % 18);
      ctx.fillStyle = i === 1 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(249, 115, 22, 0.85)';
      ctx.beginPath();
      ctx.arc(fx, fy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // HP bar while alive
  if (enemy.alive) {
    const barW =
      kind === 'mouse_pike'
        ? 24
        : kind === 'monkey_thrower'
        ? 26
        : 34;
    const barH = 5;
    const topOfSprite = meta ? drawY - meta.anchorY * scale : drawY - drawH;
    const barY = kind === 'slime' ? topOfSprite + 4 : topOfSprite - 9;
    const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(x - barW / 2, barY, barW, barH);

    const colorByKind: Record<RegularEnemyKind, string> = {
      goblin: '#f59e0b',
      slime: '#2dd4bf',
      bird: '#60a5fa',
      monkey_thrower: '#a78bfa',
      white_bear: '#e2e8f0',
      mouse_pike: '#fbbf24',
    };
    ctx.fillStyle = hpRatio <= 0.35 ? '#ef4444' : colorByKind[kind] ?? '#10b981';
    ctx.fillRect(x - barW / 2 + 1, barY + 1, (barW - 2) * hpRatio, barH - 2);

    // Subtle front weak-spot marker when aiming close to this enemy
    if (typeof aimX === 'number' && typeof aimY === 'number') {
      const weakX = enemy.x + enemy.weakSpotOffsetX;
      const weakY = enemy.y - enemy.hoverHeight - enemy.weakSpotOffsetY;
      if (Math.hypot(aimX - weakX, aimY - weakY) <= 105) {
        const ringR = Math.max(5, Math.min(13, enemy.weakSpotRadius * 0.72));
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(Math.round(weakX), Math.round(weakY), ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(244, 63, 94, 0.9)';
        ctx.beginPath();
        ctx.arc(Math.round(weakX), Math.round(weakY), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}
