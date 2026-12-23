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
    throw new Error(`Expected RGBA PNG (colorType 6) for ${filePath}, got ${colorType}`);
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

function tightBounds(png, x0, y0, x1, y1, minAlpha = 8) {
  let minX = png.width;
  let minY = png.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (png.pixels[(y * png.width + x) * 4 + 3] > minAlpha) {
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

function computeFootCentroidX(png, box) {
  const footTop = Math.max(box.y, box.maxY - Math.round(box.h * 0.34));
  let sumX = 0;
  let cnt = 0;
  for (let y = footTop; y <= box.maxY; y++) {
    for (let x = box.x; x <= box.maxX; x++) {
      if (png.pixels[(y * png.width + x) * 4 + 3] > 60) {
        sumX += x;
        cnt++;
      }
    }
  }
  if (cnt >= 12) {
    return Math.round(sumX / cnt) - box.x;
  }
  return Math.round(box.w / 2);
}

function computeBodyCentroidX(png, box) {
  let sumX = 0;
  let cnt = 0;
  for (let y = box.y; y <= box.maxY; y++) {
    for (let x = box.x; x <= box.maxX; x++) {
      const a = png.pixels[(y * png.width + x) * 4 + 3];
      if (a > 120) {
        sumX += x;
        cnt++;
      }
    }
  }
  if (cnt >= 20) {
    return Math.round(sumX / cnt) - box.x;
  }
  return Math.round(box.w / 2);
}

function clearSpritesDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
  for (const f of fs.readdirSync(dirPath)) {
    if (f.endsWith('.png')) fs.unlinkSync(path.join(dirPath, f));
  }
}

function cropSprite(sourcePath, png, outDir, fileName, region, anchorRef) {
  const minAlpha = anchorRef.minAlpha ?? 8;
  const box = tightBounds(png, region[0], region[1], region[2], region[3], minAlpha);
  const outPath = path.join(outDir, fileName);
  execFileSync('convert', [
    sourcePath,
    '-crop',
    `${box.w}x${box.h}+${box.x}+${box.y}`,
    '+repage',
    outPath,
  ]);
  const anchorX =
    anchorRef.xMode === 'foot'
      ? computeFootCentroidX(png, box)
      : anchorRef.xMode === 'body'
      ? computeBodyCentroidX(png, box)
      : Math.round(box.w / 2);
  const anchorY =
    anchorRef.yMode === 'bottom'
      ? box.h
      : anchorRef.yMode === 'fixed_y'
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
// 1. Slice MONKEY BOMB (Suicide-bomber runner + leap-to-house)
// =======================================
{
  const src = path.join(ROOT, 'public', 'assets', 'aistudio', 'Monkey-bomb_f0aadef7.png');
  const png = decodePng(src);
  const dir = path.join(ROOT, 'src', 'features', 'enemies', 'monkey_bomb', 'sprites');
  clearSpritesDir(dir);

  const anim = {
    move: {
      fps: 13,
      loop: true,
      frames: [
        [15, 78, 280, 405],
        [305, 78, 570, 405],
        [595, 78, 865, 405],
        [890, 78, 1158, 405],
        [1180, 78, 1448, 405],
        [1470, 78, 1740, 405],
        [1762, 78, 2032, 405],
        [2055, 78, 2325, 405],
      ].map((r, i) =>
        cropSprite(src, png, dir, `move_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'foot',
          yMode: 'bottom',
        })
      ),
    },
    attack: {
      fps: 12,
      loop: false,
      releaseFrame: 5,
      frames: [
        [30, 505, 345, 835],
        [385, 505, 710, 835],
        [740, 505, 1120, 835],
        [1150, 505, 1568, 835],
        [1600, 505, 1935, 835],
        [1972, 505, 2310, 835],
      ].map((r, i) =>
        cropSprite(src, png, dir, `attack_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'body',
          yMode: 'fixed_y',
          y: 830,
        })
      ),
    },
    hurt: {
      fps: 10,
      loop: false,
      frames: [
        [30, 945, 290, 1272],
        [338, 945, 646, 1272],
        [676, 945, 1002, 1272],
        [1032, 945, 1378, 1272],
      ].map((r, i) =>
        cropSprite(src, png, dir, `hurt_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'foot',
          yMode: 'bottom',
        })
      ),
    },
    death: {
      fps: 9,
      loop: false,
      frames: [
        [38, 1372, 345, 1720],
        [375, 1372, 738, 1720],
        [768, 1372, 1138, 1720],
        [1188, 1372, 1552, 1720],
        [1608, 1372, 1980, 1720],
      ].map((r, i) =>
        cropSprite(src, png, dir, `death_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'center',
          yMode: 'bottom',
        })
      ),
    },
  };

  fs.writeFileSync(
    path.join(ROOT, 'src', 'features', 'enemies', 'monkey_bomb', 'animations.json'),
    JSON.stringify(anim, null, 2)
  );
  console.log('Sliced monkey_bomb (suicide-bomber leap) successfully.');
}

// =======================================
// 2. Slice BIRD BIG (High-flying, tanky, slow giant owl)
// =======================================
{
  const src = path.join(ROOT, 'public', 'assets', 'aistudio', 'Bird-big_5f665300.png');
  const png = decodePng(src);
  const dir = path.join(ROOT, 'src', 'features', 'enemies', 'bird_big', 'sprites');
  clearSpritesDir(dir);

  const anim = {
    move: {
      fps: 7,
      loop: true,
      frames: [
        [6, 65, 282, 410],
        [295, 65, 575, 410],
        [595, 65, 868, 410],
        [880, 65, 1158, 410],
        [1170, 65, 1450, 410],
        [1468, 65, 1748, 410],
        [1756, 65, 2035, 410],
        [2045, 65, 2332, 410],
      ].map((r, i) =>
        cropSprite(src, png, dir, `move_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'body',
          yMode: 'fixed_y',
          y: 310,
        })
      ),
    },
    attack: {
      fps: 9,
      loop: false,
      frames: [
        [45, 475, 330, 845],
        [400, 475, 748, 845],
        [795, 475, 1115, 845],
        [1185, 475, 1525, 845],
        [1625, 475, 1890, 845],
        [1960, 475, 2318, 845],
      ].map((r, i) =>
        cropSprite(src, png, dir, `attack_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'body',
          yMode: 'fixed_y',
          y: 780,
        })
      ),
    },
    hurt: {
      fps: 9,
      loop: false,
      frames: [
        [20, 970, 330, 1255],
        [430, 970, 748, 1255],
        [820, 970, 1142, 1255],
        [1230, 970, 1535, 1255],
      ].map((r, i) =>
        cropSprite(src, png, dir, `hurt_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'body',
          yMode: 'fixed_y',
          y: 1215,
        })
      ),
    },
    death: {
      fps: 8,
      loop: false,
      frames: [
        [20, 1375, 320, 1715],
        [425, 1375, 725, 1715],
        [830, 1375, 1105, 1715],
        [1185, 1375, 1545, 1715],
        [1585, 1375, 1920, 1715],
      ].map((r, i) =>
        cropSprite(src, png, dir, `death_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'center',
          yMode: 'bottom',
        })
      ),
    },
  };

  fs.writeFileSync(
    path.join(ROOT, 'src', 'features', 'enemies', 'bird_big', 'animations.json'),
    JSON.stringify(anim, null, 2)
  );
  console.log('Sliced bird_big successfully.');
}

// =======================================
// 3. Slice CAT SHOT (Long-range slingshot cat, low HP)
// =======================================
{
  const src = path.join(ROOT, 'public', 'assets', 'aistudio', 'cat-shot_bbfd8497.png');
  const png = decodePng(src);
  const dir = path.join(ROOT, 'src', 'features', 'enemies', 'cat_shot', 'sprites');
  clearSpritesDir(dir);

  const anim = {
    move: {
      fps: 11,
      loop: true,
      frames: [
        [28, 65, 255, 405],
        [310, 65, 548, 405],
        [600, 65, 831, 405],
        [895, 65, 1130, 405],
        [1168, 65, 1425, 405],
        [1485, 65, 1715, 405],
        [1770, 65, 2005, 405],
        [2060, 65, 2300, 405],
      ].map((r, i) =>
        cropSprite(src, png, dir, `move_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'foot',
          yMode: 'bottom',
        })
      ),
    },
    attack: {
      fps: 10,
      loop: false,
      releaseFrame: 3,
      frames: [
        [35, 500, 338, 830],
        [428, 500, 730, 830],
        [820, 500, 1132, 830],
        [1185, 500, 1478, 830],
        [1605, 500, 1898, 830],
        [1988, 500, 2282, 830],
      ].map((r, i) =>
        cropSprite(src, png, dir, `attack_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'foot',
          yMode: 'bottom',
        })
      ),
    },
    hurt: {
      fps: 10,
      loop: false,
      frames: [
        [20, 940, 345, 1270],
        [410, 940, 720, 1270],
        [840, 940, 1130, 1270],
        [1220, 940, 1525, 1270],
      ].map((r, i) =>
        cropSprite(src, png, dir, `hurt_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'foot',
          yMode: 'bottom',
        })
      ),
    },
    death: {
      fps: 8,
      loop: false,
      frames: [
        [20, 1375, 375, 1742],
        [410, 1375, 758, 1742],
        [795, 1375, 1158, 1742],
        [1185, 1375, 1545, 1742],
        [1578, 1375, 1938, 1742],
      ].map((r, i) =>
        cropSprite(src, png, dir, `death_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'center',
          yMode: 'bottom',
        })
      ),
    },
    projectile: {
      fps: 12,
      loop: true,
      frames: [
        cropSprite(src, png, dir, 'projectile_pellet_00.png', [1488, 620, 1552, 685], {
          xMode: 'center',
          yMode: 'center',
        }),
      ],
    },
  };

  fs.writeFileSync(
    path.join(ROOT, 'src', 'features', 'enemies', 'cat_shot', 'animations.json'),
    JSON.stringify(anim, null, 2)
  );
  console.log('Sliced cat_shot successfully.');
}

// =======================================
// 4. Slice DRAGON BABY (Low-flying, medium-range fireball shooter)
// =======================================
{
  const src = path.join(ROOT, 'public', 'assets', 'aistudio', 'dragon-baby_9b995be7.png');
  const png = decodePng(src);
  const dir = path.join(ROOT, 'src', 'features', 'enemies', 'dragon_baby', 'sprites');
  clearSpritesDir(dir);

  const anim = {
    move: {
      fps: 10,
      loop: true,
      frames: [
        [6, 65, 290, 385],
        [295, 65, 582, 385],
        [588, 65, 874, 385],
        [880, 65, 1166, 385],
        [1172, 65, 1458, 385],
        [1464, 65, 1750, 385],
        [1756, 65, 2042, 385],
        [2048, 65, 2334, 385],
      ].map((r, i) =>
        cropSprite(src, png, dir, `move_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'body',
          yMode: 'fixed_y',
          y: 310,
        })
      ),
    },
    attack: {
      fps: 10,
      loop: false,
      releaseFrame: 2,
      frames: [
        [28, 512, 318, 830],
        [402, 512, 728, 830],
        [785, 512, 1168, 830],
        [1178, 512, 1558, 830],
        [1562, 512, 1874, 830],
        [1990, 512, 2270, 830],
      ].map((r, i) =>
        cropSprite(src, png, dir, `attack_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'body',
          yMode: 'fixed_y',
          y: 795,
        })
      ),
    },
    hurt: {
      fps: 10,
      loop: false,
      frames: [
        [45, 968, 336, 1225],
        [428, 968, 720, 1225],
        [812, 968, 1122, 1225],
        [1205, 968, 1505, 1225],
      ].map((r, i) =>
        cropSprite(src, png, dir, `hurt_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'body',
          yMode: 'fixed_y',
          y: 1200,
        })
      ),
    },
    death: {
      fps: 8,
      loop: false,
      frames: [
        [64, 1388, 318, 1672],
        [428, 1388, 738, 1672],
        [840, 1388, 1112, 1672],
        [1214, 1388, 1522, 1672],
        [1588, 1388, 1934, 1672],
      ].map((r, i) =>
        cropSprite(src, png, dir, `death_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'center',
          yMode: 'bottom',
        })
      ),
    },
    projectile: {
      fps: 12,
      loop: true,
      frames: [
        cropSprite(src, png, dir, 'projectile_fireball_00.png', [1876, 610, 1945, 720], {
          xMode: 'center',
          yMode: 'center',
        }),
      ],
    },
  };

  fs.writeFileSync(
    path.join(ROOT, 'src', 'features', 'enemies', 'dragon_baby', 'animations.json'),
    JSON.stringify(anim, null, 2)
  );
  console.log('Sliced dragon_baby successfully.');
}

// =======================================
// 5. Slice GOBLIN (Stealth while moving + melee dagger)
// =======================================
{
  const src = path.join(ROOT, 'public', 'assets', 'aistudio', 'Goblin_4e22e315.png');
  const png = decodePng(src);
  const dir = path.join(ROOT, 'src', 'features', 'enemies', 'goblin', 'sprites');
  clearSpritesDir(dir);

  const colW = png.width / 4;
  const rowCols = (y0, y1) =>
    [0, 1, 2, 3].map((c) => [
      Math.floor(c * colW),
      y0,
      Math.min(png.width - 1, Math.floor((c + 1) * colW) - 1),
      y1,
    ]);

  const anim = {
    move: {
      fps: 11,
      loop: true,
      frames: [...rowCols(60, 410), ...rowCols(500, 860)].map((r, i) =>
        cropSprite(src, png, dir, `move_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'foot',
          yMode: 'bottom',
        })
      ),
    },
    stealth: {
      fps: 11,
      loop: false,
      frames: rowCols(985, 1345).map((r, i) =>
        cropSprite(src, png, dir, `stealth_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'foot',
          yMode: 'fixed_y',
          y: 1310,
          minAlpha: 4,
        })
      ),
    },
    attack: {
      fps: 10,
      loop: false,
      releaseFrame: 2,
      frames: rowCols(1460, 1810).map((r, i) =>
        cropSprite(src, png, dir, `attack_${String(i).padStart(2, '0')}.png`, r, {
          xMode: 'foot',
          yMode: 'bottom',
        })
      ),
    },
    hurt: {
      fps: 10,
      loop: false,
      frames: rowCols(1925, 2285)
        .slice(0, 2)
        .map((r, i) =>
          cropSprite(src, png, dir, `hurt_${String(i).padStart(2, '0')}.png`, r, {
            xMode: 'foot',
            yMode: 'bottom',
          })
        ),
    },
  };

  fs.writeFileSync(
    path.join(ROOT, 'src', 'features', 'enemies', 'goblin', 'animations.json'),
    JSON.stringify(anim, null, 2)
  );
  console.log('Sliced goblin (with stealth row) successfully.');
}
