import astro from 'eslint-plugin-astro';
import ts from 'typescript-eslint';
export default [
  { ignores: ['dist/**', '.astro/**', 'services/**', 'node_modules/**'] },
  ...ts.configs.recommended,
  ...astro.configs['flat/recommended'],
];
