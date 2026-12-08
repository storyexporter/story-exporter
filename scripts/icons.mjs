// Renders assets/icon.svg to the PNG sizes Chrome uses. Run: npm run icons
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const svg = readFileSync(new URL('../assets/icon.svg', import.meta.url), 'utf8');
const small = readFileSync(new URL('../assets/icon-small.svg', import.meta.url), 'utf8');
mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const png = new Resvg(size <= 16 ? small : svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(new URL(`../public/icons/icon-${size}.png`, import.meta.url), png);
}
console.log('icons written to public/icons/');
