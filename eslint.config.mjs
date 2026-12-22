import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['reports/**', 'node_modules/**'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      // browser globals are used inside page.evaluate()
      globals: { ...globals.node, ...globals.browser },
    },
  },
];
