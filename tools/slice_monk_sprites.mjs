import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SOURCE_PATH = path.join(ROOT, 'public', 'assets', 'aistudio', 'Monk-B_1f0b5d55.png');
const OUT_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'monk_sprites');
const OUT_ANIM_JSON = path.join(ROOT, 'src', 'features', 'player', 'monk_animations.json');

fs.mkdirSync(OUT_SPRITES_DIR, { recursive: true });

function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idatChunks = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    }
    offset += 12 + len;
  }
  if (colorType !== 6) {
    throw new Error(`Expected RGBA PNG (colorType 6), got ${colorType}`);
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = 4;
  const stride = width * bpp + 1;
  const pixels = Buffer.alloc(width * height * bpp);

  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  for (let y = 0; y < height; y++) {
    const filter = raw[y * stride];
    const rowStart = y * stride + 1;
    const outStart = y * width * bpp;
    for (let x = 0; x < width * bpp; x++) {
      const val = raw[rowStart + x];
      const a = x >= bpp ? pixels[outStart + x - bpp] : 0;
      const b = y > 0 ? pixels[outStart - width * bpp + x] : 0;
      const c = x >= bpp && y > 0 ? pixels[outStart - width * bpp + x - bpp] : 0;
      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paeth(a, b, c)) & 0xff;
      pixels[outStart + x] = recon;
    }
  }
  return { width, height, pixels };
}

const { width, height, pixels } = decodePng(SOURCE_PATH);

function tightBounds(x0, y0, x1, y1) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const a = pixels[(y * width + x) * 4 + 3];
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    throw new Error(`Empty region [${x0},${y0}..${x1},${y1}]`);
  }
  return {
    x: minX,
    y: minY,
    w: maxX - minX + 1,
    h: maxY - minY + 1,
    maxX,
    maxY,
  };
}

function computeBodyFootAnchor(box, fallbackGroundY, colCenterX) {
  let maxBootY = -1;
  let sumX = 0;
  let cnt = 0;
  for (let y = box.y; y <= box.maxY; y++) {
    for (let x = box.x; x <= box.maxX; x++) {
      const idx = (y * width + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      const a = pixels[idx + 3];
      if (a > 220 && r < 110 && g < 115 && b < 130) {
        if (y > maxBootY) maxBootY = y;
      }
    }
  }
  const footY = maxBootY > 0 ? maxBootY : fallbackGroundY;
  const bodyTop = Math.max(box.y, footY - 85);
  for (let y = bodyTop; y <= footY; y++) {
    for (let x = box.x; x <= box.maxX; x++) {
      const idx = (y * width + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      const a = pixels[idx + 3];
      if (a > 220 && r < 110 && g < 115 && b < 130) {
        sumX += x;
        cnt++;
      }
    }
  }
  const cx = cnt >= 40 ? Math.round(sumX / cnt) : colCenterX;
  return {
    anchorX: cx - box.x,
    anchorY: footY - box.y,
  };
}

function cropFrame(box, file, anchorX, anchorY) {
  const outPath = path.join(OUT_SPRITES_DIR, file);
  execFileSync('convert', [
    SOURCE_PATH,
    '-crop',
    `${box.w}x${box.h}+${box.x}+${box.y}`,
    '+repage',
    outPath,
  ]);
  return {
    file,
    width: box.w,
    height: box.h,
    anchorX,
    anchorY,
    sourceBox: { x: box.x, y: box.y, w: box.w, h: box.h },
  };
}

function cropCharacterRow(prefix, y0, y1, count, fallbackGroundY, fps, loop, releaseFrame) {
  const colW = width / 8; // 219px grid columns
  const frames = [];
  for (let c = 0; c < count; c++) {
    const x0 = Math.floor(c * colW);
    const x1 = Math.min(width - 1, Math.floor((c + 1) * colW) - 1);
    const box = tightBounds(x0, y0, x1, y1);
    const colCenterX = Math.round(c * colW + 100);
    const anchor = computeBodyFootAnchor(box, fallbackGroundY, colCenterX);
    const file = `${prefix}_${String(c).padStart(2, '0')}.png`;
    frames.push(cropFrame(box, file, anchor.anchorX, anchor.anchorY));
  }
  const clip = { fps, loop, frames };
  if (typeof releaseFrame === 'number') {
    clip.releaseFrame = releaseFrame;
  }
  return clip;
}

function cropEffectRow(prefix, y0, y1, startCol, endCol, fps, anchorRatioY = 0.92) {
  const colW = width / 8;
  const frames = [];
  for (let c = startCol; c <= endCol; c++) {
    const x0 = Math.floor(c * colW);
    const x1 = Math.min(width - 1, Math.floor((c + 1) * colW) - 1);
    const box = tightBounds(x0, y0, x1, y1);
    const idx = c - startCol;
    const file = `${prefix}_${String(idx).padStart(2, '0')}.png`;
    frames.push(
      cropFrame(box, file, Math.round(box.w * 0.5), Math.round(box.h * anchorRatioY))
    );
  }
  return { fps, loop: false, frames };
}

for (const existing of fs.readdirSync(OUT_SPRITES_DIR)) {
  if (existing.endsWith('.png')) {
    fs.unlinkSync(path.join(OUT_SPRITES_DIR, existing));
  }
}

const animations = {
  idle: cropCharacterRow('idle', 0, 290, 8, 245, 7, true),
  move: cropCharacterRow('move', 291, 515, 8, 497, 10, true),
  shoot: cropCharacterRow('shoot', 516, 774, 6, 756, 10, false, 3),
  monk_heal_single: cropCharacterRow('monk_heal_single', 775, 1060, 3, 1024, 8, false, 2),
  hurt: cropCharacterRow('hurt', 1061, 1310, 4, 1281, 10, false),
  death: cropCharacterRow('death', 1311, 1550, 5, 1530, 7, false),
  monk_heal_all: cropCharacterRow('monk_heal_all', 1551, 1812, 3, 1791, 8, false, 2),
  monk_shield_single: cropCharacterRow('monk_shield_single', 1814, 2068, 3, 2062, 8, false, 2),
  monk_buff_damage: cropCharacterRow('monk_buff_damage', 2069, 2335, 3, 2324, 8, false, 2),
};

const effects = {
  monk_heal_single: cropEffectRow('fx_heal_single', 775, 1060, 3, 7, 11, 0.92),
  monk_heal_all: cropEffectRow('fx_heal_all', 1551, 1812, 3, 7, 11, 0.92),
  monk_shield_single: cropEffectRow('fx_shield_single', 1814, 2068, 3, 7, 10, 0.72),
  monk_buff_damage: cropEffectRow('fx_buff_damage', 2069, 2335, 3, 7, 11, 0.92),
};

fs.writeFileSync(
  OUT_ANIM_JSON,
  JSON.stringify(
    {
      sourceSheet: 'public/assets/aistudio/Monk-B_1f0b5d55.png',
      sheetWidth: width,
      sheetHeight: height,
      defaultFacing: 'right',
      animations,
      effects,
    },
    null,
    2
  )
);

const totalFiles = fs.readdirSync(OUT_SPRITES_DIR).filter((f) => f.endsWith('.png')).length;
console.log(`Sliced ${totalFiles} Monk-B sprite PNGs into ${OUT_SPRITES_DIR}`);
console.log(`Wrote metadata to ${OUT_ANIM_JSON}`);
