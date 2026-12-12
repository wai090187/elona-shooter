import type { LoadedSpriteAtlas } from './sprite_atlas';
import { getProjectileDefinitions } from './sprite_atlas';
import type { PlayerSnapshot } from './player';

export function renderArcherPlayer(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedSpriteAtlas,
  player: PlayerSnapshot,
  isSelected = false
): void {
  const clip = atlas.getClip(player.state);
  const frame = clip.frames[Math.min(player.frameIndex, clip.frames.length - 1)];
  if (!frame) return;

  const img = atlas.getFrameImage(frame.file);
  if (!img) return;

  const scale = player.spriteScale;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(player.x), Math.round(player.y));

  if (isSelected) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 22, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground shadow directly below archer's stationary center post
  const heightRatio =
    player.y < player.groundY - 2 ? Math.max(0.35, 1 - (player.groundY - player.y) / 140) : 1;
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    player.groundY - player.y + 2,
    24 * scale * heightRatio,
    7 * scale * heightRatio,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Flip horizontally when facing left (-1) so archer defends from the RIGHT side of the corridor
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
    ctx.ellipse(0, -frame.anchorY * scale * 0.5, 18, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brief bow release flash sprite on normal/quick shot release
  if (player.muzzleFlashTimer > 0) {
    const arrowDef = getProjectileDefinitions().arrow;
    const flash = arrowDef?.muzzleFlash;
    if (flash) {
      const flashImg = atlas.getFrameImage(flash.file);
      if (flashImg) {
        const offset = clip.muzzleOffset ?? { x: 48, y: -58 };
        ctx.globalAlpha = Math.min(1, player.muzzleFlashTimer / 0.06);
        ctx.drawImage(
          flashImg,
          (offset.x - 16) * scale,
          (offset.y - flash.anchorY * 0.72) * scale,
          flash.width * scale * 0.72,
          flash.height * scale * 0.72
        );
      }
    }
  }

  ctx.restore();
}
