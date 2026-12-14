import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = process.cwd();
export const FRAME_FILE_PATTERN = /^[a-z0-9_]+_\d{2}\.png$/;

export function readSrc(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

export function readJson(relPath) {
  return JSON.parse(readSrc(relPath));
}

export function validateClipFrames(clipMap, clipNames, spritesDir, label, checkDimensions = false) {
  let count = 0;
  for (const clipName of clipNames) {
    const clip = clipMap[clipName];
    assert.ok(clip && clip.frames.length > 0, `${label} missing clip ${clipName}`);
    if (checkDimensions) {
      assert.ok(clip.fps > 0, `${label} clip ${clipName} must have positive fps`);
    }
    clip.frames.forEach((entry, idx) => {
      const file = typeof entry === 'string' ? entry : entry.file;
      assert.match(file, FRAME_FILE_PATTERN, `Invalid ${label} filename ${file}`);
      assert.ok(
        file.endsWith(`_${String(idx).padStart(2, '0')}.png`),
        `${label} frame ${file} must end with _${String(idx).padStart(2, '0')}.png`
      );
      const fullPath = path.join(ROOT, spritesDir, file);
      assert.ok(fs.existsSync(fullPath), `Missing ${label} sprite ${fullPath}`);
      if (checkDimensions && typeof entry === 'object') {
        assert.ok(entry.width > 0 && entry.height > 0, `Invalid dimensions for ${file}`);
      }
      count++;
    });
  }
  return count;
}

export function validateAudioFiles(mp3Files, audioAssetsSrc) {
  for (const mp3File of mp3Files) {
    assert.ok(
      fs.existsSync(path.join(ROOT, 'public', 'assets', 'aistudio', mp3File)),
      `Missing audio asset ${mp3File}`
    );
    assert.ok(audioAssetsSrc.includes(mp3File), `audio_assets.ts must reference ${mp3File}`);
  }
}
