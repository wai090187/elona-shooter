import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SOURCE_PATH = path.join(ROOT, 'art_source', 'archer_a_sheet.png');
const OUT_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'sprites');
const OUT_ANIM_JSON = path.join(ROOT, 'src', 'features', 'player', 'animations.json');

fs.mkdirSync(OUT_SPRITES_DIR, { recursive: true });

// Decode PNG pixels losslessly to compute exact tight bounding boxes & foot anchors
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
    // Keep horizontal feet center from torso/feet region, vertical locked to rowGroundY
    let sumX = 0;
    let cnt = 0;
    const scanTop = Math.max(box.y, box.y + Math.floor(box.h * 0.65));
    for (let y = scanTop; y <= box.maxY; y++) {
      for (let x = box.x; x <= box.maxX; x++) {
        if (pixels[(y * width + x) * 4 + 3] > 210) {
          sumX += x;
          cnt++;
        }
      }
    }
    const cx = cnt > 0 ? Math.round(sumX / cnt) : box.x + Math.round(box.w / 2);
    return {
      anchorX: cx - box.x,
      anchorY: rowGroundY - box.y,
    };
  }

  // 'feet' mode: find lowest opaque boots row (alpha > 210), average x over bottom 12px
  let footY = box.maxY;
  for (let y = box.maxY; y >= box.y; y--) {
    let found = false;
    for (let x = box.x; x <= box.maxX; x++) {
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
    for (let x = box.x; x <= box.maxX; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 210) {
        sumX += x;
        cnt++;
      }
    }
  }
  const footX = cnt > 0 ? Math.round(sumX / cnt) : box.x + Math.round(box.w / 2);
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

// Clean previous sprites before writing
for (const existing of fs.readdirSync(OUT_SPRITES_DIR)) {
  if (existing.endsWith('.png')) {
    fs.unlinkSync(path.join(OUT_SPRITES_DIR, existing));
  }
}

// Explicit non-destructive source regions directly mapped from art_source/archer_a_sheet.png
const animations = {
  idle: {
    fps: 7,
    loop: true,
    frames: [
      cropFrame('idle_00', [55, 50, 170, 185], 'feet'),
      cropFrame('idle_01', [250, 50, 365, 185], 'feet'),
      cropFrame('idle_02', [445, 50, 560, 185], 'feet'),
      cropFrame('idle_03', [640, 50, 755, 185], 'feet'),
      cropFrame('idle_04', [835, 50, 950, 185], 'feet'),
      cropFrame('idle_05', [1030, 50, 1145, 185], 'feet'),
    ],
  },
  move: {
    fps: 12,
    loop: true,
    frames: [
      cropFrame('move_00', [20, 250, 160, 380], 'ground_line', 372),
      cropFrame('move_01', [215, 250, 355, 380], 'ground_line', 372),
      cropFrame('move_02', [410, 250, 550, 380], 'ground_line', 372),
      cropFrame('move_03', [605, 250, 745, 380], 'ground_line', 372),
      cropFrame('move_04', [830, 250, 945, 380], 'ground_line', 372),
      cropFrame('move_05', [1025, 250, 1140, 380], 'ground_line', 372),
      cropFrame('move_06', [1190, 250, 1330, 380], 'ground_line', 372),
      cropFrame('move_07', [1390, 250, 1525, 380], 'ground_line', 372),
      cropFrame('move_08', [1560, 250, 1690, 380], 'ground_line', 372),
    ],
  },
  jump: {
    fps: 10,
    loop: false,
    frames: [
      cropFrame('jump_00', [55, 400, 155, 570], 'ground_line', 565),
      cropFrame('jump_01', [245, 400, 345, 570], 'ground_line', 565),
      cropFrame('jump_02', [440, 400, 540, 570], 'ground_line', 565),
      cropFrame('jump_03', [635, 400, 735, 570], 'ground_line', 565),
      cropFrame('jump_04', [825, 400, 930, 570], 'ground_line', 565),
      cropFrame('jump_05', [1020, 400, 1125, 570], 'ground_line', 565),
    ],
  },
  quick_shot: {
    fps: 12,
    loop: false,
    releaseFrame: 2,
    muzzleOffset: { x: 48, y: -56 },
    frames: [
      cropFrame('quick_shot_00', [20, 625, 150, 765], 'feet'),
      cropFrame('quick_shot_01', [235, 625, 340, 765], 'feet'),
      cropFrame('quick_shot_02', [440, 625, 575, 765], 'feet'),
      cropFrame('quick_shot_03', [615, 625, 745, 765], 'feet'),
      cropFrame('quick_shot_04', [810, 625, 935, 765], 'feet'),
      cropFrame('quick_shot_05', [1010, 625, 1135, 765], 'feet'),
    ],
  },
  shoot: {
    fps: 14,
    loop: false,
    releaseFrame: 4,
    muzzleOffset: { x: 48, y: -58 },
    frames: [
      cropFrame('shoot_00', [55, 800, 155, 958], 'feet'),
      cropFrame('shoot_01', [255, 800, 370, 958], 'feet'),
      cropFrame('shoot_02', [440, 800, 595, 958], 'feet'),
      cropFrame('shoot_03', [635, 800, 770, 958], 'feet'),
      // Separate archer release pose from detached arrow in cols 4 & 5
      cropFrame('shoot_04', [830, 800, 922, 958], 'feet'),
      cropFrame('shoot_05', [1030, 800, 1127, 958], 'feet'),
      cropFrame('shoot_06', [1230, 800, 1350, 958], 'feet'),
      cropFrame('shoot_07', [1410, 800, 1525, 958], 'feet'),
      cropFrame('shoot_08', [1605, 800, 1720, 958], 'feet'),
    ],
  },
  hurt: {
    fps: 10,
    loop: false,
    frames: [
      cropFrame('hurt_00', [60, 1012, 165, 1150], 'feet'),
      cropFrame('hurt_01', [255, 1012, 380, 1150], 'feet'),
      cropFrame('hurt_02', [450, 1012, 555, 1150], 'feet'),
      cropFrame('hurt_03', [642, 1012, 750, 1150], 'feet'),
    ],
  },
  death: {
    fps: 6,
    loop: false,
    frames: [
      cropFrame('death_00', [40, 1196, 185, 1338], 'ground_line', 1326),
      cropFrame('death_01', [228, 1196, 380, 1338], 'ground_line', 1326),
      cropFrame('death_02', [425, 1196, 580, 1338], 'ground_line', 1332),
      cropFrame('death_03', [620, 1196, 758, 1338], 'ground_line', 1332),
    ],
  },
  skill_ice_pierce: {
    fps: 10,
    loop: false,
    releaseFrame: 3,
    muzzleOffset: { x: 64, y: -58 },
    frames: [
      cropFrame('skill_ice_pierce_00', [50, 1370, 182, 1536], 'feet'),
      cropFrame('skill_ice_pierce_01', [245, 1370, 415, 1536], 'feet'),
      cropFrame('skill_ice_pierce_02', [470, 1370, 648, 1536], 'feet'),
      cropFrame('skill_ice_pierce_03', [685, 1370, 870, 1536], 'feet'),
      cropFrame('skill_ice_pierce_04', [1350, 1370, 1495, 1536], 'feet'),
    ],
  },
  skill_ice_rain: {
    fps: 10,
    loop: false,
    releaseFrame: 3,
    muzzleOffset: { x: 60, y: -120 },
    frames: [
      cropFrame('skill_ice_rain_00', [55, 1545, 178, 1742], 'feet'),
      cropFrame('skill_ice_rain_01', [265, 1545, 415, 1742], 'feet'),
      cropFrame('skill_ice_rain_02', [475, 1545, 655, 1742], 'feet'),
      cropFrame('skill_ice_rain_03', [695, 1545, 875, 1742], 'feet'),
      cropFrame('skill_ice_rain_04', [1325, 1545, 1510, 1742], 'feet'),
    ],
  },
  skill_fire_phoenix: {
    fps: 10,
    loop: false,
    releaseFrame: 2,
    muzzleOffset: { x: 68, y: -58 },
    frames: [
      cropFrame('skill_fire_phoenix_00', [52, 1762, 195, 1926], 'feet'),
      cropFrame('skill_fire_phoenix_01', [252, 1762, 422, 1926], 'feet'),
      cropFrame('skill_fire_phoenix_02', [450, 1762, 655, 1926], 'feet'),
      cropFrame('skill_fire_phoenix_03', [1352, 1762, 1490, 1926], 'feet'),
    ],
  },
  skill_wind_volley: {
    fps: 11,
    loop: false,
    releaseFrame: 3,
    muzzleOffset: { x: 68, y: -58 },
    frames: [
      cropFrame('skill_wind_volley_00', [12, 1965, 192, 2122], 'feet'),
      cropFrame('skill_wind_volley_01', [235, 1965, 420, 2122], 'feet'),
      cropFrame('skill_wind_volley_02', [470, 1965, 628, 2122], 'feet'),
      cropFrame('skill_wind_volley_03', [675, 1965, 870, 2122], 'feet'),
      cropFrame('skill_wind_volley_04', [1358, 1965, 1484, 2122], 'feet'),
    ],
  },
  skill_light_beam: {
    fps: 10,
    loop: false,
    releaseFrame: 3,
    muzzleOffset: { x: 74, y: -62 },
    frames: [
      cropFrame('skill_light_beam_00', [20, 2135, 200, 2334], 'feet'),
      cropFrame('skill_light_beam_01', [228, 2135, 434, 2334], 'feet'),
      cropFrame('skill_light_beam_02', [440, 2135, 658, 2334], 'feet'),
      cropFrame('skill_light_beam_03', [675, 2135, 875, 2334], 'feet'),
      cropFrame('skill_light_beam_04', [1568, 2135, 1710, 2334], 'feet'),
    ],
  },
};

const projectiles = {
  arrow: {
    fps: 12,
    frames: [
      cropFrame('projectile_arrow_00', [1128, 875, 1192, 905], 'center'),
    ],
    muzzleFlash: cropFrame('projectile_arrow_release_00', [928, 845, 994, 930], 'center'),
  },
  ice_pierce: {
    fps: 10,
    frames: [
      cropFrame('projectile_ice_pierce_00', [876, 1390, 1094, 1530], 'center'),
      cropFrame('projectile_ice_pierce_01', [1106, 1390, 1312, 1530], 'center'),
    ],
  },
  ice_rain: {
    fps: 10,
    frames: [
      cropFrame('projectile_ice_rain_00', [890, 1545, 1074, 1735], 'center'),
    ],
    impactFrames: [
      cropFrame('effect_ice_rain_impact_00', [1110, 1560, 1302, 1735], 'center'),
    ],
  },
  fire_phoenix: {
    fps: 12,
    frames: [
      cropFrame('projectile_fire_phoenix_00', [665, 1770, 865, 1905], 'center'),
      cropFrame('projectile_fire_phoenix_01', [875, 1770, 1095, 1905], 'center'),
    ],
    impactFrames: [
      cropFrame('effect_fire_explosion_00', [1112, 1768, 1304, 1924], 'center'),
    ],
  },
  wind_volley: {
    fps: 12,
    frames: [
      cropFrame('projectile_wind_volley_00', [890, 1985, 1092, 2092], 'center'),
      cropFrame('projectile_wind_volley_01', [1114, 1968, 1302, 2108], 'center'),
    ],
  },
  light_beam: {
    fps: 12,
    frames: [
      cropFrame('projectile_light_beam_00', [876, 2138, 1096, 2332], 'center'),
    ],
    rainFrames: [
      cropFrame('projectile_light_rain_00', [1110, 2140, 1312, 2318], 'center'),
    ],
    impactFrames: [
      cropFrame('effect_light_impact_00', [1312, 2138, 1534, 2328], 'center'),
    ],
  },
};

fs.writeFileSync(
  OUT_ANIM_JSON,
  JSON.stringify(
    {
      sourceSheet: 'art_source/archer_a_sheet.png',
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
console.log(`Sliced ${totalFiles} sprite PNGs into ${OUT_SPRITES_DIR}`);
console.log(`Wrote metadata to ${OUT_ANIM_JSON}`);
