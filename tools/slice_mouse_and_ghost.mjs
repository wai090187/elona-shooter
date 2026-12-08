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
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function cropSprite(sourcePath, png, outDir, fileName, region) {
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
    anchorY: box.h,
  };
}

// =======================================
// 1. Slice MOUSE PIKE (8 move, 6 attack, 4 hurt, 5 death)
// =======================================
const mouseSource = path.join(ROOT, 'art_source', 'mouse_pike_sheet.png');
const mousePng = decodePng(mouseSource);
const mouseSpritesDir = path.join(ROOT, 'src', 'features', 'enemies', 'mouse_pike', 'sprites');
fs.mkdirSync(mouseSpritesDir, { recursive: true });
for (const f of fs.readdirSync(mouseSpritesDir)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(mouseSpritesDir, f));
}

const mouseAnimations = {
  move: {
    fps: 13,
    loop: true,
    frames: [
      [9, 164, 273, 346],
      [301, 164, 556, 346],
      [593, 164, 857, 346],
      [885, 164, 1159, 346],
      [1177, 164, 1460, 346],
      [1469, 164, 1751, 346],
      [1761, 164, 2016, 346],
      [2053, 164, 2317, 346],
    ].map((r, i) =>
      cropSprite(mouseSource, mousePng, mouseSpritesDir, `move_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  attack: {
    fps: 11,
    loop: false,
    frames: [
      [27, 611, 292, 784],
      [346, 611, 711, 784],
      [738, 611, 1149, 784],
      [1177, 611, 1551, 784],
      [1596, 611, 1861, 784],
      [1952, 611, 2253, 784],
    ].map((r, i) =>
      cropSprite(mouseSource, mousePng, mouseSpritesDir, `attack_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  hurt: {
    fps: 10,
    loop: false,
    frames: [
      [73, 976, 310, 1222],
      [410, 976, 702, 1222],
      [812, 976, 1085, 1222],
      [1177, 976, 1487, 1222],
    ].map((r, i) =>
      cropSprite(mouseSource, mousePng, mouseSpritesDir, `hurt_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  death: {
    fps: 9,
    loop: false,
    frames: [
      [36, 1423, 319, 1697],
      [410, 1423, 657, 1697],
      [729, 1423, 1076, 1697],
      [1140, 1423, 1450, 1697],
      [1514, 1423, 1852, 1697],
    ].map((r, i) =>
      cropSprite(mouseSource, mousePng, mouseSpritesDir, `death_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
};

fs.writeFileSync(
  path.join(ROOT, 'src', 'features', 'enemies', 'mouse_pike', 'animations.json'),
  JSON.stringify(mouseAnimations, null, 2)
);

// =======================================
// 2. Slice GHOST BLADE BOSS (7 move, 7 attack, 6 hurt, 8 death — omitting left text labels)
// =======================================
const ghostSource = path.join(ROOT, 'art_source', 'ghost_blade_sheet.png');
const ghostPng = decodePng(ghostSource);
const ghostSpritesDir = path.join(ROOT, 'src', 'features', 'enemies', 'ghost_blade', 'sprites');
fs.mkdirSync(ghostSpritesDir, { recursive: true });
for (const f of fs.readdirSync(ghostSpritesDir)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(ghostSpritesDir, f));
}

const ghostAnimations = {
  move: {
    fps: 8,
    loop: true,
    frames: [
      [302, 58, 526, 292],
      [615, 58, 818, 292],
      [908, 58, 1110, 292],
      [1205, 58, 1408, 292],
      [1498, 58, 1699, 292],
      [1790, 58, 1992, 292],
      [2081, 58, 2284, 292],
    ].map((r, i) =>
      cropSprite(ghostSource, ghostPng, ghostSpritesDir, `move_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  attack: {
    fps: 9,
    loop: false,
    frames: [
      [266, 324, 552, 589],
      [616, 324, 834, 589],
      [908, 324, 1131, 589],
      [1184, 324, 1439, 589],
      [1508, 324, 1735, 589],
      [1779, 324, 1997, 589],
      [2050, 324, 2279, 589],
    ].map((r, i) =>
      cropSprite(ghostSource, ghostPng, ghostSpritesDir, `attack_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  hurt: {
    fps: 10,
    loop: false,
    frames: [
      [307, 946, 520, 1184],
      [594, 946, 807, 1184],
      [886, 946, 1088, 1184],
      [1168, 946, 1386, 1184],
      [1460, 946, 1689, 1184],
      [1758, 946, 1986, 1184],
    ].map((r, i) =>
      cropSprite(ghostSource, ghostPng, ghostSpritesDir, `hurt_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
  death: {
    fps: 8,
    loop: false,
    frames: [
      [334, 1248, 493, 1482],
      [616, 1248, 849, 1482],
      [908, 1248, 1104, 1482],
      [1205, 1248, 1392, 1482],
      [1460, 1248, 1710, 1482],
      [1763, 1248, 2008, 1482],
      [2071, 1248, 2311, 1482],
      [2390, 1248, 2623, 1482],
    ].map((r, i) =>
      cropSprite(ghostSource, ghostPng, ghostSpritesDir, `death_${String(i).padStart(2, '0')}.png`, r)
    ),
  },
};

fs.writeFileSync(
  path.join(ROOT, 'src', 'features', 'enemies', 'ghost_blade', 'animations.json'),
  JSON.stringify(ghostAnimations, null, 2)
);

console.log('Sliced mouse_pike and ghost_blade sprite sheets successfully.');
