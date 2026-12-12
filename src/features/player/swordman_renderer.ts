import type { LoadedSwordmanAtlas } from './swordman_atlas';
import type { PlayerSnapshot } from './player';

export function renderSwordmanPlayer(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedSwordmanAtlas,
  player: PlayerSnapshot,
  isSelected = false
): void {
  const clip = atlas.getClip(player.state);
  const frame = clip.frames[Math.min(player.frameIndex, clip.frames.length - 1)];
  if (!frame) return;

  const img = atlas.getFrameImage(frame.file);
  if (!img) return;

  const scale = player.spriteScale * (player.state === 'sword_tornado' ? 1.22 : 1);
  const x = Math.round(player.x);
  const y = Math.round(player.y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);

  if (isSelected) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 22, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const heightRatio =
    player.y < player.groundY - 2 ? Math.max(0.35, 1 - (player.groundY - player.y) / 140) : 1;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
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
    ctx.ellipse(0, -frame.anchorY * scale * 0.5, 18, 25, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}
