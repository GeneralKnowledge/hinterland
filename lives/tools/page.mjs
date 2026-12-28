// The page as a folder that can be published: node lives/tools/page.mjs folder
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..'),
  out = process.argv[2],
  FILES = {
    lives: ['app', 'before', 'choose', 'days', 'grow', 'kin', 'tell', 'view'],
    record: ['book', 'form', 'from-years', 'keep'],
    history: ['keep', 'land', 'names', 'sums', 'years'],
    base: ['random'],
  };
if (!out) throw Error('Which folder?');
for (const [folder, names] of Object.entries(FILES)) {
  await mkdir(join(out, folder), { recursive: true });
  for (const n of names) await cp(join(root, folder, n + '.js'), join(out, folder, n + '.js'));
}
const html = await readFile(join(root, 'lives/index.html'), 'utf8');
await writeFile(join(out, 'index.html'), html.replace('src="app.js"', 'src="lives/app.js"'));
