import type { LoadedGunnerAtlas } from './gunner_atlas';
import type { PlayerSnapshot } from './player';

export function renderGunnerPlayer(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedGunnerAtlas,
  player: PlayerSnapshot,
  isSelected = false
): void {
  const clip = atlas.getClip(player.state);
  const frame = clip.frames[Math.min(player.frameIndex, clip.frames.length - 1)];
  if (!frame) return;

  const img = atlas.getFrameImage(frame.file);
  if (!img) return;

  const scale = player.spriteScale;
  const x = Math.round(player.x + player.recoilOffsetX);
  const y = Math.round(player.y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);

  // Selection highlight ring under stationary feet
  if (isSelected) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-player.recoilOffsetX, 3, 22, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground shadow below Gunner
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 24 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Recoil dust puff when firing Recoil Piercer
  if (player.recoilOffsetX > 4 && player.hp > 0) {
    ctx.fillStyle = `rgba(203, 213, 225, ${Math.min(0.65, player.recoilOffsetX / 18)})`;
    ctx.beginPath();
    ctx.arc(14, -4, 7, 0, Math.PI * 2);
    ctx.arc(21, -7, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mirror horizontally when facing left (-1) since source sheet faces right (+1)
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

  // Reload progress bar above Gunner
  if (player.reloadRemaining > 0 && player.hp > 0) {
    const prog = 1 - player.reloadRemaining / Math.max(0.1, player.reloadTotal);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(-18, -74, 36, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-17, -73, 34 * prog, 3);
  }

  ctx.restore();
}
