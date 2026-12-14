import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SOURCE_PATH = path.join(ROOT, 'public', 'assets', 'aistudio', 'Wizard-B_252000c7.png');
const OUT_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'mage_sprites');
const OUT_ANIM_JSON = path.join(ROOT, 'src', 'features', 'player', 'mage_animations.json');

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

function tightBounds(x0, y0, x1, y1, minAlpha = 10) {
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

function computeBodyFootAnchor(box, fallbackGroundY, colCenterX) {
  // Wizard robe/boots are dark slate-navy (low R, G, B and high alpha)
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
      if (a > 220 && r < 110 && g < 115 && b < 135) {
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
      if (a > 220 && r < 110 && g < 115 && b < 135) {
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

function cropBox(box, file, anchorX, anchorY) {
  execFileSync('convert', [
    SOURCE_PATH,
    '-crop',
    `${box.w}x${box.h}+${box.x}+${box.y}`,
    '+repage',
    path.join(OUT_SPRITES_DIR, file),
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

function cropCols(prefix, y0, y1, colIndices, fallbackGroundY, fps, loop, releaseFrame, customCols = {}) {
  const colW = width / 8; // 219
  const frames = [];
  colIndices.forEach((c, idx) => {
    const xRange = customCols[c] ?? [Math.floor(c * colW), Math.min(width - 1, Math.floor((c + 1) * colW) - 1)];
    const box = tightBounds(xRange[0], y0, xRange[1], y1);
    const colCenterX = Math.round(c * colW + 105);
    const anchor = computeBodyFootAnchor(box, fallbackGroundY, colCenterX);
    const file = `${prefix}_${String(idx).padStart(2, '0')}.png`;
    frames.push(cropBox(box, file, anchor.anchorX, anchor.anchorY));
  });
  const clip = { fps, loop, frames };
  if (typeof releaseFrame === 'number') {
    clip.releaseFrame = releaseFrame;
  }
  return clip;
}

function cropFxRegions(prefix, regions, fps, anchorRatioY = 0.85, loop = false) {
  const frames = regions.map(([x0, y0, x1, y1], idx) => {
    const box = tightBounds(x0, y0, x1, y1);
    const file = `${prefix}_${String(idx).padStart(2, '0')}.png`;
    return cropBox(box, file, Math.round(box.w * 0.5), Math.round(box.h * anchorRatioY));
  });
  return { fps, loop, frames };
}

for (const existing of fs.readdirSync(OUT_SPRITES_DIR)) {
  if (existing.endsWith('.png')) {
    fs.unlinkSync(path.join(OUT_SPRITES_DIR, existing));
  }
}

const animations = {
  idle: cropCols('idle', 20, 215, [0, 1, 2, 3, 4, 5], 204, 8, true),
  move: cropCols('move', 230, 425, [0, 1, 2, 3, 4, 5, 6, 7], 413, 11, true),
  jump: cropCols('jump', 440, 638, [0, 1, 2, 3, 4, 5], 627, 10, false),
  shoot: cropCols('shoot', 655, 848, [0, 1, 2, 3, 4, 5, 6], 836, 13, false, 5),
  mage_beam: cropCols(
    'mage_beam',
    865,
    1058,
    [0, 1, 2, 3, 4, 5],
    1048,
    10,
    false,
    4,
    { 5: [1095, 1272] }
  ),
  mage_lightning_chain: cropCols(
    'mage_lightning_chain',
    1065,
    1280,
    [0, 1, 2, 3, 4, 7],
    1264,
    9,
    false,
    4
  ),
  mage_frozen: cropCols(
    'mage_frozen',
    1282,
    1490,
    [0, 1, 2, 3, 7],
    1476,
    9,
    false,
    3
  ),
  mage_flame: cropCols(
    'mage_flame',
    1718,
    1920,
    [0, 1, 2],
    1908,
    9,
    false,
    2
  ),
  mage_lightning_strike: cropCols(
    'mage_lightning_strike',
    1491,
    1705,
    [0, 1, 2, 6],
    1687,
    8,
    false,
    2
  ),
  hurt: cropCols('hurt', 1930, 2125, [0, 1, 2, 3], 2111, 10, false),
  death: cropCols('death', 2135, 2325, [0, 1, 2, 3, 4], 2314, 8, false),
};

const effects = {
  mage_bolt: cropFxRegions('fx_mage_bolt', [[1533, 665, 1745, 837]], 10, 0.5, true),
  mage_beam: cropFxRegions('fx_mage_beam', [[1268, 875, 1605, 1050]], 10, 0.5, true),
  mage_lightning_chain: cropFxRegions(
    'fx_mage_lightning_chain',
    [
      [1095, 1068, 1313, 1278],
      [1314, 1068, 1532, 1278],
    ],
    12,
    0.5,
    true
  ),
  mage_frozen: cropFxRegions(
    'fx_mage_frozen',
    [
      [879, 1282, 1094, 1488],
      [1095, 1282, 1313, 1488],
      [1314, 1282, 1532, 1488],
    ],
    9,
    0.92,
    false
  ),
  mage_flame: cropFxRegions(
    'fx_mage_flame',
    [
      [660, 1720, 875, 1918],
      [878, 1720, 1092, 1918],
      [1096, 1720, 1310, 1918],
      [1315, 1720, 1528, 1918],
      [1535, 1720, 1742, 1918],
    ],
    10,
    0.9,
    true
  ),
  mage_lightning_strike: cropFxRegions(
    'fx_mage_lightning_strike',
    [
      [657, 1491, 875, 1695],
      [876, 1491, 1094, 1695],
      [1095, 1491, 1313, 1695],
      [1536, 1491, 1745, 1695],
    ],
    12,
    0.92,
    false
  ),
};

fs.writeFileSync(
  OUT_ANIM_JSON,
  JSON.stringify(
    {
      sourceSheet: 'public/assets/aistudio/Wizard-B_252000c7.png',
      sheetWidth: width,
      sheetHeight: height,
      defaultFacing: 'right',
      animations,
      effects,
    },
    null,
    2
  ) + '\n'
);

const totalFiles = fs.readdirSync(OUT_SPRITES_DIR).filter((f) => f.endsWith('.png')).length;
console.log(`Sliced ${totalFiles} Mage sprite PNGs into ${OUT_SPRITES_DIR}`);
