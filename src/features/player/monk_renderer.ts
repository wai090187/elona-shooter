import type { LoadedMonkAtlas } from './monk_atlas';
import type { PlayerSnapshot } from './player';

export { renderHeroBuffEffects } from './monk_buff_fx_renderer';
export { renderHeroUnderfootBuffEffects } from './monk_underfoot_fx_renderer';

export function renderMonkPlayer(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedMonkAtlas,
  player: PlayerSnapshot,
  isSelected = false
): void {
  const clip = atlas.getClip(player.state);
  const frame = clip.frames[Math.min(player.frameIndex, clip.frames.length - 1)];
  if (!frame) return;

  const img = atlas.getFrameImage(frame.file);
  if (!img) return;

  const scale = player.spriteScale;
  const x = Math.round(player.x);
  const y = Math.round(player.y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);

  if (isSelected) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 21, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 26 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const auraColor =
    player.state === 'monk_heal_single' || player.state === 'monk_heal_all'
      ? 'rgba(52, 211, 153, 0.28)'
      : player.state === 'monk_shield_single'
      ? 'rgba(250, 204, 21, 0.28)'
      : player.state === 'monk_buff_damage'
      ? 'rgba(249, 115, 22, 0.3)'
      : player.state === 'monk_revive'
      ? 'rgba(253, 224, 71, 0.38)'
      : null;

  if (auraColor) {
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.ellipse(0, -18, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.scale(player.facing, 1);
  ctx.drawImage(
    img,
    -frame.anchorX * scale,
    -frame.anchorY * scale,
    frame.width * scale,
    frame.height * scale
  );
  ctx.restore();
  ctx.restore();
}

export interface MonkSupportEffect {
  skill: string;
  x: number;
  y: number;
  age: number;
  duration: number;
}

export function renderMonkSupportEffects(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedMonkAtlas,
  effects: readonly MonkSupportEffect[]
): void {
  if (effects.length === 0) return;
  const scale = 0.44;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (const fx of effects) {
    const clip = atlas.getEffectClip(fx.skill);
    if (!clip || clip.frames.length === 0) continue;
    const progress = Math.min(0.999, Math.max(0, fx.age / Math.max(0.01, fx.duration)));
    const frame = clip.frames[Math.floor(progress * clip.frames.length)];
    const img = frame ? atlas.getFrameImage(frame.file) : null;
    if (!frame || !img) continue;

    ctx.globalAlpha = progress > 0.8 ? Math.max(0, (1 - progress) / 0.2) : 1;
    ctx.drawImage(
      img,
      Math.round(fx.x - frame.anchorX * scale),
      Math.round(fx.y - frame.anchorY * scale),
      Math.round(frame.width * scale),
      Math.round(frame.height * scale)
    );
  }

  ctx.restore();
}
