// What drawings.mjs and drawn-beasts.mjs have in common: how a plate is packed into a picture, and the list of what there is.
import path from 'node:path';
import fs from 'node:fs';
import { VIEWS, BEASTS } from '../js/views.js';

const to = path.resolve(import.meta.dirname, '../drawings'),
  file = path.join(to, 'index.js'),
  save = (f, url) => fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
// One grey picture, twice as wide and high as what it shows: lightness, lines, distance and ground beside and under each other. Runs in the page.
export const plate = async (pen, { px, wide: w, high: h }, look) => {
  const { seen, pack } = await import('base/pen.js'),
    C = Object.assign(document.createElement('canvas'), { width: 2 * w, height: 2 * h }),
    q = C.getContext('2d'),
    im = q.createImageData(2 * w, 2 * h),
    full = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    fq = full.getContext('2d'),
    grey = fq.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * ((h - 1 - y) * w + x);
      for (let n = 0; n < 4; n++) {
        const j = 4 * ((y + (n >> 1) * h) * 2 * w + x + (n & 1) * w);
        im.data[j] = im.data[j + 1] = im.data[j + 2] = px[i + n];
        im.data[j + 3] = 255;
      }
      const t = Math.min(px[i], 255 - px[i + 1]);
      grey.data.set([Math.min(255, t + 60 * (px[i + 2] > 245)), t, t, 255], 4 * (y * w + x));
    }
  q.putImageData(im, 0, 0);
  fq.putImageData(grey, 0, 0);
  const half = Object.assign(document.createElement('canvas'), { width: w / 2, height: h / 2 }),
    hq = half.getContext('2d');
  hq.drawImage(full, 0, 0, w / 2, h / 2);
  return {
    plate: C.toDataURL('image/webp', 0.72),
    look: look && pen.sheet({ px, wide: w, high: h }, { wide: 900, hand: { k: 7 } }).toDataURL('image/jpeg', 0.85), // prettier-ignore
    d: pack(seen(hq.getImageData(0, 0, w / 2, h / 2).data, w / 2, h / 2, 3)),
  };
};
export function keep(k, r, look) {
  fs.mkdirSync(to, { recursive: true });
  save(path.join(to, k + '.webp'), r.plate);
  if (look) {
    fs.mkdirSync(look, { recursive: true });
    save(path.join(look, k + '.jpg'), r.look);
  }
  // read and written in one go: several pages may be at it
  const index = Object.fromEntries([...(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').matchAll(/^  (\w+): (\{.*\}),$/gm)].map(m => [m[1], JSON.parse(m[2])])); // prettier-ignore
  index[k] = { ...(r.at && { at: r.at }), d: r.d };
  const l = Object.keys(index)
    .filter(k => VIEWS[k] || BEASTS[k])
    .sort();
  fs.writeFileSync(file, `// Written by tools/drawings.mjs and tools/drawn-beasts.mjs: where each view of js/views.js was taken, and what it is in lines (base/pen.js), for a wall.\n// prettier-ignore\nexport const PLATES = {\n${l.map(k => `  ${k}: ${JSON.stringify(index[k])},`).join('\n')}\n};\n`); // prettier-ignore
  console.log(k, ...(r.at ?? []), Math.round(r.plate.length * 0.00075) + ' KB', r.d.length);
}
