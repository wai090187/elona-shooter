import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

// Minimal lossless RGBA PNG encoder (zero external dependencies)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function writeRgbaPng(filePath, width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, png);
}

function renderGridToPng(filePath, grid, palette) {
  const h = grid.length;
  const w = grid[0].length;
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      const idx = (y * w + x) * 4;
      rgba[idx] = color[0];
      rgba[idx + 1] = color[1];
      rgba[idx + 2] = color[2];
      rgba[idx + 3] = color[3] ?? 255;
    }
  }
  writeRgbaPng(filePath, w, h, rgba);
}

// Helper to create blank canvas grid and draw pixel shapes cleanly
function createCanvas(w, h) {
  return Array.from({ length: h }, () => Array(w).fill('.'));
}

function setPx(grid, x, y, ch) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (iy >= 0 && iy < grid.length && ix >= 0 && ix < grid[0].length) {
    grid[iy][ix] = ch;
  }
}

function fillRect(grid, x, y, w, h, ch) {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      setPx(grid, px, py, ch);
    }
  }
}

function fillEllipse(grid, cx, cy, rx, ry, ch) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) {
        setPx(grid, x, y, ch);
      }
    }
  }
}

function addOutline(grid, outlineChar = 'O') {
  const h = grid.length;
  const w = grid[0].length;
  const copy = grid.map((r) => [...r]);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (copy[y][x] !== '.') continue;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h && copy[ny][nx] !== '.') {
          grid[y][x] = outlineChar;
          break;
        }
      }
    }
  }
}

// ==========================================
// 1. GOBLIN SPRITES (32x34, facing RIGHT)
// Fast agile goblin scout with pointed ears, leather vest, and iron dagger
// ==========================================
const GOBLIN_PALETTE = {
  '.': null,
  O: [22, 18, 28, 255],       // dark pixel outline
  G: [106, 168, 79, 255],     // goblin skin
  g: [76, 128, 56, 255],      // goblin shadow skin
  h: [147, 196, 125, 255],    // skin highlight
  E: [250, 204, 21, 255],     // bright amber eye
  L: [120, 74, 46, 255],      // leather armor
  l: [86, 51, 30, 255],       // dark leather / boots
  B: [168, 124, 72, 255],     // belt / buckle
  M: [203, 213, 225, 255],    // dagger steel
  m: [148, 163, 184, 255],    // dagger edge shadow
  W: [248, 250, 252, 255],    // gleam
  R: [239, 68, 68, 255],      // hurt flash
  r: [153, 27, 27, 255],      // hurt dark
};

function drawGoblinFrame({ stride = 0, bobY = 0, attackPose = 0, hurt = false }) {
  const g = createCanvas(34, 34);
  const by = 4 + bobY;

  // Pointed goblin ears (swept back-left)
  setPx(g, 8, by + 6, 'g');
  setPx(g, 9, by + 6, 'G');
  setPx(g, 10, by + 7, 'G');
  setPx(g, 7, by + 7, 'g');
  setPx(g, 9, by + 7, 'G');

  // Legs (fast running stride without leaving ground)
  const leftFootX = 13 - stride;
  const rightFootX = 18 + stride;
  fillRect(g, leftFootX, by + 23, 3, 4, 'g');
  fillRect(g, leftFootX, by + 26, 4, 2, 'l');
  fillRect(g, rightFootX, by + 23, 3, 4, 'G');
  fillRect(g, rightFootX, by + 26, 4, 2, 'l');

  // Torso / leather tunic
  fillEllipse(g, 16, by + 18, 5.2, 5.5, 'L');
  fillRect(g, 12, by + 19, 8, 2, 'B');
  fillRect(g, 17, by + 19, 2, 2, 'E');
  fillRect(g, 12, by + 15, 3, 4, 'l');

  // Head (leaning forward right)
  fillEllipse(g, 17, by + 9, 5.6, 4.8, 'G');
  fillEllipse(g, 17, by + 7, 3.6, 2.0, 'h');
  fillRect(g, 13, by + 11, 5, 2, 'g');
  // Prominent nose & jaw facing right
  fillRect(g, 22, by + 9, 2, 2, 'G');
  // Amber eyes & fierce brow
  setPx(g, 19, by + 8, 'E');
  setPx(g, 20, by + 8, 'E');
  setPx(g, 18, by + 7, 'g');
  setPx(g, 21, by + 7, 'g');

  // Right ear pointing out
  setPx(g, 11, by + 8, 'G');
  setPx(g, 10, by + 9, 'g');

  // Arm & Dagger (swings forward on attackPose)
  if (attackPose === 1) {
    // Windup back
    fillRect(g, 12, by + 14, 3, 3, 'G');
    fillRect(g, 9, by + 11, 2, 4, 'M');
    setPx(g, 9, by + 10, 'W');
  } else if (attackPose === 2) {
    // Forward slash!
    fillRect(g, 20, by + 15, 5, 3, 'G');
    fillRect(g, 25, by + 14, 6, 2, 'M');
    fillRect(g, 26, by + 16, 4, 1, 'm');
    setPx(g, 30, by + 14, 'W');
  } else {
    // Running dagger arm
    const armShift = stride > 0 ? 1 : -1;
    fillRect(g, 18 + armShift, by + 16, 4, 2, 'G');
    fillRect(g, 22 + armShift, by + 14, 2, 5, 'M');
    setPx(g, 22 + armShift, by + 13, 'W');
  }

  addOutline(g, 'O');

  if (hurt) {
    for (let y = 0; y < g.length; y++) {
      for (let x = 0; x < g[0].length; x++) {
        if (g[y][x] !== '.' && g[y][x] !== 'O') {
          g[y][x] = g[y][x] === 'g' || g[y][x] === 'l' ? 'r' : 'R';
        }
      }
    }
  }
  return g;
}

// ==========================================
// 2. SLIME SPRITES (34x30, facing RIGHT)
// Plump slow translucent-style emerald/teal slime sliding cleanly across ground
// ==========================================
const SLIME_PALETTE = {
  '.': null,
  O: [15, 42, 48, 255],       // deep teal outline
  S: [45, 212, 191, 255],     // bright teal body
  s: [13, 148, 136, 255],     // darker lower shade
  H: [153, 246, 228, 255],    // glossy highlight
  W: [240, 253, 250, 255],    // specular sparkle
  C: [20, 184, 166, 255],     // inner core
  K: [15, 23, 42, 255],       // eye dark
  R: [251, 113, 133, 255],    // hurt flash
  r: [190, 18, 60, 255],      // hurt shadow
};

function drawSlimeFrame({ rx = 10, ry = 7.5, leanX = 0, hurt = false }) {
  const g = createCanvas(34, 30);
  const baseY = 26;
  const cx = 16 + leanX;
  const cy = baseY - ry * 0.85;

  // Dome body grounded flat on baseY
  for (let y = Math.floor(cy - ry); y <= baseY; y++) {
    for (let x = 2; x < 32; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      if (y <= baseY && nx * nx + ny * ny <= 1) {
        setPx(g, x, y, y > baseY - 3 ? 's' : 'S');
      }
    }
  }

  // Flat squishy bottom rim
  fillRect(g, Math.round(cx - rx + 2), baseY - 2, Math.round(rx * 2 - 4), 3, 's');

  // Inner core bubble & glossy highlights
  fillEllipse(g, cx - 1, baseY - ry * 0.7, 3.2, 2.3, 'C');
  fillEllipse(g, cx - rx * 0.36, cy - ry * 0.35, 2.6, 1.5, 'H');
  setPx(g, Math.round(cx - rx * 0.42), Math.round(cy - ry * 0.45), 'W');
  setPx(g, Math.round(cx - rx * 0.32), Math.round(cy - ry * 0.45), 'W');

  // Cute determined eyes on the right front side
  const eyeY = Math.round(baseY - ry * 0.62);
  fillRect(g, Math.round(cx + rx * 0.22), eyeY, 2, 3, 'K');
  fillRect(g, Math.round(cx + rx * 0.54), eyeY, 2, 3, 'K');
  setPx(g, Math.round(cx + rx * 0.22), eyeY, 'W');
  setPx(g, Math.round(cx + rx * 0.54), eyeY, 'W');

  addOutline(g, 'O');

  if (hurt) {
    for (let y = 0; y < g.length; y++) {
      for (let x = 0; x < g[0].length; x++) {
        if (g[y][x] !== '.' && g[y][x] !== 'O' && g[y][x] !== 'K') {
          g[y][x] = g[y][x] === 's' ? 'r' : 'R';
        }
      }
    }
  }
  return g;
}

// Write Goblin sprites (NO jump frames)
const goblinDir = path.join(ROOT, 'src', 'features', 'enemies', 'goblin', 'sprites');
renderGridToPng(path.join(goblinDir, 'move_00.png'), drawGoblinFrame({ stride: 3, bobY: 0 }), GOBLIN_PALETTE);
renderGridToPng(path.join(goblinDir, 'move_01.png'), drawGoblinFrame({ stride: 1, bobY: 1 }), GOBLIN_PALETTE);
renderGridToPng(path.join(goblinDir, 'move_02.png'), drawGoblinFrame({ stride: -3, bobY: 0 }), GOBLIN_PALETTE);
renderGridToPng(path.join(goblinDir, 'move_03.png'), drawGoblinFrame({ stride: -1, bobY: 1 }), GOBLIN_PALETTE);
renderGridToPng(path.join(goblinDir, 'attack_00.png'), drawGoblinFrame({ stride: 1, bobY: 0, attackPose: 1 }), GOBLIN_PALETTE);
renderGridToPng(path.join(goblinDir, 'attack_01.png'), drawGoblinFrame({ stride: 2, bobY: 1, attackPose: 2 }), GOBLIN_PALETTE);
renderGridToPng(path.join(goblinDir, 'hurt_00.png'), drawGoblinFrame({ stride: -1, bobY: 1, hurt: true }), GOBLIN_PALETTE);

// Write Slime sprites (NO jump frames)
const slimeDir = path.join(ROOT, 'src', 'features', 'enemies', 'slime', 'sprites');
renderGridToPng(path.join(slimeDir, 'move_00.png'), drawSlimeFrame({ rx: 10.2, ry: 7.4, leanX: 0 }), SLIME_PALETTE);
renderGridToPng(path.join(slimeDir, 'move_01.png'), drawSlimeFrame({ rx: 11.4, ry: 6.4, leanX: 1 }), SLIME_PALETTE);
renderGridToPng(path.join(slimeDir, 'move_02.png'), drawSlimeFrame({ rx: 9.2, ry: 8.4, leanX: 2 }), SLIME_PALETTE);
renderGridToPng(path.join(slimeDir, 'move_03.png'), drawSlimeFrame({ rx: 10.6, ry: 7.0, leanX: 1 }), SLIME_PALETTE);
renderGridToPng(path.join(slimeDir, 'attack_00.png'), drawSlimeFrame({ rx: 8.8, ry: 8.6, leanX: -1 }), SLIME_PALETTE);
renderGridToPng(path.join(slimeDir, 'attack_01.png'), drawSlimeFrame({ rx: 12.2, ry: 6.0, leanX: 3 }), SLIME_PALETTE);
renderGridToPng(path.join(slimeDir, 'hurt_00.png'), drawSlimeFrame({ rx: 11.8, ry: 5.8, leanX: -1, hurt: true }), SLIME_PALETTE);

console.log('Generated Goblin (7 frames) and Slime (7 frames) pixel-art PNG sprites without jump animations.');
