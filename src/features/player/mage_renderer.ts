import type { LoadedMageAtlas } from './mage_atlas';
import type { PlayerSnapshot } from './player';

export function renderMagePlayer(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedMageAtlas,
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
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 22, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const isChanneling =
    (player.castTotal ?? 0) > 0 && (player.castRemaining ?? 0) > 0 && player.hp > 0;
  const castProg = isChanneling
    ? Math.max(
        0,
        Math.min(1, 1 - (player.castRemaining ?? 0) / Math.max(0.1, player.castTotal ?? 1))
      )
    : 0;
  const isChainCyanPhase = player.state === 'mage_lightning_chain' && castProg >= 0.48;

  if (isChanneling) {
    const pulse = 0.6 + 0.4 * Math.sin(Date.now() * 0.014);
    ctx.strokeStyle =
      player.state === 'mage_frozen'
        ? `rgba(103, 232, 249, ${pulse})`
        : player.state === 'mage_lightning_strike'
        ? `rgba(250, 204, 21, ${pulse})`
        : player.state === 'mage_lightning_chain'
        ? isChainCyanPhase
          ? `rgba(56, 189, 248, ${pulse})`
          : `rgba(253, 224, 71, ${pulse})`
        : `rgba(125, 211, 252, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 25, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (player.state === 'mage_lightning_chain') {
      const sparkStep = Math.floor(Date.now() * 0.022);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = isChainCyanPhase
        ? 'rgba(125, 211, 252, 0.85)'
        : 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const angle = ((sparkStep + i * 2) * 1.9) % (Math.PI * 2);
        const sx = Math.cos(angle) * (14 + (i % 2) * 8);
        const sy = -36 - Math.sin(angle) * 18;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(angle + 0.8) * 10, sy - 7);
        ctx.lineTo(sx + Math.cos(angle - 0.5) * 15, sy - 14);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Mirror horizontally when facing left (-1) since Wizard-B source sheet faces right (+1)
  ctx.save();
  ctx.scale(player.facing, 1);
  ctx.drawImage(
    img,
    -frame.anchorX * scale,
    -frame.anchorY * scale,
    frame.width * scale,
    frame.height * scale
  );
  if (player.hitFlashTimer > 0 && player.hp > 0) {
    const flashAlpha = Math.min(0.55, (player.hitFlashTimer / 0.14) * 0.55);
    ctx.fillStyle = `rgba(248, 113, 113, ${flashAlpha})`;
    ctx.beginPath();
    ctx.ellipse(0, -frame.anchorY * scale * 0.5, 18, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Cast time progress bar above Mage while channeling Skill 2 / 3 / 4 / 5
  if (isChanneling) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(-20, -80, 40, 6);
    ctx.fillStyle =
      player.state === 'mage_frozen'
        ? '#67e8f9'
        : player.state === 'mage_lightning_strike'
        ? '#facc15'
        : player.state === 'mage_lightning_chain'
        ? isChainCyanPhase
          ? '#38bdf8'
          : '#fde047'
        : '#38bdf8';
    ctx.fillRect(-19, -79, 38 * castProg, 4);
  }

  ctx.restore();
}
