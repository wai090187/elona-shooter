import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SOURCE_PATH = path.join(ROOT, 'public', 'assets', 'aistudio', 'Paladin_15675c13.png');
const OUT_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'paladin_sprites');
const OUT_ANIM_JSON = path.join(ROOT, 'src', 'features', 'player', 'paladin_animations.json');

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

function computeBodyFootAnchor(box, fixedGroundY) {
  let footSumX = 0;
  let footCnt = 0;
  const footTop = Math.max(box.y, fixedGroundY - 8);
  const footBottom = Math.min(box.maxY, fixedGroundY + 2);
  for (let y = footTop; y <= footBottom; y++) {
    for (let x = box.x; x <= box.maxX; x++) {
      const idx = (y * width + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      const a = pixels[idx + 3];
      if (a > 200 && r < 65 && g < 65 && b < 80) {
        footSumX += x;
        footCnt++;
      }
    }
  }

  let cx;
  if (footCnt >= 150) {
    cx = Math.round(footSumX / footCnt);
  } else {
    let sumX = 0;
    let cnt = 0;
    const torsoTop = Math.max(box.y, fixedGroundY - 95);
    const torsoBottom = Math.min(box.maxY, fixedGroundY - 4);
    for (let y = torsoTop; y <= torsoBottom; y++) {
      for (let x = box.x; x <= box.maxX; x++) {
        const idx = (y * width + x) * 4;
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        const a = pixels[idx + 3];
        if (a > 220 && r < 115 && g < 125 && b > r + 8) {
          sumX += x;
          cnt++;
        }
      }
    }
    if (cnt >= 45) {
      cx = Math.round(sumX / cnt);
    } else {
      let gSumX = 0;
      let gCnt = 0;
      const scanMaxX = Math.min(box.maxX, box.x + 175);
      for (let y = torsoTop; y <= torsoBottom; y++) {
        for (let x = box.x; x <= scanMaxX; x++) {
          const idx = (y * width + x) * 4;
          if (pixels[idx + 3] > 235) {
            gSumX += x;
            gCnt++;
          }
        }
      }
      cx = gCnt > 0 ? Math.round(gSumX / gCnt) : Math.round((box.x + box.maxX) * 0.5);
    }
  }

  return {
    anchorX: Math.max(8, Math.min(box.w - 8, cx - box.x)),
    anchorY: fixedGroundY - box.y,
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

function cropRegions(prefix, y0, y1, xRanges, fixedGroundY, fps, loop, releaseFrame) {
  const frames = xRanges.map(([rx0, rx1], idx) => {
    const box = tightBounds(rx0, y0, rx1, y1);
    const anchor = computeBodyFootAnchor(box, fixedGroundY);
    const file = `${prefix}_${String(idx).padStart(2, '0')}.png`;
    return cropBox(box, file, anchor.anchorX, anchor.anchorY);
  });
  const clip = { fps, loop, frames };
  if (typeof releaseFrame === 'number') {
    clip.releaseFrame = releaseFrame;
  }
  return clip;
}

function cropFxRegions(prefix, y0, y1, xRanges, fps, anchorRatioY = 0.88, loop = false) {
  const frames = xRanges.map(([rx0, rx1], idx) => {
    const box = tightBounds(rx0, y0, rx1, y1);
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
  idle: cropRegions(
    'idle',
    45,
    182,
    [
      [35, 165],
      [230, 360],
      [425, 555],
      [620, 750],
      [815, 945],
      [1010, 1140],
    ],
    178,
    8,
    true
  ),
  move: cropRegions(
    'move',
    250,
    376,
    [
      [25, 175],
      [220, 370],
      [415, 565],
      [610, 760],
      [805, 970],
      [1000, 1160],
      [1195, 1345],
      [1390, 1550],
    ],
    372,
    12,
    true
  ),
  jump: cropRegions(
    'jump',
    394,
    568,
    [
      [35, 145],
      [225, 338],
      [405, 535],
      [600, 730],
      [800, 925],
      [1005, 1120],
    ],
    565,
    10,
    false
  ),
  shoot: cropRegions(
    'shoot',
    605,
    768,
    [
      [8, 165],
      [228, 345],
      [418, 598],
      [615, 778],
      [790, 925],
      [1000, 1120],
    ],
    758,
    13,
    false,
    2
  ),
  hurt: cropRegions(
    'hurt',
    1018,
    1145,
    [
      [40, 172],
      [235, 368],
      [430, 570],
      [625, 750],
    ],
    1140,
    10,
    false
  ),
  death: cropRegions(
    'death',
    1184,
    1322,
    [
      [35, 188],
      [220, 382],
      [418, 582],
      [614, 762],
    ],
    1314,
    8,
    false
  ),
  pala_earth_wave: cropRegions(
    'pala_earth_wave',
    1370,
    1532,
    [
      [18, 142],
      [202, 380],
      [388, 582],
    ],
    1506,
    10,
    false,
    2
  ),
  pala_shield: cropRegions(
    'pala_shield',
    1562,
    1740,
    [
      [8, 190],
      [208, 370],
      [398, 575],
      [585, 775],
      [778, 975],
      [982, 1162],
      [1168, 1362],
      [1366, 1558],
    ],
    1719,
    11,
    false,
    4
  ),
  pala_shield_bash: cropRegions(
    'pala_shield_bash',
    1762,
    1914,
    [
      [20, 175],
      [212, 372],
      [392, 566],
      [568, 780],
      [792, 1156],
      [1205, 1352],
    ],
    1900,
    13,
    false,
    4
  ),
  pala_holy_jump: cropRegions(
    'pala_holy_jump',
    1942,
    2122,
    [
      [15, 168],
      [222, 338],
      [418, 538],
      [586, 772],
      [775, 974],
      [1204, 1350],
    ],
    2102,
    11,
    false,
    4
  ),
  pala_immortal: cropRegions(
    'pala_immortal',
    2136,
    2335,
    [
      [15, 178],
      [196, 386],
      [396, 575],
      [578, 780],
      [782, 968],
      [972, 1170],
      [1198, 1358],
      [1392, 1552],
    ],
    2316,
    10,
    false,
    3
  ),
};

const effects = {
  pala_earth_wave: cropFxRegions(
    'fx_pala_earth_wave',
    1370,
    1532,
    [
      [584, 775],
      [778, 972],
      [974, 1168],
      [1170, 1362],
      [1363, 1556],
      [1558, 1751],
    ],
    12,
    0.84,
    false
  ),
  pala_holy_jump: cropFxRegions(
    'fx_pala_holy_jump',
    1942,
    2122,
    [[976, 1170]],
    10,
    0.85,
    false
  ),
};

fs.writeFileSync(
  OUT_ANIM_JSON,
  JSON.stringify(
    {
      sourceSheet: 'public/assets/aistudio/Paladin_15675c13.png',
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
console.log(`Sliced ${totalFiles} Paladin sprite PNGs into ${OUT_SPRITES_DIR}`);
