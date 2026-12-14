import type { LoadedPaladinAtlas } from './paladin_atlas';
import type { PlayerSnapshot } from './player';

function drawHexagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function renderPaladinPlayer(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedPaladinAtlas,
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
  const isImmortal = (player.invulnerableRemaining ?? 0) > 0 && player.hp > 0;
  const hasDrShield = (player.damageReductionRemaining ?? 0) > 0 && player.hp > 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);

  if (isSelected) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 24, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const heightRatio =
    player.y < player.groundY - 2 ? Math.max(0.35, 1 - (player.groundY - player.y) / 140) : 1;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    player.groundY - player.y + 2,
    30 * scale * heightRatio,
    9 * scale * heightRatio,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  if (isImmortal) {
    const pulse = 0.8 + 0.2 * Math.sin(Date.now() * 0.012);
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.88 * pulse})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 28, 9, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 249, 195, ${0.72 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -frame.anchorY * scale * 0.86, 12, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.scale(player.facing, 1);
  if (isImmortal && player.state !== 'pala_immortal') {
    ctx.filter = 'sepia(0.82) saturate(2.45) brightness(1.16) hue-rotate(-8deg)';
  }
  ctx.drawImage(
    img,
    -frame.anchorX * scale,
    -frame.anchorY * scale,
    frame.width * scale,
    frame.height * scale
  );
  ctx.filter = 'none';

  if (player.hitFlashTimer > 0 && player.hp > 0) {
    const flashAlpha = Math.min(0.55, (player.hitFlashTimer / 0.14) * 0.55);
    ctx.fillStyle = `rgba(248, 113, 113, ${flashAlpha})`;
    ctx.beginPath();
    ctx.ellipse(0, -frame.anchorY * scale * 0.5, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle cyan-gold hexagonal Holy Aegis barrier matching Row 8 sprite art
  if (hasDrShield && player.state !== 'pala_shield') {
    const pulse = 0.72 + 0.28 * Math.sin(Date.now() * 0.009);
    const cy = -34;
    const hexGrad = ctx.createRadialGradient(0, cy, 12, 0, cy, 38);
    hexGrad.addColorStop(0, 'rgba(56, 189, 248, 0.02)');
    hexGrad.addColorStop(0.72, `rgba(125, 211, 252, ${0.14 * pulse})`);
    hexGrad.addColorStop(1, `rgba(250, 204, 21, ${0.22 * pulse})`);
    ctx.fillStyle = hexGrad;
    drawHexagon(ctx, 0, cy, 36);
    ctx.fill();

    ctx.strokeStyle = `rgba(125, 211, 252, ${0.68 * pulse})`;
    ctx.lineWidth = 1.8;
    drawHexagon(ctx, 0, cy, 36);
    ctx.stroke();

    ctx.strokeStyle = `rgba(253, 224, 71, ${0.52 * pulse})`;
    ctx.lineWidth = 1.2;
    drawHexagon(ctx, 0, cy, 31);
    ctx.stroke();
  }

  if (isImmortal) {
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(
      `IMMORTAL ${(player.invulnerableRemaining ?? 0).toFixed(1)}s`,
      0,
      -frame.anchorY * scale * 0.92 - 6
    );
  }

  ctx.restore();
}
