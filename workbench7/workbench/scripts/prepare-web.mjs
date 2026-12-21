import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'www');
const excluded = new Set([
  '.git',
  'android',
  'node_modules',
  'scripts',
  'www',
  'capacitor.config.json',
  'package-lock.json',
  'package.json',
  'vite.config.js',
]);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const name of await readdir(root)) {
  if (!excluded.has(name)) {
    await cp(join(root, name), join(output, name), { recursive: true });
  }
}
