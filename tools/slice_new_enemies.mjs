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
      if (png.pixels[(y * png.width + x) * 4 + 3] > 10) {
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

function cropSprite(sourcePath, png, outDir, fileName, region, anchorRef) {
  const box = tightBounds(png, region[0], region[1], region[2], region[3]);
  const outPath = path.join(outDir, fileName);
  execFileSync('convert', [
    sourcePath,
    '-crop',
    `${box.w}x${box.h}+${box.x}+${box.y}`,
    '+repage',
    outPath,
  ]);
  const anchorX = Math.round(box.w / 2);
  const anchorY =
    anchorRef.mode === 'bottom'
      ? box.h
      : anchorRef.mode === 'fixed_y'
      ? anchorRef.y - box.y
      : Math.round(box.h / 2);

  return {
    file: fileName,
    width: box.w,
    height: box.h,
    anchorX,
    anchorY,
  };
}

// =======================================
// 1. Slice BIRD (Flying enemy)
// =======================================
const birdSource = path.join(ROOT, 'art_source', 'bird_sheet.png');
const birdPng = decodePng(birdSource);
const birdSpritesDir = path.join(ROOT, 'src', 'features', 'enemies', 'bird', 'sprites');
fs.mkdirSync(birdSpritesDir, { recursive: true });
for (const f of fs.readdirSync(birdSpritesDir)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(birdSpritesDir, f));
}

const birdAnimations = {
  move: {
    fps: 11,
    loop: true,
    frames: [
      [8, 55, 288, 425],
      [295, 55, 580, 425],
      [588, 55, 872, 425],
      [880, 55, 1164, 425],
      [1172, 55, 1456, 425],
      [1464, 55, 1748, 425],
      [1756, 55, 2040, 425],
      [2048, 55, 2332, 425],
    ].map((r, i) =>
      cropSprite(birdSource, birdPng, birdSpritesDir, `move_${String(i).padStart(2, '0')}.png`, r, {
        mode: 'fixed_y',
        y: 300,
      })
    ),
  },
  attack: {
    fps: 10,
    loop: false,
    frames: [
      [40, 505, 335, 835],
      [430, 505, 728, 835],
      [795, 505, 1120, 835],
      [1190, 505, 1530, 835],
      [1600, 505, 1888, 835],
      [1990, 505, 2298, 835],
    ].map((r, i) =>
      cropSprite(
        birdSource,
        birdPng,
        birdSpritesDir,
        `attack_${String(i).padStart(2, '0')}.png`,
        r,
        { mode: 'fixed_y', y: 740 }
      )
    ),
  },
  hurt: {
    fps: 10,
    loop: false,
    frames: [
      [22, 945, 360, 1275],
      [405, 945, 755, 1275],
      [815, 945, 1140, 1275],
      [1205, 945, 1520, 1275],
    ].map((r, i) =>
      cropSprite(birdSource, birdPng, birdSpritesDir, `hurt_${String(i).padStart(2, '0')}.png`, r, {
        mode: 'fixed_y',
        y: 1180,
      })
    ),
  },
  death: {
    fps: 8,
    loop: false,
    frames: [
      [40, 1405, 360, 1705],
      [430, 1405, 718, 1705],
      [830, 1405, 1102, 1705],
      [1215, 1405, 1502, 1705],
      [1580, 1405, 1915, 1705],
    ].map((r, i) =>
      cropSprite(
        birdSource,
        birdPng,
        birdSpritesDir,
        `death_${String(i).padStart(2, '0')}.png`,
        r,
        { mode: 'bottom' }
      )
    ),
  },
};

fs.writeFileSync(
  path.join(ROOT, 'src', 'features', 'enemies', 'bird', 'animations.json'),
  JSON.stringify(birdAnimations, null, 2)
);

// =======================================
// 2. Slice MONKEY THROWER (Ranged enemy)
// =======================================
const monkeySource = path.join(ROOT, 'art_source', 'monkey_throw_sheet.png');
const monkeyPng = decodePng(monkeySource);
const monkeySpritesDir = path.join(ROOT, 'src', 'features', 'enemies', 'monkey_thrower', 'sprites');
fs.mkdirSync(monkeySpritesDir, { recursive: true });
for (const f of fs.readdirSync(monkeySpritesDir)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(monkeySpritesDir, f));
}

const monkeyAnimations = {
  move: {
    fps: 11,
    loop: true,
    frames: [
      [8, 60, 286, 420],
      [304, 60, 580, 420],
      [596, 60, 872, 420],
      [880, 60, 1165, 420],
      [1172, 60, 1456, 420],
      [1480, 60, 1750, 420],
      [1772, 60, 2040, 420],
      [2056, 60, 2332, 420],
    ].map((r, i) =>
      cropSprite(
        monkeySource,
        monkeyPng,
        monkeySpritesDir,
        `move_${String(i).padStart(2, '0')}.png`,
        r,
        { mode: 'bottom' }
      )
    ),
  },
  attack: {
    fps: 10,
    loop: false,
    releaseFrame: 3,
    frames: [
      [14, 505, 290, 855],
      [330, 505, 665, 855],
      [695, 505, 1040, 855],
      // Separate monkey body from thrown stone & arc dots
      [1080, 505, 1428, 855],
      [1655, 505, 1940, 855],
      [1982, 505, 2270, 855],
    ].map((r, i) =>
      cropSprite(
        monkeySource,
        monkeyPng,
        monkeySpritesDir,
        `attack_${String(i).padStart(2, '0')}.png`,
        r,
        { mode: 'bottom' }
      )
    ),
  },
  hurt: {
    fps: 10,
    loop: false,
    frames: [
      [14, 950, 344, 1285],
      [386, 950, 735, 1285],
      [778, 950, 1120, 1285],
      [1170, 950, 1458, 1285],
    ].map((r, i) =>
      cropSprite(
        monkeySource,
        monkeyPng,
        monkeySpritesDir,
        `hurt_${String(i).padStart(2, '0')}.png`,
        r,
        { mode: 'bottom' }
      )
    ),
  },
  death: {
    fps: 8,
    loop: false,
    frames: [
      [40, 1415, 355, 1705],
      [395, 1415, 772, 1705],
      [788, 1415, 1146, 1705],
      [1180, 1415, 1540, 1705],
      [1562, 1415, 1942, 1705],
    ].map((r, i) =>
      cropSprite(
        monkeySource,
        monkeyPng,
        monkeySpritesDir,
        `death_${String(i).padStart(2, '0')}.png`,
        r,
        { mode: 'bottom' }
      )
    ),
  },
  projectile: {
    fps: 12,
    loop: true,
    frames: [
      cropSprite(
        monkeySource,
        monkeyPng,
        monkeySpritesDir,
        'projectile_stone_00.png',
        [1545, 565, 1622, 638],
        { mode: 'center' }
      ),
    ],
  },
};

fs.writeFileSync(
  path.join(ROOT, 'src', 'features', 'enemies', 'monkey_thrower', 'animations.json'),
  JSON.stringify(monkeyAnimations, null, 2)
);

console.log('Sliced bird and monkey_thrower sprite sheets successfully.');
