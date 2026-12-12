import type { LoadedMonkAtlas } from './monk_atlas';
import type { PlayerSnapshot } from './player';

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
    const frameIndex = Math.floor(progress * clip.frames.length);
    const frame = clip.frames[frameIndex];
    if (!frame) continue;

    const img = atlas.getFrameImage(frame.file);
    if (!img) continue;

    const fadeOut = progress > 0.8 ? Math.max(0, (1 - progress) / 0.2) : 1;
    ctx.globalAlpha = fadeOut;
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

export function renderHeroUnderfootBuffEffects(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedMonkAtlas,
  snapshots: readonly PlayerSnapshot[]
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (const snap of snapshots) {
    if (snap.hp <= 0 || snap.activeVisualBuff !== 'monk_buff_damage') continue;

    const clip = atlas.getEffectClip('monk_buff_damage');
    if (!clip || clip.frames.length === 0) continue;

    const age = Math.max(0, snap.buffVisualAge ?? 0);
    const footFrame = clip.frames[clip.frames.length - 1];
    const img = footFrame ? atlas.getFrameImage(footFrame.file) : null;
    if (!footFrame || !img) continue;

    const pulse = 1 + Math.sin(age * 7) * 0.04;
    const scaleX = 0.36 * pulse;
    const scaleY = 0.28 * pulse;

    const glow = ctx.createRadialGradient(snap.x, snap.y + 2, 4, snap.x, snap.y + 2, 30 * pulse);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
    glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(snap.x, snap.y + 2, 30 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.86 + Math.sin(age * 9) * 0.1;
    ctx.drawImage(
      img,
      Math.round(snap.x - footFrame.anchorX * scaleX),
      Math.round(snap.y + 5 - footFrame.anchorY * scaleY),
      Math.round(footFrame.width * scaleX),
      Math.round(footFrame.height * scaleY)
    );
  }

  ctx.restore();
}

export function renderHeroBuffEffects(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedMonkAtlas,
  snapshots: readonly PlayerSnapshot[]
): void {
  const scale = 0.4;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (const snap of snapshots) {
    if (
      snap.hp <= 0 ||
      !snap.activeVisualBuff ||
      snap.activeVisualBuff === 'monk_buff_damage'
    ) {
      continue;
    }

    const clip = atlas.getEffectClip(snap.activeVisualBuff);
    if (!clip || clip.frames.length === 0) continue;

    const age = Math.max(0, snap.buffVisualAge ?? 0);
    const loopIndices =
      snap.activeVisualBuff === 'monk_shield_single'
        ? [1, 2, 3, 4].filter((idx) => idx < clip.frames.length)
        : [0, 1, 2, 3].filter((idx) => idx < clip.frames.length);
    const sequence = loopIndices.length > 0 ? loopIndices : [0];
    const framePos =
      age < 0.1
        ? 0
        : sequence[Math.floor((age - 0.1) * 7) % sequence.length];
    const frame = clip.frames[framePos];
    if (!frame) continue;

    const img = atlas.getFrameImage(frame.file);
    if (!img) continue;

    ctx.globalAlpha = snap.activeVisualBuff === 'monk_shield_single' ? 0.68 : 0.72;
    ctx.drawImage(
      img,
      Math.round(snap.x - frame.anchorX * scale),
      Math.round(snap.y - frame.anchorY * scale),
      Math.round(frame.width * scale),
      Math.round(frame.height * scale)
    );
  }

  ctx.restore();
}
