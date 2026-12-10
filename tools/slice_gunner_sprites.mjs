import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SOURCE_PATH = path.join(ROOT, 'art_source', 'gunner_sheet.png');
const OUT_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'gunner_sprites');
const OUT_ANIM_JSON = path.join(ROOT, 'src', 'features', 'player', 'gunner_animations.json');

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
      if (a > 10) {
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

function computeAnchor(box, mode = 'feet', rowGroundY = null) {
  if (mode === 'center') {
    return {
      anchorX: Math.round(box.w / 2),
      anchorY: Math.round(box.h / 2),
    };
  }
  if (mode === 'ground_line' && rowGroundY !== null) {
    let sumX = 0;
    let cnt = 0;
    const scanTop = Math.max(box.y, rowGroundY - 14);
    const scanMaxX = Math.min(box.maxX, box.x + 110);
    for (let y = scanTop; y <= Math.min(box.maxY, rowGroundY); y++) {
      for (let x = box.x; x <= scanMaxX; x++) {
        if (pixels[(y * width + x) * 4 + 3] > 210) {
          sumX += x;
          cnt++;
        }
      }
    }
    const cx = cnt > 0 ? Math.round(sumX / cnt) : box.x + Math.round(Math.min(box.w, 105) / 2);
    return {
      anchorX: cx - box.x,
      anchorY: rowGroundY - box.y,
    };
  }

  // 'feet' mode: restrict horizontal scan to the Gunner body/boots width (<= 112px from left edge)
  // so wide muzzle flashes / flamethrower jets extending right never shift foot anchorX!
  let footY = box.maxY;
  const bootScanMaxX = Math.min(box.maxX, box.x + 112);
  for (let y = box.maxY; y >= box.y; y--) {
    let found = false;
    for (let x = box.x; x <= bootScanMaxX; x++) {
      const idx = (y * width + x) * 4;
      const a = pixels[idx + 3];
      const lum = pixels[idx] + pixels[idx + 1] + pixels[idx + 2];
      if (a > 210 && lum > 30) {
        found = true;
        break;
      }
    }
    if (found) {
      footY = y;
      break;
    }
  }
  let sumX = 0;
  let cnt = 0;
  for (let y = Math.max(box.y, footY - 12); y <= footY; y++) {
    for (let x = box.x; x <= bootScanMaxX; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 210) {
        sumX += x;
        cnt++;
      }
    }
  }
  const footX = cnt > 0 ? Math.round(sumX / cnt) : box.x + Math.round(Math.min(box.w, 105) / 2);
  return {
    anchorX: footX - box.x,
    anchorY: footY - box.y,
  };
}

function cropFrame(name, region, anchorMode = 'feet', rowGroundY = null, explicitAnchorX = null) {
  const box = tightBounds(region[0], region[1], region[2], region[3]);
  const anchor = computeAnchor(box, anchorMode, rowGroundY);
  if (explicitAnchorX !== null) {
    anchor.anchorX = explicitAnchorX - box.x;
  }
  const outPath = path.join(OUT_SPRITES_DIR, `${name}.png`);
  execFileSync('convert', [
    SOURCE_PATH,
    '-crop',
    `${box.w}x${box.h}+${box.x}+${box.y}`,
    '+repage',
    outPath,
  ]);
  return {
    file: `${name}.png`,
    width: box.w,
    height: box.h,
    anchorX: anchor.anchorX,
    anchorY: anchor.anchorY,
    sourceBox: { x: box.x, y: box.y, w: box.w, h: box.h },
  };
}

for (const existing of fs.readdirSync(OUT_SPRITES_DIR)) {
  if (existing.endsWith('.png')) {
    fs.unlinkSync(path.join(OUT_SPRITES_DIR, existing));
  }
}

const animations = {
  idle: {
    fps: 7,
    loop: true,
    frames: [
      cropFrame('idle_00', [45, 55, 175, 185], 'ground_line', 175),
      cropFrame('idle_01', [240, 55, 370, 185], 'ground_line', 175),
      cropFrame('idle_02', [435, 55, 565, 185], 'ground_line', 175),
      cropFrame('idle_03', [630, 55, 760, 185], 'ground_line', 175),
      cropFrame('idle_04', [825, 55, 955, 185], 'ground_line', 175),
      cropFrame('idle_05', [1020, 55, 1148, 185], 'ground_line', 175),
    ],
  },
  move: {
    fps: 11,
    loop: true,
    frames: [
      cropFrame('move_00', [45, 240, 165, 375], 'ground_line', 365),
      cropFrame('move_01', [245, 240, 360, 375], 'ground_line', 365),
      cropFrame('move_02', [440, 240, 555, 375], 'ground_line', 365),
      cropFrame('move_03', [635, 240, 750, 375], 'ground_line', 365),
      cropFrame('move_04', [830, 240, 945, 375], 'ground_line', 365),
      cropFrame('move_05', [1022, 240, 1138, 375], 'ground_line', 365),
      cropFrame('move_06', [1215, 240, 1332, 375], 'ground_line', 365),
      cropFrame('move_07', [1410, 240, 1528, 375], 'ground_line', 365),
    ],
  },
  shoot: {
    fps: 36,
    loop: false,
    releaseFrame: 1,
    muzzleOffset: { x: 64, y: -56 },
    frames: [
      cropFrame('shoot_00', [45, 620, 185, 755], 'ground_line', 746),
      cropFrame('shoot_01', [240, 620, 398, 755], 'ground_line', 746),
      cropFrame('shoot_02', [435, 620, 592, 755], 'ground_line', 746),
      cropFrame('shoot_03', [630, 620, 780, 755], 'ground_line', 746),
      cropFrame('shoot_04', [824, 620, 980, 755], 'ground_line', 746),
      cropFrame('shoot_05', [1018, 620, 1156, 755], 'ground_line', 746),
    ],
  },
  reload: {
    fps: 6,
    loop: true,
    frames: [
      cropFrame('reload_00', [45, 815, 178, 950], 'ground_line', 940),
      cropFrame('reload_01', [240, 815, 372, 950], 'ground_line', 940),
      cropFrame('reload_02', [435, 815, 565, 950], 'ground_line', 940),
      cropFrame('reload_03', [630, 815, 808, 950], 'ground_line', 940),
      cropFrame('reload_04', [824, 815, 954, 950], 'ground_line', 940),
      cropFrame('reload_05', [1018, 815, 1152, 950], 'ground_line', 940),
      cropFrame('reload_06', [1214, 815, 1332, 950], 'ground_line', 940),
      cropFrame('reload_07', [1408, 815, 1525, 950], 'ground_line', 940),
      cropFrame('reload_08', [1602, 815, 1726, 950], 'ground_line', 940),
    ],
  },
  hurt: {
    fps: 11,
    loop: false,
    frames: [
      cropFrame('hurt_00', [48, 1005, 162, 1142], 'ground_line', 1134),
      cropFrame('hurt_01', [242, 1005, 355, 1142], 'ground_line', 1134),
      cropFrame('hurt_02', [436, 1005, 545, 1142], 'ground_line', 1134),
      cropFrame('hurt_03', [628, 1005, 740, 1142], 'ground_line', 1134),
    ],
  },
  death: {
    fps: 7,
    loop: false,
    frames: [
      cropFrame('death_00', [50, 1200, 195, 1315], 'ground_line', 1299),
      cropFrame('death_01', [240, 1200, 385, 1315], 'ground_line', 1299),
      cropFrame('death_02', [428, 1200, 580, 1315], 'ground_line', 1304),
      cropFrame('death_03', [618, 1200, 755, 1315], 'ground_line', 1299),
    ],
  },
  gun_pierce_recoil: {
    fps: 13,
    loop: false,
    releaseFrame: 3,
    muzzleOffset: { x: 76, y: -56 },
    frames: [
      cropFrame('gun_pierce_recoil_00', [48, 1365, 178, 1512], 'ground_line', 1506),
      cropFrame('gun_pierce_recoil_01', [242, 1365, 382, 1512], 'ground_line', 1506),
      cropFrame('gun_pierce_recoil_02', [436, 1365, 565, 1512], 'ground_line', 1506),
      cropFrame('gun_pierce_recoil_03', [630, 1365, 818, 1512], 'ground_line', 1506),
      cropFrame('gun_pierce_recoil_04', [825, 1365, 1072, 1512], 'ground_line', 1506),
    ],
  },
  gun_bazooka: {
    fps: 8,
    loop: false,
    releaseFrame: 1,
    muzzleOffset: { x: 64, y: -74 },
    frames: [
      cropFrame('gun_bazooka_00', [45, 1545, 190, 1710], 'ground_line', 1701),
      cropFrame('gun_bazooka_01', [236, 1545, 402, 1710], 'ground_line', 1701),
    ],
  },
  gun_shotgun: {
    fps: 14,
    loop: false,
    releaseFrame: 2,
    muzzleOffset: { x: 70, y: -54 },
    frames: [
      cropFrame('gun_shotgun_00', [48, 1758, 178, 1902], 'ground_line', 1893),
      cropFrame('gun_shotgun_01', [240, 1758, 396, 1902], 'ground_line', 1893),
      cropFrame('gun_shotgun_02', [398, 1758, 618, 1902], 'ground_line', 1893),
      cropFrame('gun_shotgun_03', [622, 1758, 804, 1902], 'ground_line', 1893),
      cropFrame('gun_shotgun_04', [820, 1758, 948, 1902], 'ground_line', 1893),
      cropFrame('gun_shotgun_05', [990, 1758, 1144, 1902], 'ground_line', 1893),
      cropFrame('gun_shotgun_06', [1196, 1758, 1338, 1902], 'ground_line', 1893),
      cropFrame('gun_shotgun_07', [1400, 1758, 1540, 1902], 'ground_line', 1893),
    ],
  },
  gun_flamethrower: {
    fps: 13,
    loop: false,
    releaseFrame: 2,
    muzzleOffset: { x: 78, y: -54 },
    frames: [
      cropFrame('gun_flamethrower_00', [48, 1950, 204, 2096], 'ground_line', 2089),
      cropFrame('gun_flamethrower_01', [240, 1950, 428, 2096], 'ground_line', 2089),
      cropFrame('gun_flamethrower_02', [434, 1950, 606, 2096], 'ground_line', 2089),
      cropFrame('gun_flamethrower_03', [626, 1950, 792, 2096], 'ground_line', 2089),
      cropFrame('gun_flamethrower_04', [818, 1950, 986, 2096], 'ground_line', 2089),
      cropFrame('gun_flamethrower_05', [1012, 1950, 1176, 2096], 'ground_line', 2089),
      cropFrame('gun_flamethrower_06', [1206, 1950, 1348, 2096], 'ground_line', 2089),
    ],
  },
  gun_grenade_trio: {
    fps: 9,
    loop: false,
    releaseFrame: 2,
    muzzleOffset: { x: 52, y: -64 },
    frames: [
      cropFrame('gun_grenade_trio_00', [46, 2142, 138, 2292], 'ground_line', 2284),
      cropFrame('gun_grenade_trio_01', [218, 2142, 342, 2292], 'ground_line', 2284),
      cropFrame('gun_grenade_trio_02', [416, 2142, 545, 2292], 'ground_line', 2284),
    ],
  },
};

const projectiles = {
  gun_pierce_small: {
    fps: 12,
    frames: [cropFrame('projectile_gun_pierce_00', [1156, 1399, 1306, 1469], 'center')],
  },
  bazooka_rocket: {
    fps: 10,
    frames: [cropFrame('projectile_bazooka_00', [439, 1534, 589, 1580], 'center')],
    impactFrames: [
      cropFrame('effect_bazooka_explosion_00', [784, 1576, 961, 1703], 'center'),
      cropFrame('effect_bazooka_explosion_01', [973, 1523, 1285, 1717], 'center'),
      cropFrame('effect_bazooka_explosion_02', [1302, 1580, 1618, 1718], 'center'),
    ],
  },
  grenade: {
    fps: 10,
    frames: [cropFrame('projectile_grenade_00', [593, 2175, 623, 2199], 'center')],
    impactFrames: [
      cropFrame('effect_grenade_explosion_00', [982, 2158, 1159, 2285], 'center'),
      cropFrame('effect_grenade_explosion_01', [1179, 2147, 1365, 2288], 'center'),
      cropFrame('effect_grenade_explosion_02', [1369, 2213, 1530, 2286], 'center'),
      cropFrame('effect_grenade_explosion_03', [1608, 2192, 1655, 2239], 'center'),
    ],
  },
};

fs.writeFileSync(
  OUT_ANIM_JSON,
  JSON.stringify(
    {
      sourceSheet: 'art_source/gunner_sheet.png',
      sheetWidth: width,
      sheetHeight: height,
      defaultFacing: 'right',
      animations,
      projectiles,
    },
    null,
    2
  )
);

const totalFiles = fs.readdirSync(OUT_SPRITES_DIR).filter((f) => f.endsWith('.png')).length;
console.log(`Sliced ${totalFiles} Gunner sprite PNGs into ${OUT_SPRITES_DIR}`);
console.log(`Wrote metadata to ${OUT_ANIM_JSON}`);
