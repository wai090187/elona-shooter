import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  let offset = 8;
  let width = 0;
  let height = 0;
  const idatChunks = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    }
    offset += 12 + len;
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

function tightBounds(png, x0, y0, x1, y1) {
  let minX = png.width;
  let minY = png.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (png.pixels[(y * png.width + x) * 4 + 3] > 15) {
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

function cropSprite(sourcePath, png, outDir, fileName, region, anchorMode = 'bottom') {
  const box = tightBounds(png, region[0], region[1], region[2], region[3]);
  const outPath = path.join(outDir, fileName);
  execFileSync('convert', [
    sourcePath,
    '-crop',
    `${box.w}x${box.h}+${box.x}+${box.y}`,
    '+repage',
    outPath,
  ]);
  return {
    file: fileName,
    width: box.w,
    height: box.h,
    anchorX: Math.round(box.w / 2),
    anchorY: anchorMode === 'bottom' ? box.h : Math.round(box.h / 2),
  };
}

// =======================================
// 1. Slice WHITE BEAR
// =======================================
const bearSource = path.join(ROOT, 'art_source', 'white_bear_sheet.png');
const bearPng = decodePng(bearSource);
const bearSpritesDir = path.join(ROOT, 'src', 'features', 'enemies', 'white_bear', 'sprites');
fs.mkdirSync(bearSpritesDir, { recursive: true });
for (const f of fs.readdirSync(bearSpritesDir)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(bearSpritesDir, f));
}

const bearAnimations = {
  move: {
    fps: 9,
    loop: true,
    frames: [
      [8, 158, 286, 380],
      [296, 158, 580, 380],
      [596, 158, 872, 380],
      [888, 158, 1164, 380],
      [1170, 158, 1456, 380],
      [1472, 158, 1748, 380],
      [1764, 158, 2040, 380],
      [2056, 158, 2332, 380],
    ].map((r, i) =>
      cropSprite(bearSource, bearPng, bearSpritesDir, `move_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  attack: {
    fps: 8,
    loop: false,
    frames: [
      [40, 486, 342, 854],
      [432, 486, 700, 854],
      [806, 486, 1146, 854],
      [1190, 486, 1520, 854],
      [1580, 486, 1922, 854],
      [1982, 486, 2268, 854],
    ].map((r, i) =>
      cropSprite(bearSource, bearPng, bearSpritesDir, `attack_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  hurt: {
    fps: 9,
    loop: false,
    frames: [
      [68, 916, 316, 1292],
      [422, 916, 745, 1292],
      [824, 916, 1118, 1292],
      [1198, 916, 1520, 1292],
    ].map((r, i) =>
      cropSprite(bearSource, bearPng, bearSpritesDir, `hurt_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  death: {
    fps: 7,
    loop: false,
    frames: [
      [48, 1380, 380, 1712],
      [468, 1380, 826, 1712],
      [906, 1380, 1300, 1712],
      [1362, 1380, 1785, 1712],
      [1855, 1380, 2288, 1712],
    ].map((r, i) =>
      cropSprite(bearSource, bearPng, bearSpritesDir, `death_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
};

fs.writeFileSync(
  path.join(ROOT, 'src', 'features', 'enemies', 'white_bear', 'animations.json'),
  JSON.stringify(bearAnimations, null, 2)
);

// =======================================
// 2. Slice SLIME BOSS (Melee only — omit ranged projectiles & beam row)
// =======================================
const bossSource = path.join(ROOT, 'art_source', 'slime_boss_sheet.png');
const bossPng = decodePng(bossSource);
const bossSpritesDir = path.join(ROOT, 'src', 'features', 'bosses', 'slime_boss', 'sprites');
fs.mkdirSync(bossSpritesDir, { recursive: true });
for (const f of fs.readdirSync(bossSpritesDir)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(bossSpritesDir, f));
}

const bossAnimations = {
  // Row 1: Hovering Movement (4 frames, excluding shadow strip below y=645)
  move: {
    fps: 7,
    loop: true,
    frames: [
      [40, 418, 366, 646],
      [368, 418, 742, 646],
      [778, 418, 1174, 646],
      [1186, 418, 1624, 646],
    ].map((r, i) =>
      cropSprite(bossSource, bossPng, bossSpritesDir, `move_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  // Row 2: Melee tentacle windup & body slam (cols 0, 1, 3 only — drop ranged glob cols 2 & 4 and beam row 3!)
  attack: {
    fps: 6,
    loop: false,
    releaseFrame: 2,
    frames: [
      [30, 822, 338, 1038],
      [350, 822, 666, 1038],
      [1032, 822, 1352, 1038],
    ].map((r, i) =>
      cropSprite(bossSource, bossPng, bossSpritesDir, `attack_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  // Row 4: Hurt/Damaged Reaction (4 frames)
  hurt: {
    fps: 9,
    loop: false,
    frames: [
      [45, 1588, 378, 1865],
      [450, 1588, 784, 1865],
      [846, 1588, 1188, 1865],
      [1240, 1588, 1582, 1865],
    ].map((r, i) =>
      cropSprite(bossSource, bossPng, bossSpritesDir, `hurt_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  // Row 5: Defeated/Death Sequence (4 frames)
  death: {
    fps: 6,
    loop: false,
    frames: [
      [52, 2176, 384, 2412],
      [454, 2176, 784, 2412],
      [824, 2176, 1218, 2412],
      [1248, 2176, 1608, 2412],
    ].map((r, i) =>
      cropSprite(bossSource, bossPng, bossSpritesDir, `death_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
};

fs.writeFileSync(
  path.join(ROOT, 'src', 'features', 'bosses', 'slime_boss', 'animations.json'),
  JSON.stringify(bossAnimations, null, 2)
);

console.log('Sliced white_bear and melee-only slime_boss sprite sheets successfully.');
