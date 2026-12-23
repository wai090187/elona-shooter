import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  let offset = 8, width = 0, height = 0, colorType = 0;
  const idatChunks = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colorType = data[9]; }
    else if (type === 'IDAT') idatChunks.push(data);
    offset += 12 + len;
  }
  if (colorType !== 6) throw new Error(`Expected RGBA PNG for ${filePath}`);
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = 4, stride = width * bpp + 1;
  const pixels = Buffer.alloc(width * height * bpp);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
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
        filter === 1 ? (val + a) & 255 : filter === 2 ? (val + b) & 255 :
        filter === 3 ? (val + ((a + b) >> 1)) & 255 : filter === 4 ? (val + paeth(a, b, c)) & 255 : val;
    }
  }
  return { width, height, pixels };
}

function tightBounds(png, x0, y0, x1, y1, minAlpha = 12) {
  let minX = png.width, minY = png.height, maxX = -1, maxY = -1;
  for (let y = Math.max(0, y0); y <= Math.min(png.height - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(png.width - 1, x1); x++) {
      if (png.pixels[(y * png.width + x) * 4 + 3] > minAlpha) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) throw new Error(`Empty crop ${x0},${y0}..${x1},${y1}`);
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, maxX, maxY };
}

function footCentroidX(png, box) {
  const footTop = Math.max(box.y, box.maxY - Math.round(box.h * 0.32));
  let sx = 0, cnt = 0;
  for (let y = footTop; y <= box.maxY; y++) {
    for (let x = box.x; x <= box.maxX; x++) {
      if (png.pixels[(y * png.width + x) * 4 + 3] > 60) { sx += x; cnt++; }
    }
  }
  return cnt >= 10 ? Math.round(sx / cnt) - box.x : Math.round(box.w / 2);
}

function bodyCentroidX(png, box) {
  let sx = 0, cnt = 0;
  for (let y = box.y; y <= box.maxY; y++) {
    for (let x = box.x; x <= box.maxX; x++) {
      if (png.pixels[(y * png.width + x) * 4 + 3] > 100) { sx += x; cnt++; }
    }
  }
  return cnt >= 20 ? Math.round(sx / cnt) - box.x : Math.round(box.w / 2);
}

function clearSpritesDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
  for (const f of fs.readdirSync(dirPath)) {
    if (f.endsWith('.png')) fs.unlinkSync(path.join(dirPath, f));
  }
}

function cropClip(src, png, dir, prefix, fps, loop, y0, y1, cols, anchorMode = 'foot', releaseFrame) {
  const frames = cols.map(([x0, x1], i) => {
    const box = tightBounds(png, x0, y0, x1, y1, 12);
    const file = `${prefix}_${String(i).padStart(2, '0')}.png`;
    execFileSync('convert', [src, '-crop', `${box.w}x${box.h}+${box.x}+${box.y}`, '+repage', path.join(dir, file)]);
    const anchorX = anchorMode === 'body' ? bodyCentroidX(png, box) : anchorMode === 'center' ? Math.round(box.w / 2) : footCentroidX(png, box);
    return { file, width: box.w, height: box.h, anchorX, anchorY: box.h };
  });
  return releaseFrame !== undefined ? { fps, loop, releaseFrame, frames } : { fps, loop, frames };
}

function sliceMercenary(kind, srcFile, clips) {
  const src = path.join(ROOT, 'public', 'assets', 'aistudio', srcFile);
  const png = decodePng(src);
  const baseDir = path.join(ROOT, 'src', 'features', 'mercenaries', kind);
  const dir = path.join(baseDir, 'sprites');
  clearSpritesDir(dir);
  const anim = {};
  for (const c of clips) {
    anim[c.name] = cropClip(src, png, dir, c.name, c.fps, c.loop, c.y0, c.y1, c.cols, c.anchor, c.releaseFrame);
  }
  fs.writeFileSync(path.join(baseDir, 'animations.json'), JSON.stringify(anim, null, 2));
  console.log(`Sliced mercenary ${kind} (${Object.keys(anim).join(', ')})`);
}

sliceMercenary('militia', 'Milita_ef1a1fdf.png', [
  { name: 'idle', fps: 7, loop: true, y0: 130, y1: 342, cols: [[155, 332], [408, 565], [635, 838], [896, 1072], [1150, 1335], [1376, 1568]] },
  { name: 'attack', fps: 12, loop: false, releaseFrame: 3, y0: 904, y1: 1152, anchor: 'body', cols: [[94, 294], [348, 540], [588, 792], [865, 1098], [1128, 1328], [1396, 1604]] },
  { name: 'hurt', fps: 10, loop: false, y0: 1738, y1: 1992, cols: [[342, 552], [608, 814], [890, 1090], [1158, 1368]] },
  { name: 'death', fps: 8, loop: false, y0: 2135, y1: 2392, anchor: 'center', cols: [[292, 540], [575, 810], [858, 1110], [1148, 1438]] },
]);

sliceMercenary('lancer', 'Lancer_a407d833.png', [
  { name: 'idle', fps: 6, loop: true, y0: 124, y1: 320, cols: [[130, 255], [412, 538], [690, 962], [990, 1115], [1222, 1588]] },
  { name: 'attack', fps: 11, loop: false, releaseFrame: 2, y0: 930, y1: 1138, anchor: 'foot', cols: [[115, 365], [370, 545], [545, 865], [870, 1085], [1085, 1345], [1345, 1520]] },
  { name: 'hurt', fps: 10, loop: false, y0: 1724, y1: 1965, cols: [[100, 308], [382, 548], [638, 778], [870, 1200]] },
  { name: 'death', fps: 8, loop: false, y0: 2148, y1: 2390, anchor: 'center', cols: [[364, 618], [634, 830], [848, 1012], [1052, 1344]] },
]);

sliceMercenary('shield', 'Shield-B_8d6fbf81.png', [
  { name: 'idle', fps: 6, loop: true, y0: 95, y1: 392, cols: [[50, 274], [342, 606], [634, 892], [924, 1132], [1192, 1446], [1502, 1775], [1792, 2006], [2050, 2288]] },
  { name: 'attack', fps: 10, loop: false, releaseFrame: 2, y0: 518, y1: 814, anchor: 'body', cols: [[80, 304], [442, 702], [786, 1154], [1214, 1568], [1572, 1848], [1974, 2272]] },
  { name: 'hurt', fps: 10, loop: false, y0: 932, y1: 1244, cols: [[68, 368], [455, 764], [836, 1118], [1208, 1502]] },
  { name: 'death', fps: 8, loop: false, y0: 1308, y1: 1716, anchor: 'center', cols: [[68, 436], [438, 720], [802, 1102], [1156, 1576], [1598, 2000]] },
]);

sliceMercenary('archer', 'Archer_cb4b7bc6.png', [
  { name: 'idle', fps: 7, loop: true, y0: 44, y1: 302, cols: [[36, 252], [328, 548], [624, 844], [918, 1138], [1214, 1432], [1510, 1726]] },
  { name: 'attack', fps: 11, loop: false, releaseFrame: 3, y0: 630, y1: 912, cols: [[28, 248], [324, 580], [620, 882], [914, 1178], [1204, 1428], [1802, 2020], [2104, 2324]] },
  { name: 'hurt', fps: 10, loop: false, y0: 1214, y1: 1472, cols: [[36, 266], [332, 560], [622, 850], [920, 1110], [1212, 1432]] },
  { name: 'death', fps: 8, loop: false, y0: 1495, y1: 1759, anchor: 'center', cols: [[34, 266], [328, 554], [640, 886], [930, 1180], [1214, 1464]] },
]);

sliceMercenary('dark_mage', 'mage-dark_e23e3abf.png', [
  { name: 'idle', fps: 7, loop: true, y0: 40, y1: 424, cols: [[30, 252], [322, 554], [622, 810], [906, 1138], [1198, 1420], [1508, 1686], [1782, 2004], [2074, 2296]] },
  { name: 'attack', fps: 10, loop: false, releaseFrame: 3, y0: 496, y1: 872, anchor: 'foot', cols: [[40, 288], [358, 672], [705, 1128], [1154, 1656], [1664, 1968], [2038, 2268]] },
  { name: 'hurt', fps: 10, loop: false, y0: 934, y1: 1300, cols: [[30, 298], [348, 680], [722, 1000], [1060, 1330]] },
  { name: 'death', fps: 8, loop: false, y0: 1390, y1: 1751, anchor: 'center', cols: [[22, 352], [395, 745], [786, 1138], [1160, 1512], [1544, 1948]] },
]);
