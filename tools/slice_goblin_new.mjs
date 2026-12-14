import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SOURCE_PATH = path.join(ROOT, 'public', 'assets', 'aistudio', 'Goblin_230bb582.png');
const OUT_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'enemies', 'goblin', 'sprites');
const OUT_ANIM_JSON = path.join(ROOT, 'src', 'features', 'enemies', 'goblin', 'animations.json');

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
      pixels[outStart + x] =
        filter === 1
          ? (val + a) & 0xff
          : filter === 2
          ? (val + b) & 0xff
          : filter === 3
          ? (val + ((a + b) >> 1)) & 0xff
          : filter === 4
          ? (val + paeth(a, b, c)) & 0xff
          : val;
    }
  }
  return { width, height, pixels };
}

const { width, height, pixels } = decodePng(SOURCE_PATH);

function tightBounds(x0, y0, x1, y1, minAlpha = 8) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (pixels[(y * width + x) * 4 + 3] > minAlpha) {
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
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, maxX, maxY };
}

function computeFootCentroidX(box) {
  const footTop = Math.max(box.y, box.maxY - Math.round(box.h * 0.34));
  let sumX = 0;
  let cnt = 0;
  for (let y = footTop; y <= box.maxY; y++) {
    for (let x = box.x; x <= box.maxX; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 60) {
        sumX += x;
        cnt++;
      }
    }
  }
  return cnt >= 12 ? Math.round(sumX / cnt) - box.x : Math.round(box.w / 2);
}

function cropRow(prefix, rowIdx, count, fps, loop, extra = {}) {
  const cellW = width / 8; // 320
  const cellH = height / 5; // 320
  const y0 = Math.floor(rowIdx * cellH);
  const y1 = Math.min(height - 1, Math.floor((rowIdx + 1) * cellH) - 1);
  const minAlpha = extra.minAlpha ?? 8;
  const frames = [];
  for (let c = 0; c < count; c++) {
    const x0 = Math.floor(c * cellW);
    const x1 = Math.min(width - 1, Math.floor((c + 1) * cellW) - 1);
    const box = tightBounds(x0, y0, x1, y1, minAlpha);
    const file = `${prefix}_${String(c).padStart(2, '0')}.png`;
    execFileSync('convert', [
      SOURCE_PATH,
      '-crop',
      `${box.w}x${box.h}+${box.x}+${box.y}`,
      '+repage',
      path.join(OUT_SPRITES_DIR, file),
    ]);
    const anchorX =
      extra.xMode === 'center' ? Math.round(box.w / 2) : computeFootCentroidX(box);
    const anchorY =
      typeof extra.fixedGroundY === 'number' ? extra.fixedGroundY - box.y : box.h;
    frames.push({
      file,
      width: box.w,
      height: box.h,
      anchorX,
      anchorY,
    });
  }
  const clip = { fps, loop, frames };
  if (typeof extra.releaseFrame === 'number') {
    clip.releaseFrame = extra.releaseFrame;
  }
  return clip;
}

for (const existing of fs.readdirSync(OUT_SPRITES_DIR)) {
  if (existing.endsWith('.png')) {
    fs.unlinkSync(path.join(OUT_SPRITES_DIR, existing));
  }
}

const animations = {
  move: cropRow('move', 0, 8, 12, true),
  stealth: cropRow('stealth', 1, 4, 10, false, { minAlpha: 4, fixedGroundY: 620 }),
  attack: cropRow('attack', 2, 6, 11, false, { releaseFrame: 3 }),
  hurt: cropRow('hurt', 3, 6, 11, false),
  death: cropRow('death', 4, 6, 10, false, { xMode: 'center' }),
};

fs.writeFileSync(OUT_ANIM_JSON, JSON.stringify(animations, null, 2) + '\n');
console.log(`Sliced Goblin_230bb582.png (${width}x${height}) into ${OUT_SPRITES_DIR}`);
