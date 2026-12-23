import js from '@eslint/js';
import typescript from '@typescript-eslint/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';
import sveltePlugin from 'eslint-plugin-svelte';
import svelteParser from 'svelte-eslint-parser';
import prettierPlugin from 'eslint-plugin-prettier';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import unicorn from 'eslint-plugin-unicorn';

export default [
  js.configs.recommended,

  {
    ignores: ['node_modules/**', 'dist/**', '.git/**', '.github/**', 'coverage/**', '*.min.js'],
  },

  // Configuration for all files
  {
    files: ['**/*.{js,mjs,ts,svelte}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },

  // Configuration for JS files (including eslint.config.js)
  {
    files: ['**/*.js'],
    plugins: {
      prettier: prettierPlugin,
    },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      'prettier/prettier': 'error',
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    },
  },

  // Unicorn rules for TS and Svelte files
  {
    files: ['**/*.{ts,svelte}'],
    plugins: {
      unicorn,
    },
    rules: {
      'unicorn/numeric-separators-style': 'error',
      'unicorn/prefer-includes': 'error',
      'unicorn/prefer-string-slice': 'error',
      'unicorn/prefer-string-starts-ends-with': 'error',
      'unicorn/prefer-string-replace-all': 'error',
      'unicorn/prefer-array-find': 'error',
      'unicorn/prefer-array-some': 'error',
      'unicorn/no-useless-spread': 'error',
      'unicorn/throw-new-error': 'error',
      'unicorn/prefer-dom-node-append': 'error',
      'unicorn/prefer-dom-node-remove': 'error',
      // iOS below 16.4 cannot parse a lookbehind, and the whole plugin fails to load.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[regex.pattern=/\\(\\?<[=!]/]',
          message: 'No regex lookbehind: iOS below 16.4 cannot parse it.',
        },
      ],
    },
  },

  // Configuration for TS files only
  {
    files: ['**/*.ts'],
    plugins: {
      '@typescript-eslint': typescript,
      prettier: prettierPlugin,
    },
    languageOptions: {
      parser: typescriptParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        project: './tsconfig.json',
      },
    },
    rules: {
      ...typescript.configs['recommended'].rules,
      // TS resolves globals itself (e.g. Obsidian's createDiv); no-undef only false-positives here
      'no-undef': 'off',
      'prettier/prettier': 'error',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/explicit-function-return-type': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    },
  },

  {
    files: ['**/*.svelte'],
    plugins: {
      svelte: sveltePlugin,
      '@typescript-eslint': typescript,
      prettier: prettierPlugin,
    },
    languageOptions: {
      parser: svelteParser,
      parserOptions: {
        parser: typescriptParser,
        extraFileExtensions: ['.svelte'],
        sourceType: 'module',
        ecmaVersion: 'latest',
      },
    },
    processor: 'svelte/svelte',
    rules: {
      'no-unused-vars': 'off',
      'prettier/prettier': 'error',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': 'off',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'svelte/no-unused-svelte-ignore': 'warn',
    },
  },
  prettier,
];
