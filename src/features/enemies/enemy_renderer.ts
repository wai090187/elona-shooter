import { renderTargetStatusOverlays } from '../../shared/actor/actor_status_renderer';
import type { RegularEnemyKind, TargetSnapshot } from '../../shared/types';
import type { LoadedEnemyAtlas } from './enemy_atlas';

export function renderEnemyActor(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedEnemyAtlas,
  enemy: TargetSnapshot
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

  // Ground shadow stays on the enemy's own lane floor (upper ledge for flying birds, corridor for ground units)
  const isAirborne = enemy.hoverHeight > 20;
  const shadowRadiusX =
    kind === 'white_bear' ? 26
      : kind === 'bird_big' || kind === 'horseman' || kind === 'cavalier' ? 22
      : kind === 'slime' || kind === 'dragon_baby' ? 18
      : kind === 'bird' ? 14
      : kind === 'monkey_bomb' ? 13
      : kind === 'mouse_pike' ? 10
      : kind === 'monkey_thrower' || kind === 'cat_shot' ? 11 : 15;
  ctx.fillStyle = enemy.stealthed ? 'rgba(15, 23, 42, 0.14)' : isAirborne ? 'rgba(15, 23, 42, 0.22)' : 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, shadowRadiusX, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.dying) ctx.globalAlpha = 0.85;
  else if (enemy.stealthed) {
    const fadeByFrame = [0.72, 0.5, 0.34, 0.22];
    ctx.globalAlpha = enemy.animState === 'stealth' ? fadeByFrame[Math.min(enemy.frameIndex, fadeByFrame.length - 1)] : 0.22;
  }
  if (kind === 'assassin') ctx.filter = 'hue-rotate(155deg) saturate(1.4) brightness(0.78)';
  if (meta) ctx.drawImage(img, x - meta.anchorX * scale, drawY - meta.anchorY * scale, drawW, drawH);
  else ctx.drawImage(img, x - drawW / 2, drawY - drawH + 5, drawW, drawH);
  ctx.filter = 'none';

  const headY = meta ? drawY - meta.anchorY * scale - 2 : drawY - drawH - 2;
  renderTargetStatusOverlays(ctx, enemy, { x, y, drawY, drawW, drawH, headY, shadowRadiusX });

  // HP bar while alive & visible (hide while Goblin is stealthed)
  if (enemy.alive && !enemy.stealthed) {
    const barW =
      kind === 'bird_big' || kind === 'white_bear'
        ? 38
        : kind === 'mouse_pike' || kind === 'cat_shot'
        ? 24
        : kind === 'monkey_thrower' || kind === 'monkey_bomb'
        ? 28
        : 34;
    const barH = 5;
    const topOfSprite = meta ? drawY - meta.anchorY * scale : drawY - drawH;
    const barY = kind === 'slime' ? topOfSprite + 4 : topOfSprite - 9;
    const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(x - barW / 2, barY, barW, barH);

    const colorByKind: Record<RegularEnemyKind, string> = {
      mouse_pike: '#fbbf24',
      goblin: '#f59e0b',
      cat_shot: '#fb7185',
      bird: '#60a5fa',
      monkey_thrower: '#a78bfa',
      slime: '#2dd4bf',
      white_bear: '#e2e8f0',
      monkey_bomb: '#f97316',
      dragon_baby: '#ef4444',
      bird_big: '#38bdf8',
      healer: '#4ade80',
      spear_light: '#60a5fa',
      mini_swordman: '#93c5fd',
      crossbow: '#22d3ee',
      mace: '#67e8f9',
      assassin: '#a855f7',
      mage_enemy: '#3b82f6',
      strong_spear: '#cbd5e1',
      horseman: '#eab308',
      cavalier: '#f43f5e',
    };
    ctx.fillStyle = hpRatio <= 0.35 ? '#ef4444' : colorByKind[kind] ?? '#10b981';
    ctx.fillRect(x - barW / 2 + 1, barY + 1, (barW - 2) * hpRatio, barH - 2);
  }

  ctx.restore();
}
