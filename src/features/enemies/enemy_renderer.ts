import type { TargetSnapshot } from '../../shared/types';
import type { LoadedEnemyAtlas } from './enemy_atlas';

export function renderEnemyActor(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedEnemyAtlas,
  enemy: TargetSnapshot
): void {
  if (!enemy.alive && !enemy.dying) return;

  const loaded = atlas.getFrame(enemy.kind, enemy.animState, enemy.frameIndex);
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
  const isBoss = enemy.kind === 'slime_boss' || enemy.kind === 'ghost_blade';
  const shadowRadiusX =
    enemy.kind === 'slime_boss'
      ? 42
      : enemy.kind === 'ghost_blade'
      ? 34
      : enemy.kind === 'white_bear'
      ? 26
      : enemy.kind === 'slime'
      ? 18
      : enemy.kind === 'bird'
      ? 14
      : enemy.kind === 'mouse_pike'
      ? 10
      : enemy.kind === 'monkey_thrower'
      ? 11
      : 15;
  ctx.fillStyle = isAirborne ? 'rgba(15, 23, 42, 0.22)' : 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, shadowRadiusX, isBoss ? 10 : 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.dying) {
    ctx.globalAlpha = 0.85;
  }

  // Boss attack telegraph aura beneath and around the boss while winding up/striking
  if (enemy.alive && isBoss && enemy.animState === 'attack') {
    const pulse = 0.65 + 0.35 * Math.sin(enemy.frameIndex * 1.4);
    const auraRadius = enemy.kind === 'slime_boss' ? 56 : 48;
    const auraColor =
      enemy.kind === 'slime_boss'
        ? `rgba(249, 115, 22, ${0.38 * pulse})`
        : `rgba(34, 211, 238, ${0.44 * pulse})`;
    const rimColor =
      enemy.kind === 'slime_boss'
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

  // HP bar while alive
  if (enemy.alive) {
    const barW = isBoss
      ? 68
      : enemy.kind === 'mouse_pike'
      ? 24
      : enemy.kind === 'monkey_thrower'
      ? 26
      : 34;
    const barH = isBoss ? 7 : 5;
    const topOfSprite = meta ? drawY - meta.anchorY * scale : drawY - drawH;
    const barY = enemy.kind === 'slime' ? topOfSprite + 4 : topOfSprite - 9;
    const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(x - barW / 2, barY, barW, barH);

    const colorByKind: Record<string, string> = {
      goblin: '#f59e0b',
      slime: '#2dd4bf',
      bird: '#60a5fa',
      monkey_thrower: '#a78bfa',
      white_bear: '#e2e8f0',
      slime_boss: '#f97316',
      mouse_pike: '#fbbf24',
      ghost_blade: '#22d3ee',
    };
    ctx.fillStyle = hpRatio <= 0.35 ? '#ef4444' : colorByKind[enemy.kind] ?? '#10b981';
    ctx.fillRect(x - barW / 2 + 1, barY + 1, (barW - 2) * hpRatio, barH - 2);
  }

  ctx.restore();
}
