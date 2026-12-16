import { createRequire } from 'node:module';
import { projectRulesPlugin } from './tools/eslint_project_rules.mjs';

const require = createRequire(import.meta.url);
const Module = require('node:module');
const origResolve = Module._resolveFilename;
const ts6Entry = require.resolve('ts6');
Module._resolveFilename = function resolveWithTs6(request, ...rest) {
  if (request === 'typescript') return ts6Entry;
  return origResolve.call(this, request, ...rest);
};

const js = require('@eslint/js');
const reactHooks = require('eslint-plugin-react-hooks');
const unusedImports = require('eslint-plugin-unused-imports');
const tseslint = require('typescript-eslint');

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'public/**', 'art_source/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      'unused-imports': unusedImports,
      'react-hooks': reactHooks,
      project: projectRulesPlugin,
    },
    rules: {
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/consistent-type-imports': [
        'warn',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        { vars: 'all', varsIgnorePattern: '^_', args: 'after-used', argsIgnorePattern: '^_' },
      ],
      'prefer-const': 'error',
      'object-shorthand': 'warn',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'project/max-file-lines': ['warn', { max: 150 }],
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    plugins: {
      project: projectRulesPlugin,
    },
    rules: {
      'project/no-cross-feature-imports': [
        'warn',
        { ignoreTypeOnly: true, ignoreJson: true, ignoreRendererAtlas: true },
      ],
    },
  },
  {
    files: ['tools/**/*.mjs', 'tests/**/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        Buffer: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
      },
    },
    plugins: {
      'unused-imports': unusedImports,
    },
    rules: {
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        { vars: 'all', varsIgnorePattern: '^_', args: 'after-used', argsIgnorePattern: '^_' },
      ],
      'prefer-const': 'error',
    },
  }
);
