import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SOURCE_PATH = path.join(ROOT, 'public', 'assets', 'aistudio', 'image_135f2fbb.png');
const OUT_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'monk_sprites');
const OUT_ANIM_JSON = path.join(ROOT, 'src', 'features', 'player', 'monk_animations.json');

const BG = [32, 32, 32];
const SCALE = 3.4;

function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  let offset = 8, width = 0, height = 0;
  const idatChunks = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); }
    else if (type === 'IDAT') idatChunks.push(data);
    offset += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = 4, stride = width * bpp + 1, pixels = Buffer.alloc(width * height * bpp);
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const filter = raw[y * stride], rowStart = y * stride + 1, outStart = y * width * bpp;
    for (let x = 0; x < width * bpp; x++) {
      const val = raw[rowStart + x];
      const a = x >= bpp ? pixels[outStart + x - bpp] : 0;
      const b = y > 0 ? pixels[outStart - width * bpp + x] : 0;
      const c = x >= bpp && y > 0 ? pixels[outStart - width * bpp + x - bpp] : 0;
      pixels[outStart + x] =
        (filter === 1 ? val + a : filter === 2 ? val + b : filter === 3 ? val + ((a + b) >> 1) : filter === 4 ? val + paeth(a, b, c) : val) & 0xff;
    }
  }
  return { width, height, pixels };
}

function encodePng(width, height, rgba) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const stride = width * 4 + 1, raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function unpremultiplyGlow(out, di, maxFade = 150) {
  const r = out[di], g = out[di + 1], b = out[di + 2];
  const d = Math.max(0, r - BG[0], g - BG[1], b - BG[2]);
  if (d <= 8) { out[di + 3] = 0; return; }
  const a = Math.min(1, Math.pow(d / maxFade, 0.92));
  out[di] = Math.min(255, Math.max(0, Math.round(BG[0] + (r - BG[0]) / a)));
  out[di + 1] = Math.min(255, Math.max(0, Math.round(BG[1] + (g - BG[1]) / a)));
  out[di + 2] = Math.min(255, Math.max(0, Math.round(BG[2] + (b - BG[2]) / a)));
  out[di + 3] = Math.round(a * 255);
}

function cropTight(cw, ch, out, x0, y0) {
  let minX = cw, minY = ch, maxX = -1, maxY = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (out[(y * cw + x) * 4 + 3] > 12) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
  }
  const tw = maxX - minX + 1, th = maxY - minY + 1;
  const cropped = Buffer.alloc(tw * th * 4);
  for (let y = 0; y < th; y++) {
    const srcStart = ((y + minY) * cw + minX) * 4;
    out.copy(cropped, y * tw * 4, srcStart, srcStart + tw * 4);
  }
  return { width: tw, height: th, pixels: cropped, box: { x: x0 + minX, y: y0 + minY, w: tw, h: th } };
}

function keyOutFxCell(src, srcW, x0, x1, y0, y1) {
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, out = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const si = ((y + y0) * srcW + (x + x0)) * 4, di = (y * cw + x) * 4;
      out[di] = src[si]; out[di + 1] = src[si + 1]; out[di + 2] = src[si + 2]; out[di + 3] = src[si + 3];
      unpremultiplyGlow(out, di, 145);
    }
  }
  return cropTight(cw, ch, out, x0, y0);
}

function keyOutCharacterCell(src, srcW, x0, x1, y0, y1) {
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, out = Buffer.alloc(cw * ch * 4);
  const visited = new Uint8Array(cw * ch);
  const queue = [];

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const si = ((y + y0) * srcW + (x + x0)) * 4, di = (y * cw + x) * 4;
      out[di] = src[si]; out[di + 1] = src[si + 1]; out[di + 2] = src[si + 2]; out[di + 3] = src[si + 3];
    }
  }

  // Flood-fill outer background & outer warm additive glow (leaving solid character/armor intact)
  const isOuterBgOrGlow = (r, g, b) => {
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    const dist = Math.abs(r - BG[0]) + Math.abs(g - BG[1]) + Math.abs(b - BG[2]);
    if (dist <= 22 && spread <= 14) return true;
    // Outer translucent golden glow over #202020: warm yellow-gold (r >= g > b), low blue
    return Math.min(r, g, b) >= 26 && b <= 54 && Math.max(r, g) <= 155 && r >= b + 5 && g >= b + 3;
  };

  const pushEdge = (x, y) => {
    const idx = y * cw + x;
    if (visited[idx]) return;
    const di = idx * 4;
    if (isOuterBgOrGlow(out[di], out[di + 1], out[di + 2])) {
      visited[idx] = 1; queue.push(idx);
    }
  };
  for (let x = 0; x < cw; x++) { pushEdge(x, 0); pushEdge(x, ch - 1); }
  for (let y = 0; y < ch; y++) { pushEdge(0, y); pushEdge(cw - 1, y); }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % cw, y = (idx - x) / cw;
    const di = idx * 4;
    unpremultiplyGlow(out, di, 145);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || nx >= cw || ny < 0 || ny >= ch) continue;
      const nIdx = ny * cw + nx;
      if (visited[nIdx]) continue;
      const ndi = nIdx * 4;
      if (isOuterBgOrGlow(out[ndi], out[ndi + 1], out[ndi + 2])) {
        visited[nIdx] = 1; queue.push(nIdx);
      }
    }
  }

  return cropTight(cw, ch, out, x0, y0);
}

function writeScaledFrame(cell, fileName, anchorX, anchorY) {
  const tmpPath = path.join('/tmp', `tmp_${fileName}`);
  const outPath = path.join(OUT_SPRITES_DIR, fileName);
  fs.writeFileSync(tmpPath, encodePng(cell.width, cell.height, cell.pixels));
  const targetW = Math.round(cell.width * SCALE), targetH = Math.round(cell.height * SCALE);
  execFileSync('convert', [tmpPath, '-filter', 'Lanczos', '-resize', `${targetW}x${targetH}!`, outPath]);
  fs.unlinkSync(tmpPath);
  return {
    file: fileName,
    width: targetW,
    height: targetH,
    anchorX: Math.round(anchorX * SCALE),
    anchorY: Math.round(anchorY * SCALE),
    sourceBox: cell.box,
  };
}

const { width, height, pixels } = decodePng(SOURCE_PATH);
const cols = [[0, 63], [64, 128], [129, 190], [191, 254], [255, 315], [316, 381], [382, 442], [443, 508]];

const animFrames = [];
for (let i = 0; i < 3; i++) {
  const [x0, x1] = cols[i];
  const cell = keyOutCharacterCell(pixels, width, x0, x1, 0, height - 1);
  const footSheetY = i === 0 ? 69 : i === 1 ? 66 : 65;
  const anchorY = Math.min(cell.height - 2, footSheetY - cell.box.y);
  const anchorX = Math.round(cell.width * (i === 0 ? 0.38 : i === 1 ? 0.48 : 0.45));
  animFrames.push(writeScaledFrame(cell, `monk_revive_${String(i).padStart(2, '0')}.png`, anchorX, anchorY));
}

const fxFrames = [];
for (let i = 3; i < 8; i++) {
  const [x0, x1] = cols[i];
  const cell = keyOutFxCell(pixels, width, x0, x1, 0, height - 1);
  const idx = i - 3;
  fxFrames.push(writeScaledFrame(cell, `fx_revive_${String(idx).padStart(2, '0')}.png`, Math.round(cell.width * 0.5), Math.round(cell.height * 0.9)));
}

const animJson = JSON.parse(fs.readFileSync(OUT_ANIM_JSON, 'utf8'));
animJson.animations.monk_revive = { fps: 8, loop: false, frames: animFrames, releaseFrame: 2 };
animJson.effects.monk_revive = { fps: 9, loop: false, frames: fxFrames };
fs.writeFileSync(OUT_ANIM_JSON, JSON.stringify(animJson, null, 2) + '\n');
console.log('Re-sliced monk_revive frames cleanly!');
