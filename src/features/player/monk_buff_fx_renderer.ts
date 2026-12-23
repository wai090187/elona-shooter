import type { LoadedMonkAtlas } from './monk_atlas';
import type { PlayerSnapshot } from './player';

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  alpha: number
): void {
  if (alpha <= 0.02 || size <= 0.5) return;
  const glow = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, size * 1.4);
  glow.addColorStop(0, `rgba(236, 252, 203, ${(alpha * 0.75).toFixed(2)})`);
  glow.addColorStop(0.5, `rgba(163, 230, 53, ${(alpha * 0.4).toFixed(2)})`);
  glow.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 1.4, 0, Math.PI * 2);
  ctx.fill();

  const arm = size;
  const waist = Math.max(0.8, size * 0.22);
  ctx.fillStyle = `rgba(236, 252, 203, ${Math.min(1, alpha * 1.05).toFixed(2)})`;
  ctx.beginPath();
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx + waist, cy - waist);
  ctx.lineTo(cx + arm, cy);
  ctx.lineTo(cx + waist, cy + waist);
  ctx.lineTo(cx, cy + arm);
  ctx.lineTo(cx - waist, cy + waist);
  ctx.lineTo(cx - arm, cy);
  ctx.lineTo(cx - waist, cy - waist);
  ctx.closePath();
  ctx.fill();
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
    if (snap.hp <= 0 || !snap.activeVisualBuff || snap.activeVisualBuff === 'monk_buff_damage') {
      continue;
    }

    const age = Math.max(0, snap.buffVisualAge ?? 0);
    if (snap.activeVisualBuff === 'monk_heal_all') {
      const stars = [
        { ox: -13, phase: 0.05, size: 4.4, rise: 24 },
        { ox: 11, phase: 0.38, size: 5.0, rise: 28 },
        { ox: -3, phase: 0.72, size: 3.8, rise: 22 },
      ];
      for (const s of stars) {
        const cycle = (age * 0.72 + s.phase) % 1;
        const starAlpha = Math.sin(cycle * Math.PI) * 0.92;
        const sx = snap.x + s.ox + Math.sin(age * 2 + s.phase * 6) * 2;
        drawFourPointStar(ctx, sx, snap.y - 3 - cycle * s.rise, s.size, starAlpha);
      }
      for (let i = 0; i < 4; i++) {
        const cycle = (age * 0.85 + i * 0.25) % 1;
        const ma = Math.sin(cycle * Math.PI) * 0.65;
        if (ma <= 0.02) continue;
        ctx.fillStyle = `rgba(190, 242, 100, ${ma.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(snap.x + Math.sin(age * 2.4 + i * 1.9) * 16, snap.y + 1 - cycle * 26, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }

    const clip = atlas.getEffectClip(snap.activeVisualBuff);
    if (!clip || clip.frames.length === 0) continue;

    const loopIndices = (
      snap.activeVisualBuff === 'monk_shield_single' ? [1, 2, 3, 4] : [0, 1, 2, 3]
    ).filter((idx) => idx < clip.frames.length);
    const sequence = loopIndices.length > 0 ? loopIndices : [0];
    const framePos = age < 0.1 ? 0 : sequence[Math.floor((age - 0.1) * 7) % sequence.length];
    const frame = clip.frames[framePos];
    const img = frame ? atlas.getFrameImage(frame.file) : null;
    if (!frame || !img) continue;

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
