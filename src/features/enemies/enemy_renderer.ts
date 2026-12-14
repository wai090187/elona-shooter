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

  // Ground shadow stays on the enemy's own lane floor (upper ledge for flying birds, corridor for ground units)
  const isAirborne = enemy.hoverHeight > 20;
  const shadowRadiusX =
    kind === 'white_bear'
      ? 26
      : kind === 'bird_big'
      ? 22
      : kind === 'slime' || kind === 'dragon_baby'
      ? 18
      : kind === 'bird'
      ? 14
      : kind === 'monkey_bomb'
      ? 13
      : kind === 'mouse_pike'
      ? 10
      : kind === 'monkey_thrower' || kind === 'cat_shot'
      ? 11
      : 15;
  ctx.fillStyle = enemy.stealthed
    ? 'rgba(15, 23, 42, 0.14)'
    : isAirborne
    ? 'rgba(15, 23, 42, 0.22)'
    : 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, shadowRadiusX, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.dying) {
    ctx.globalAlpha = 0.85;
  } else if (enemy.stealthed) {
    const fadeByFrame = [0.72, 0.5, 0.34, 0.22];
    ctx.globalAlpha =
      enemy.animState === 'stealth'
        ? fadeByFrame[Math.min(enemy.frameIndex, fadeByFrame.length - 1)]
        : 0.22;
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

  if (enemy.alive && enemy.slowed) {
    const t = Date.now() * 0.008;
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.82)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, shadowRadiusX + 3, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 2; i++) {
      const ang = t + i * Math.PI;
      const sx = x + Math.cos(ang) * (shadowRadiusX * 0.72);
      const sy = drawY - 10 + Math.sin(ang) * 4;
      ctx.fillStyle = 'rgba(153, 246, 228, 0.85)';
      ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
    }
  }

  if (enemy.alive && enemy.frozen) {
    const iceW = Math.max(26, Math.round(drawW * 0.85));
    const iceH = Math.max(32, Math.round(drawH * 0.92));
    ctx.fillStyle = 'rgba(103, 232, 249, 0.28)';
    ctx.strokeStyle = 'rgba(207, 250, 254, 0.92)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - iceW * 0.48, drawY + 2);
    ctx.lineTo(x - iceW * 0.54, drawY - iceH * 0.78);
    ctx.lineTo(x - iceW * 0.16, drawY - iceH);
    ctx.lineTo(x + iceW * 0.22, drawY - iceH * 0.96);
    ctx.lineTo(x + iceW * 0.52, drawY - iceH * 0.72);
    ctx.lineTo(x + iceW * 0.46, drawY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (enemy.alive && enemy.stunned) {
    const t = Date.now() * 0.008;
    const headY = meta ? drawY - meta.anchorY * scale - 2 : drawY - drawH - 2;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(x, headY, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const ang = t + (i * Math.PI * 2) / 3;
      const sx = x + Math.cos(ang) * 14;
      const sy = headY + Math.sin(ang) * 4.5;
      ctx.fillStyle = i === 0 ? '#fef08a' : '#facc15';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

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
    };
    ctx.fillStyle = hpRatio <= 0.35 ? '#ef4444' : colorByKind[kind] ?? '#10b981';
    ctx.fillRect(x - barW / 2 + 1, barY + 1, (barW - 2) * hpRatio, barH - 2);
  }

  ctx.restore();
}
