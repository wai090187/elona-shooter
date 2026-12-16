import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const ROOT_FILES = [
  'CLAUDE.md',
  'README.md',
  'index.html',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'metadata.json',
];

const SCAN_ROOTS = ['src', 'tests', 'tools'];
const CODE_EXTS = ['.ts', '.tsx', '.mts', '.mjs', '.js', '.jsx'];
const RESOLVE_CANDIDATE_EXTS = ['.ts', '.tsx', '.mts', '.mjs', '.js', '.json'];

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function isSpriteDir(dirName) {
  return dirName === 'sprites' || dirName.endsWith('_sprites');
}

function walkDir(rootDir, absDir, out) {
  const relDir = toPosix(path.relative(rootDir, absDir));
  out.dirs.push(relDir);
  const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

  if (isSpriteDir(path.basename(absDir))) {
    const pngCount = entries.filter((e) => e.isFile() && e.name.endsWith('.png')).length;
    out.spriteDirs.push({ dir: relDir, pngCount });
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const childAbs = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      walkDir(rootDir, childAbs, out);
    } else if (entry.isFile()) {
      out.files.push(toPosix(path.relative(rootDir, childAbs)));
    }
  }
}

function resolveImportTarget(rootDir, fromFile, specifier, knownFiles) {
  if (!specifier.startsWith('.')) return null;
  const fromDir = path.dirname(path.join(rootDir, fromFile));
  const rawTarget = path.resolve(fromDir, specifier);
  const relBase = toPosix(path.relative(rootDir, rawTarget));
  if (knownFiles.has(relBase)) return relBase;

  for (const ext of RESOLVE_CANDIDATE_EXTS) {
    const withExt = `${relBase}${ext}`;
    if (knownFiles.has(withExt)) return withExt;
  }
  for (const ext of RESOLVE_CANDIDATE_EXTS) {
    const indexFile = `${relBase}/index${ext}`;
    if (knownFiles.has(indexFile)) return indexFile;
  }
  return null;
}

function extractRelativeImports(rootDir, fileRel, knownFiles) {
  if (!CODE_EXTS.some((ext) => fileRel.endsWith(ext))) return [];
  const content = fs.readFileSync(path.join(rootDir, fileRel), 'utf8');
  const found = new Set();
  const re = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  let match;
  while ((match = re.exec(content)) !== null) {
    const resolved = resolveImportTarget(rootDir, fileRel, match[1], knownFiles);
    if (resolved && resolved !== fileRel) {
      found.add(resolved);
    }
  }
  return Array.from(found).sort();
}

export function scanRepository(rootDir) {
  const result = {
    dirs: [],
    files: [],
    spriteDirs: [],
    importsByFile: {},
    usedByFile: {},
  };

  for (const rootFile of ROOT_FILES) {
    if (fs.existsSync(path.join(rootDir, rootFile))) {
      result.files.push(rootFile);
    }
  }

  for (const dirName of SCAN_ROOTS) {
    const abs = path.join(rootDir, dirName);
    if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
      walkDir(rootDir, abs, result);
    }
  }

  result.dirs.sort();
  result.files.sort();
  result.spriteDirs.sort((a, b) => a.dir.localeCompare(b.dir));

  const knownFiles = new Set(result.files);
  for (const fileRel of result.files) {
    result.usedByFile[fileRel] = [];
  }

  for (const fileRel of result.files) {
    const imports = extractRelativeImports(rootDir, fileRel, knownFiles);
    result.importsByFile[fileRel] = imports;
    for (const target of imports) {
      if (result.usedByFile[target]) {
        result.usedByFile[target].push(fileRel);
      }
    }
  }

  for (const fileRel of result.files) {
    result.usedByFile[fileRel].sort();
  }

  return result;
}

export function computeTreeFingerprint(scan) {
  const payload = JSON.stringify({
    dirs: scan.dirs,
    files: scan.files,
    spriteDirs: scan.spriteDirs,
    imports: scan.importsByFile,
  });
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}
