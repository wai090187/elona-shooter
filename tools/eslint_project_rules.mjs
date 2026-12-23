import path from 'node:path';

function normalizeSlash(p) {
  return p.split(path.sep).join('/');
}

function getFeatureName(relPath) {
  const match = relPath.match(/^src\/features\/([^/]+)\//);
  return match ? match[1] : null;
}

function isRendererComposition(importerRel, targetRel) {
  const importerIsRenderer =
    importerRel.endsWith('_renderer.ts') || importerRel === 'src/features/levels/arena_canvas_renderer.ts';
  const targetIsVisual =
    targetRel.endsWith('_atlas') ||
    targetRel.endsWith('_renderer') ||
    targetRel.endsWith('_atlas.ts') ||
    targetRel.endsWith('_renderer.ts');
  return importerIsRenderer && targetIsVisual;
}

export const projectRulesPlugin = {
  rules: {
    'max-file-lines': {
      meta: {
        type: 'suggestion',
        docs: { description: 'Warn when a source file exceeds the split threshold.' },
        schema: [
          {
            type: 'object',
            properties: { max: { type: 'integer', minimum: 20 } },
            additionalProperties: false,
          },
        ],
      },
      create(context) {
        const max = context.options[0]?.max ?? 150;
        return {
          'Program:exit'(node) {
            const lineCount = context.sourceCode.lines.length;
            if (lineCount > max) {
              context.report({
                node,
                message: `File has ${lineCount} lines (recommended split trigger > ${max} lines).`,
              });
            }
          },
        };
      },
    },
    'no-cross-feature-imports': {
      meta: {
        type: 'problem',
        docs: { description: 'Discourage direct runtime imports across src/features/* boundaries.' },
        schema: [
          {
            type: 'object',
            properties: {
              ignoreTypeOnly: { type: 'boolean' },
              ignoreJson: { type: 'boolean' },
              ignoreRendererAtlas: { type: 'boolean' },
            },
            additionalProperties: false,
          },
        ],
      },
      create(context) {
        const opts = {
          ignoreTypeOnly: true,
          ignoreJson: true,
          ignoreRendererAtlas: true,
          ...(context.options[0] ?? {}),
        };
        const rootDir = context.cwd;
        const importerRel = normalizeSlash(path.relative(rootDir, context.filename));
        const importerFeature = getFeatureName(importerRel);
        if (!importerFeature) return {};

        return {
          ImportDeclaration(node) {
            if (opts.ignoreTypeOnly && node.importKind === 'type') return;
            const spec = node.source.value;
            if (typeof spec !== 'string' || !spec.startsWith('.')) return;
            if (opts.ignoreJson && spec.endsWith('.json')) return;

            const resolvedAbs = path.resolve(path.dirname(context.filename), spec);
            const targetRel = normalizeSlash(path.relative(rootDir, resolvedAbs));
            const targetFeature = getFeatureName(targetRel);
            if (!targetFeature || targetFeature === importerFeature) return;
            if (opts.ignoreRendererAtlas && isRendererComposition(importerRel, targetRel)) return;

            context.report({
              node: node.source,
              message: `Cross-feature import from "${importerFeature}" to "${targetFeature}" (${spec}). Prefer EventBus or src/shared/.`,
            });
          },
        };
      },
    },
  },
};
