import type { LoadedMonkAtlas } from './monk_atlas';
import type { PlayerSnapshot } from './player';

export function renderHeroUnderfootBuffEffects(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedMonkAtlas,
  snapshots: readonly PlayerSnapshot[]
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (const snap of snapshots) {
    if (snap.hp <= 0) continue;

    if (snap.activeVisualBuff === 'monk_heal_all') {
      const age = Math.max(0, snap.buffVisualAge ?? 0);
      const pulse = 0.92 + Math.sin(age * 4) * 0.08;
      const rx = 31 * pulse;
      const ry = 10.5 * pulse;

      ctx.save();
      ctx.translate(snap.x, snap.y + 3);
      ctx.scale(1, ry / rx);
      const poolGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
      poolGlow.addColorStop(0, 'rgba(236, 252, 203, 0.56)');
      poolGlow.addColorStop(0.38, 'rgba(163, 230, 53, 0.34)');
      poolGlow.addColorStop(0.75, 'rgba(74, 222, 128, 0.14)');
      poolGlow.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = poolGlow;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const footDots = [
        { ox: -18, oy: 4, phase: 0.1 },
        { ox: -9, oy: 6, phase: 0.4 },
        { ox: 6, oy: 5, phase: 0.7 },
        { ox: 17, oy: 3, phase: 0.9 },
        { ox: 12, oy: 1, phase: 0.25 },
      ];
      for (const dot of footDots) {
        const flicker = 0.45 + 0.45 * Math.sin(age * 4.5 + dot.phase * Math.PI * 2);
        ctx.fillStyle = `rgba(217, 249, 157, ${flicker.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(snap.x + dot.ox, snap.y + dot.oy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }

    if (snap.activeVisualBuff !== 'monk_buff_damage') continue;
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
